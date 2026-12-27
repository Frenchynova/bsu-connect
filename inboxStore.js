export function compareActivity(a, b) {
  if (a.at !== b.at) return a.at > b.at ? -1 : 1;
  if (a.id !== b.id) return a.id > b.id ? -1 : 1;
  return 0;
}

const receiptId = (user, event) => user + ':' + event;
const eventOrder = { at: -1, id: -1 };

function outingEvents(match) {
  return [
    { $match: match },
    { $project: { group: 1, pollOpen: 1, activity: 1 } },
    { $unwind: { path: '$activity', includeArrayIndex: 'eventIndex' } },
    { $project: {
      group: 1, pollOpen: 1, actor: '$activity.actor', at: '$activity.at', kind: '$activity.kind', text: '$activity.text',
      id: { $cond: [
        { $ne: [{ $ifNull: ['$activity.id', ''] }, ''] },
        '$activity.id',
        { $concat: ['$_id', ':', { $toString: '$eventIndex' }] },
      ] },
    } },
  ];
}

function eventReceipts(user) {
  return [
    { $set: { receiptId: { $concat: [{ $literal: user + ':' }, '$id'] } } },
    { $lookup: { from: 'activityReads', localField: 'receiptId', foreignField: '_id', as: 'receipts' } },
  ];
}

export function inboxStore(db, table) {
  const outings = db?.collection('outings');
  const receipts = db?.collection('activityReads');

  function demoEvents(groupIds) {
    const groups = new Set(groupIds);
    return [...table('outings').values()].filter(row => groups.has(row.group)).flatMap(row =>
      (row.activity || []).map((event, index) => ({
        ...event, id: event.id || row._id + ':' + index, _id: row._id, group: row.group, pollOpen: row.pollOpen,
      })));
  }

  function demoRead(event, user, seen) {
    return event.actor === user || event.at <= seen || table('activityReads').has(receiptId(user, event.id));
  }

  async function selectedEvents(groupIds, ids) {
    if (!groupIds.length || !ids.length) return [];
    if (!outings) return demoEvents(groupIds).filter(event => ids.includes(event.id));
    const legacyOutings = ids.flatMap(id => /^(.*):\d+$/.exec(id)?.[1] || []);
    return outings.aggregate([
      ...outingEvents({
        group: { $in: groupIds },
        $or: [{ 'activity.id': { $in: ids } }, { _id: { $in: legacyOutings } }],
      }),
      { $match: { id: { $in: ids } } },
      { $project: { _id: 0, id: 1, at: 1 } },
    ]).toArray();
  }

  async function countUnread(groupIds, user, seen) {
    if (!groupIds.length) return 0;
    if (!outings) return demoEvents(groupIds).filter(event => !demoRead(event, user, seen)).length;
    const [total] = await outings.aggregate([
      ...outingEvents({ group: { $in: groupIds }, 'activity.at': { $gt: seen } }),
      { $match: { at: { $gt: seen }, actor: { $ne: user } } },
      ...eventReceipts(user),
      { $match: { 'receipts.0': { $exists: false } } },
      { $count: 'unreadCount' },
    ]).toArray();
    return total?.unreadCount || 0;
  }

  return {
    countUnread,
    async memberGroups(user) {
      const membership = db
        ? await db.collection('members').find({ user }, { projection: { group: 1 } }).toArray()
        : [...table('members').values()].filter(row => row.user === user);
      const legacyGroupIds = new Set(membership.map(row => row.group));
      if (!db) return [...table('groups').values()].filter(group =>
        group.roster ? group.roster.includes(user) : group.owner === user || legacyGroupIds.has(group._id));
      return db.collection('groups').find({ $or: [
        { roster: user },
        { roster: null, owner: user },
        { roster: null, _id: { $in: [...legacyGroupIds] } },
      ] }).toArray();
    },

    async activityPage(groupIds, { user, seen, before, boundary, limit }) {
      const [cursor] = before === undefined ? [boundary] : await selectedEvents(groupIds, [before]);
      if (before !== undefined && !cursor) return null;
      if (!groupIds.length) return { events: [], unreadCount: 0 };

      if (!outings) {
        const events = demoEvents(groupIds).map(event => ({ ...event, read: demoRead(event, user, seen) }));
        return {
          events: events.filter(event => !cursor || compareActivity(event, cursor) > 0)
            .sort(compareActivity).slice(0, limit),
          unreadCount: events.filter(event => !event.read).length,
        };
      }

      const afterCursor = cursor ? [{ $match: { $or: [
        { at: { $lt: cursor.at } },
        { at: cursor.at, id: { $lt: cursor.id } },
      ] } }] : [];
      const [events, unreadCount] = await Promise.all([
        outings.aggregate([
          ...outingEvents({ group: { $in: groupIds } }),
          ...afterCursor,
          { $sort: eventOrder },
          { $limit: limit },
          ...eventReceipts(user),
          { $set: { read: { $or: [
            { $eq: ['$actor', user] },
            { $lte: ['$at', seen] },
            { $gt: [{ $size: '$receipts' }, 0] },
          ] } } },
          { $unset: ['receiptId', 'receipts'] },
        ], { allowDiskUse: true }).toArray(),
        countUnread(groupIds, user, seen),
      ]);
      return { events, unreadCount };
    },

    async markActivityRead(groupIds, { user, seen, ids }) {
      const readIds = [...new Set((await selectedEvents(groupIds, ids)).map(event => event.id))];
      if (receipts && readIds.length) {
        await receipts.bulkWrite(readIds.map(event => ({ updateOne: {
          filter: { _id: receiptId(user, event) },
          update: { $setOnInsert: { user, event } },
          upsert: true,
        } })), { ordered: false });
      } else if (!receipts) {
        for (const event of readIds) {
          const _id = receiptId(user, event);
          table('activityReads').set(_id, { _id, user, event });
        }
      }
      return { readIds, unreadCount: await countUnread(groupIds, user, seen) };
    },
  };
}
