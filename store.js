import { MongoClient } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { browseCatalog, indexCatalog } from './catalog.js';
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
    await db.collection('sessions').createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
    await db.collection('outings').createIndex({ group: 1 });
    await db.collection('activityReads').createIndex({ user: 1 });
    await db.collection('outings').createIndex({ group: 1, 'activity.id': 1 });
    await db.collection('groups').createIndex({ roster: 1 });
    await db.collection('groups').createIndex({ owner: 1, roster: 1 });
    await db.collection('members').createIndex({ user: 1 });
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
  // On Atlas, commit dependent changes together. Standalone student installs
  // and the demo remove the parent first so its private pages immediately close.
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
    if (db) return db.collection(name).updateMany(query,{ $set:fields },options);
    for (const row of table(name).values()) if (matches(row,query)) Object.assign(row,fields);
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
  return {
    ...inboxStore(db, table),
    clearCover,
    deleteProduct(shop, product) {
      return cascade(async options => {
        if (!await removeWhere('products', {_id:product,shop}, options)) return false;
        await clearCover(shop,product,options);
        await detachProducts([product],options);
        return true;
      });
    },
    deleteBusiness(shop, owner) {
      return cascade(async options => {
        if (!await removeWhere('listings', {_id:shop,owner}, options)) return false;
        const products = await rows('products',{shop},{_id:1},options);
        await removeWhere('products',{shop},options);
        await removeWhere('canvases',{_id:'shop:'+shop},options);
        await detachProducts(products.map(item=>item._id),options);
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
        for (const name of ['members','rsvps','outings']) await removeWhere(name,{group},options);
        return true;
      });
    },
    async add(name, fields) {
      const row = { _id: randomUUID(), ...fields };
      if (db) await db.collection(name).insertOne(row);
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
    async browseCatalog(input) {
      return browseCatalog(db, table, input);
    },
    async update(name, id, changes) {
      if (db) await db.collection(name).updateOne({ _id: id }, { $set: changes });
      else Object.assign(table(name).get(id), changes);
    },
    async revise(name, row, changes) {
      const revision = row.revision ?? 0;
      const next = { ...changes, revision: revision + 1 };
      if (db) {
        const result = await db.collection(name).updateOne(
          { _id: row._id, revision: row.revision ?? { $exists: false } }, { $set: next });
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
