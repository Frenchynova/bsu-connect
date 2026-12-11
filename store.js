import { MongoClient } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { browseCatalog, indexCatalog } from './catalog.js';
import { inboxStore } from './inboxStore.js';

export async function openStore(demo) {
  let db;
  if (!demo) {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bsu_connect';
    const client = await MongoClient.connect(uri, { serverSelectionTimeoutMS: 5000 });
    db = client.db();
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
  return {
    ...inboxStore(db, table),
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
    async find(name, query = {}, projection = {}) {
      if (db) return db.collection(name).find(query, { projection }).toArray();
      return [...table(name).values()].filter(row => Object.entries(query).every(([key,value])=>
        Array.isArray(value?.$in)?value.$in.includes(row[key]):row[key]===value));
    },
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
      if ((current.revision ?? 0) !== revision) return false;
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
