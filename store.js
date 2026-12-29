import { MongoClient } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { browseCatalog, indexCatalog } from './catalog.js';
import {appealStore} from './appeals.js';
import { inboxStore } from './inboxStore.js';

export async function openStore(demo) {
  let db, transactional = false;
  if (!demo) {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bsu_connect';
    const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 });
    db = client.db();
    const topology = await db.command({ hello: 1 });
    transactional = Boolean(topology.setName || topology.msg === 'isdbgrid');
    await indexCatalog(db);
    // Check expiry on each request because MongoDB may still hold expired sessions (MongoDB, n.d.-f).
    await db.collection('sessions').createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
    await db.collection('outings').createIndex({ group: 1 });
    await db.collection('appeals').createIndex({user:1,created:-1});
    await db.collection('appeals').createIndex({status:1,appealedAt:-1});
    await db.collection('appealAssets').createIndex({expires:1},{expireAfterSeconds:0});
    await db.collection('appealAssets').createIndex({caseId:1});
    await db.collection('adminActions').createIndex({at:-1});
    await db.collection('adminActions').createIndex({owner:1,action:1,at:-1});
    await db.collection('reports').createIndex({status:1,created:-1});
    await db.collection('activityReads').createIndex({ user: 1 });
    await db.collection('outings').createIndex({ group: 1, 'activity.id': 1 });
    await db.collection('groups').createIndex({ roster: 1 });
    await db.collection('groups').createIndex({ owner: 1, roster: 1 });
    await db.collection('members').createIndex({ user: 1 });
    await db.collection('invitations').createIndex({ user: 1, status: 1 });
    await db.collection('invitations').createIndex({ group: 1 });
    await db.collection('listings').createIndex({ owner: 1 });
    await db.collection('listings').createIndex({ coOwners: 1 });
    await db.collection('orders').createIndexes([
      {key:{buyer:1,created:-1},name:'orders_sent'},
      {key:{product:1,status:1},name:'orders_product_status'},
      {key:{shop:1,status:1},name:'orders_received'},
      // Only active requests share a uniqueness constraint. Closing one frees the pair (MongoDB, n.d.-d).
      {key:{buyer:1,product:1},name:'orders_one_active',unique:true,partialFilterExpression:{active:true}},
    ]);
  }
  const tables = new Map();
  function table(name) {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name);
  }
  function matches(row, query) {
    return Object.entries(query).every(([key,value]) =>
      Array.isArray(value?.$in) ? value.$in.includes(row[key]) : row[key] === value);
  }
  // Replica sets and sharded clusters can commit related deletions together (MongoDB, n.d.-e).
  // Standalone databases and the demo remove the parent first to close access to its pages.
  async function cascade(run) {
    if (!transactional) return run({});
    return db.client.withSession(session => session.withTransaction(() => run({session})));
  }
  async function rows(name, query = {}, projection, options = {}) {
    if (db) return db.collection(name).find(query, { ...options, projection }).toArray();
    return [...table(name).values()].filter(row => matches(row,query));
  }
  async function removeWhere(name, query, options) {
    if (db) return (await db.collection(name).deleteMany(query,options)).deletedCount;
    let count = 0;
    for (const [id,row] of table(name)) {
      if (matches(row,query)) { table(name).delete(id); count++; }
    }
    return count;
  }
  async function changeWhere(name, query, fields, options) {
    if (db) return (await db.collection(name).updateMany(query,{ $set:fields },options)).modifiedCount;
    let count = 0;
    for (const [id,row] of table(name)) {
      if (!matches(row,query)) continue;
      table(name).set(id,{...row,...fields});
      count++;
    }
    return count;
  }
  async function detachProducts(ids, options) {
    if (!ids.length) return;
    const product = { $in: ids };
    await removeWhere('bookmarks', {product}, options);
    await changeWhere('outings', {product}, {product:null}, options);
    // Keep the original evidence but don't leave a dead link in the open queue.
    await changeWhere('reports', {product,status:'Open'}, {status:'Resolved',resolution:'Product removed'}, options);
  }
  function clearCover(shop, product, options) {
    return changeWhere('listings', {_id:shop,coverProduct:product}, {coverProduct:null}, options);
  }
  function conflict() {
    throw Object.assign(new Error('The report or its subject changed. Refresh and try again.'), {status:409});
  }
  async function recordDecision(store, {report,decision,owner}, options) {
    const decisions = [...(report.decisions || []), decision];
    const status = report.status === 'Hidden' ? 'Hidden' : 'Resolved';
    if (!await store.revise('reports',report,{owner,decisions,status,resolution:decision.action},options)) conflict();
  }
  // Match the version the administrator inspected, including older rows without a revision.
  function deletionFilter(where,review) {
    const target = review?.target;
    if (!target) return where;
    const revision = target.revision ?? (db ? {$exists:false} : undefined);
    return {...where,revision};
  }
  const appeals=appealStore({rows,changeWhere,removeWhere,cascade});
  return {
    submitAppeal:appeals.submitAppeal,
    decideAppeal:appeals.decideAppeal,
    ...inboxStore(db, table),
    async readOrdersThrough(user,at) {
      // Keep the newest read time so an older tab cannot make orders look unread again.
      if(db)return db.collection('users').updateOne({_id:user},{$max:{orderNotificationsSeen:at}});
      const account=table('users').get(user);
      if(!account.orderNotificationsSeen || at>account.orderNotificationsSeen)account.orderNotificationsSeen=at;
    },
    clearCover,
    editBusiness(shop, fields, entry) {
      return cascade(async options => {
        if (!await this.revise('listings',shop,fields,options)) conflict();
        // The owner’s notification uses this same log entry to show what changed and why.
        await this.add('adminActions',entry,options);
      });
    },
    reviewAccount(report, decision, account, banned) {
      return cascade(async options => {
        if (report) await recordDecision(this, {report,decision,owner:account._id}, options);
        // Bump the version so lifting a ban cannot reactivate an old session.
        const passwordVersion = (account.passwordVersion || 0) + 1;
        if (!await this.revise('users',account,{banned,passwordVersion},options)) conflict();
        await removeWhere('sessions',{handle:account._id},options);
        await appeals.notify(this,account._id,decision,account,options);
        if (!report) await this.add('adminActions',decision,options);
      });
    },
    moderateListing(item, changes, decision, report) {
      return cascade(async options => {
        const [shop]=await rows('listings',{_id:item.shop},{owner:1},options);
        if (!shop) conflict();
        if (report) await recordDecision(this,{report,decision,owner:shop.owner},options);
        if (!await this.revise('products',item,changes,options)) conflict();
        await appeals.notify(this,shop.owner,decision,item,options);
        if (changes.moderated) await clearCover(item.shop,item._id,options);
        if (!report) await this.add('adminActions',decision,options);
      });
    },
    deleteProduct(shop, product, review) {
      return cascade(async options => {
        let item,business;
        if (review) {
          [item] = await rows('products',{_id:product,shop},undefined,options);
          [business] = await rows('listings',{_id:shop},{owner:1},options);
          if (!item || !business?.owner) conflict();
          if (review.report) await recordDecision(this,review,options);
        }
        if (!await removeWhere('products', deletionFilter({_id:product,shop},review), options)) return review ? conflict() : false;
        if (review) await appeals.notify(this,business.owner,review.decision,item,options,[['products',item]]);
        if (review) await changeWhere('orders',{product,active:true},{
          status:'cancelled',active:false,cancelledBy:'listing-removed',updated:review.decision.at,
        },options);
        await clearCover(shop,product,options);
        await detachProducts([product],options);
        if (review?.target) await this.add('adminActions',review.decision,options);
        return true;
      });
    },
    deleteBusiness(shop, owner, review) {
      return cascade(async options => {
        const [business]=review ? await rows('listings',{_id:shop,owner},undefined,options) : [];
        if (review && !business) conflict();
        if (review?.report) await recordDecision(this,review,options);
        if (!await removeWhere('listings', deletionFilter({_id:shop,owner},review), options)) return review ? conflict() : false;
        await changeWhere('reports',{shop,status:'Open'},{status:'Resolved',resolution:'Business removed',owner},options);
        await changeWhere('orders',{shop,active:true},{
          status:'cancelled',active:false,cancelledBy:'shop-removed',updated:new Date().toISOString(),
        },options);
        const products = await rows('products',{shop},review?undefined:{_id:1},options);
        if (review) {
          const [canvas]=await rows('canvases',{_id:'shop:'+shop},undefined,options);
          const copies=[['listings',business],...products.map(item=>['products',item])];
          if (canvas) copies.push(['canvases',canvas]);
          await appeals.notify(this,owner,review.decision,business,options,copies);
        }
        await removeWhere('products',{shop},options);
        await removeWhere('canvases',{_id:'shop:'+shop},options);
        await detachProducts(products.map(item=>item._id),options);
        if (review?.target) await this.add('adminActions',review.decision,options);
        return true;
      });
    },
    deleteGroup(group, owner) {
      return cascade(async options => {
        // Check ownership in the write so a simultaneous transfer wins safely.
        if (!await removeWhere('groups',{_id:group,owner},options)) return false;
        const outings = await rows('outings',{group},{'activity.id':1},options);
        const events = outings.flatMap(row=>(row.activity || []).map((event,i)=>event.id || row._id+':'+i));
        if (events.length) await removeWhere('activityReads',{event:{$in:events}},options);
        for (const name of ['members','rsvps','outings','invitations']) await removeWhere(name,{group},options);
        return true;
      });
    },
    async add(name, fields, options = {}) {
      const row = { _id: randomUUID(), ...fields };
      if (db) await db.collection(name).insertOne(row,options);
      else {
        if (table(name).has(row._id)) throw Object.assign(new Error('Duplicate'), { code: 11000 });
        table(name).set(row._id, row);
      }
      return row;
    },
    async get(name, id) {
      return db ? db.collection(name).findOne({ _id: id }) : table(name).get(id);
    },
    find: rows,
    async count(name,query={}) {
      return db ? db.collection(name).countDocuments(query) : (await rows(name,query)).length;
    },
    async followInterest(user, name, follow) {
      // Independent edits on two phones should not overwrite each other's tags.
      if (db) return db.collection('users').findOneAndUpdate(
        { _id: user }, { [follow ? '$addToSet' : '$pull']: { followedInterests: name } },
        { returnDocument: 'after', projection: { followedInterests: 1 } }
      );
      const account = table('users').get(user);
      const interests = new Set(account.followedInterests);
      if (follow) interests.add(name);
      else interests.delete(name);
      account.followedInterests = [...interests];
      return account;
    },
    async managedShops(user) {
      if (db) return rows('listings', { $or: [{ owner: user }, { coOwners: user }] }, {name:1,owner:1,category:1,created:1});
      return [...table('listings').values()].filter(shop => shop.owner === user || shop.coOwners?.includes(user));
    },
    async requestOrder(fields) {
      if (!db && [...table('orders').values()].some(row =>
        row.active && row.buyer === fields.buyer && row.product === fields.product)) return null;
      try { return await this.add('orders',{...fields,status:'pending',active:true}); }
      catch (err) { if (err.code === 11000) return null; throw err; }
    },
    changeOrder(order, changes) {
      // The original status is a write condition so two decisions cannot both succeed.
      return changeWhere('orders',{_id:order._id,status:order.status},{...changes,active:changes.status==='approved'});
    },
    async pendingOrders(shops,user,product) {
      if (!shops.length) return 0;
      const query = {shop:{$in:shops},status:'pending',...(product && {product})};
      if (db) return db.collection('orders').countDocuments({...query,buyer:{$ne:user}});
      return (await rows('orders',query)).filter(row=>row.buyer!==user).length;
    },
    async browseCatalog(input) {
      return browseCatalog(db, table, input);
    },
    async update(name, id, changes) {
      if (db) await db.collection(name).updateOne({ _id: id }, { $set: changes });
      else Object.assign(table(name).get(id), changes);
    },
    async revise(name, row, changes, options = {}) {
      // Include the expected revision in the filter so stale edits cannot overwrite a newer one (MongoDB, n.d.-a).
      const revision = row.revision ?? 0;
      const next = { ...changes, revision: revision + 1 };
      if (db) {
        const result = await db.collection(name).updateOne(
          { _id: row._id, revision: row.revision ?? { $exists: false } }, { $set: next }, options);
        return result.modifiedCount === 1;
      }
      const current = table(name).get(row._id);
      if (!current || (current.revision ?? 0) !== revision) return false;
      table(name).set(row._id, { ...current, ...next });
      return true;
    },
    async put(name, id, fields) {
      const row = { ...fields, _id: id };
      if (db) await db.collection(name).replaceOne({ _id: id }, row, { upsert: true });
      else table(name).set(id, row);
    },
    async remove(name, id) {
      if (db) await db.collection(name).deleteOne({ _id: id });
      else table(name).delete(id);
    },
  };
}
