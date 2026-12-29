export const categories = ['Art & design', 'Fashion', 'Food', 'Services', 'Other'];

const pageSize = 12;
const recent = { created: -1, _id: -1 };
const cheapest = { amount: 1, ...recent };
const published = { availability: { $ne: 'Archived' } };
const priced = { currency: 'AED', amount: { $type: 'number' } };

export function availability(product) {
  return ['Sold out', 'Archived'].includes(product.availability) ? product.availability : 'Available';
}

export async function indexCatalog(db) {
  await Promise.all([
    db.collection('listings').createIndexes([
      { key: recent, name: 'catalog_recent' },
      { key: { category: 1, ...recent }, name: 'catalog_category' },
    ]),
    db.collection('products').createIndexes([
      { key: recent, name: 'catalog_recent' },
      { key: { shop: 1, ...recent }, name: 'catalog_shop' },
      { key: { currency: 1, ...cheapest }, name: 'catalog_price' },
      { key: { pickupDate: 1, _id: 1 }, name: 'catalog_pickup' },
    ]),
    db.collection('bookmarks').createIndex({ user: 1, product: 1 }, { name: 'catalog_bookmarks' }),
  ]);
}

function invalidCursor() {
  throw Object.assign(new Error('Open the marketplace again to start a new search.'), { status: 400 });
}

function decodeCursor(value, shelf, key) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !/^[\w-]{1,1000}$/.test(value)) invalidCursor();
  try {
    const cursor = JSON.parse(Buffer.from(value, 'base64url').toString());
    if (cursor.shelf !== shelf || cursor.key !== key ||
        typeof cursor.id !== 'string' || !cursor.id || cursor.id.length > 100 ||
        (cursor.created !== null && (typeof cursor.created !== 'string' || cursor.created.length > 50)) ||
        (cursor.amount !== null && (shelf !== 'products' || !Number.isFinite(cursor.amount)))) invalidCursor();
    return cursor;
  } catch {
    invalidCursor();
  }
}

function normalize(input) {
  const query = typeof input.q === 'string' ? input.q.slice(0, 100).replace(/[\s\0]+/g, ' ').trim() : '';
  const terms = query ? [...new Set(query.split(' '))] : [];
  const section = ['shopping','services'].includes(input.section) ? input.section : '';
  const requested = categories.includes(input.category) ? input.category : '';
  const category = section === 'services' ? 'Services' : section === 'shopping' && requested === 'Services' ? '' : requested;
  const available = input.stock === 'available';
  const budget = input.price === 'free' ? 0 : input.price === 'under-50' ? 50 : input.price === 'under-100' ? 100 : null;
  const byPrice = input.sort === 'price' ? 1 : input.sort === 'price-desc' ? -1 : 0;
  const featured = input.featured === '1' && !category && !byPrice;
  const filters = [section, query, category, available, budget];
  const productKey = JSON.stringify([...filters, byPrice, featured]);
  const sellerKey = JSON.stringify(filters);
  return {
    section, terms, category, available, budget, byPrice, featured, productKey, sellerKey,
    showPicks: section === 'shopping' && !category && !query && !available && budget === null && !byPrice,
    needsItem: available || budget !== null,
    products: input.shelf !== 'sellers',
    sellers: input.shelf !== 'products',
    highlights: input.shelf !== 'products' && input.shelf !== 'sellers',
    productCursor: decodeCursor(input.productsAfter, 'products', productKey),
    sellerCursor: decodeCursor(input.sellersAfter, 'sellers', sellerKey),
  };
}

function isPriced(row) {
  return row.currency === 'AED' && Number.isFinite(row.amount);
}

function makePage(rows, shelf, key, byPrice = false) {
  const items = rows.slice(0, pageSize);
  const last = items.at(-1);
  const next = rows.length > pageSize ? Buffer.from(JSON.stringify({
    shelf, key, id: last._id, created: last.created ?? null,
    amount: byPrice && isPriced(last) ? last.amount : null,
  })).toString('base64url') : null;
  return { items, next };
}

function afterRecent(cursor) {
  if (!cursor) return {};
  if (cursor.created === null) return { created: null, _id: { $lt: cursor.id } };
  return { $or: [
    { created: { $lt: cursor.created } },
    { created: cursor.created, _id: { $lt: cursor.id } },
    { created: null },
  ] };
}

function afterPrice(cursor, direction) {
  return cursor ? { $or: [
    { amount: { [direction === 1 ? '$gt' : '$lt']: cursor.amount } },
    { amount: cursor.amount, ...afterRecent(cursor) },
  ] } : {};
}

function textMatch(terms, ...fields) {
  if (!terms.length) return {};
  const text = { $concat: fields.flatMap(field => [{ $ifNull: [field, ''] }, ' ']) };
  return { $expr: { $let: {
    vars: { text },
    in: { $and: terms.map(regex => ({ $regexMatch: { input: '$$text', regex } })) },
  } } };
}

const productShop = [
  { $lookup: {
    from: 'listings', localField: 'shop', foreignField: '_id', as: 'seller',
    pipeline: [{ $project: { name: 1, description: 1, category: 1 } }],
  } },
  { $unwind: '$seller' },
];

const coverLookup = [
  { $lookup: {
    from: 'products', localField: 'coverProduct', foreignField: '_id', as: 'chosenPhoto',
    let: { shopId: '$_id' },
    pipeline: [
      { $match: { ...published, hasPhoto: true, $expr: { $eq: ['$shop', '$$shopId'] } } },
      { $project: { _id: 1 } },
    ],
  } },
  { $lookup: {
    from: 'products', localField: '_id', foreignField: 'shop', as: 'latestPhoto',
    pipeline: [
      { $match: { ...published, hasPhoto: true } },
      { $sort: recent },
      { $limit: 1 },
      { $project: { _id: 1 } },
    ],
  } },
  { $set: {
    coverProduct: { $ifNull: [{ $first: '$chosenPhoto._id' }, null] },
    latestPhoto: { $ifNull: [{ $first: '$latestPhoto._id' }, null] },
  } },
  { $unset: 'chosenPhoto' },
];

function daysForPickup() {
  const dubaiNow = Date.now() + 4 * 3600000;
  const date = time => new Date(time).toISOString().slice(0, 10);
  return [date(dubaiNow), date(dubaiNow + 6 * 86400000)];
}

async function mongoCatalog(db, options) {
  const sellers = db.collection('listings');
  const products = db.collection('products');
  const terms = options.terms.map(term => new RegExp(term.replace(/[.*+?${}()|[\]\\]/g, '\\$&'), 'i'));
  const category = options.category || (options.section === 'shopping' ? { $ne: 'Services' } : null);
  const categoryMatch = category ? { category } : {};
  const sectionMatch = options.section === 'shopping' ? { category: { $ne:'Services' } } :
    options.section === 'services' ? { category:'Services' } : {};
  const stockMatch = options.available ? { availability: { $nin: ['Sold out', 'Archived'] } } : published;
  const priceMatch = options.budget === null ? {} : {
    currency: 'AED', amount: options.budget === 0 ? 0 : { $lt: options.budget },
  };
  const execute = (collection, pipeline) => collection.aggregate(pipeline).toArray();

  async function productRows(criteria, sort, cursor, count) {
    const shopMatch = {
      ...(category ? { 'seller.category': category } : {}),
      ...textMatch(terms, '$name', '$description', '$seller.name', '$seller.description'),
    };
    return execute(products, [
      { $match: { $and: [stockMatch, priceMatch, criteria, cursor] } },
      { $sort: sort },
      { $unset: 'photo' },
      ...productShop,
      { $match: shopMatch },
      // Sorting before $first gives each featured shop its latest matching listing (MongoDB, n.d.-c).
      ...(options.featured ? [
        { $group: { _id:'$shop', product:{ $first:'$$ROOT' } } },
        { $replaceWith:'$product' }, { $sort:recent },
      ] : []),
      { $limit: count },
    ]);
  }

  async function readProducts() {
    const cursor = options.productCursor;
    const count = pageSize + 1;
    if (!options.byPrice) return productRows({}, recent, afterRecent(cursor), count);
    const numeric = cursor && cursor.amount === null ? [] : await productRows(
      priced, { amount: options.byPrice, ...recent }, afterPrice(cursor, options.byPrice), count);
    if (options.budget !== null || numeric.length >= count) return numeric;
    const legacy = await productRows({ $nor: [priced] }, recent,
      cursor?.amount === null ? afterRecent(cursor) : {}, count - numeric.length);
    return [...numeric, ...legacy];
  }

  // For “blue print”, a blue mug and a red print in the same shop shouldn’t count as one matching item.
  const matchingItem = { 'matchingProducts.0': { $exists: true } };
  const sellerSearch = terms.length || options.needsItem ? [
    { $lookup: {
      from: 'products', localField: '_id', foreignField: 'shop', as: 'matchingProducts',
      let: { shopName: '$name', shopDescription: '$description' },
      pipeline: [
        { $match: { ...stockMatch, ...priceMatch,
          ...textMatch(terms, '$name', '$description', '$$shopName', '$$shopDescription') } },
        { $limit: 1 },
        { $project: { _id: 1 } },
      ],
    } },
    { $match: options.needsItem ? matchingItem : { $or: [textMatch(terms, '$name', '$description'), matchingItem] } },
    { $unset: 'matchingProducts' },
  ] : [];

  async function readHighlights() {
    const [from, through] = daysForPickup();
    const [hasShops, stories, pickups, picks] = await Promise.all([
      sellers.findOne(sectionMatch, { projection: { _id: 1 } }),
      execute(sellers, [
        { $match: { ...sectionMatch, story: /\S/ } },
        { $project: { name: 1, story: 1, category: 1, cover: 1, coverProduct: 1 } },
        ...coverLookup,
      ]),
      execute(products, [
        { $match: { ...published, pickupDate: { $gte: from, $lte: through } } },
        { $sort: { pickupDate: 1, _id: 1 } },
        { $project: { name: 1, shop: 1, pickupDate: 1 } },
        ...productShop,
        ...(sectionMatch.category ? [{ $match: { 'seller.category': sectionMatch.category } }] : []),
        { $limit: 6 },
      ]),
      // A request only counts towards bestsellers once the seller completes the order.
      options.showPicks ? execute(products, [
        { $match: { availability: { $nin: ['Sold out', 'Archived'] } } },
        { $unset: 'photo' },
        ...productShop,
        { $lookup: {
          from: 'orders', localField: '_id', foreignField: 'product', as: 'sales',
          pipeline: [
            { $match: { status: 'completed' } },
            { $group: { _id: null, units: { $sum: '$quantity' } } },
          ],
        } },
        { $set: { units: { $ifNull: [{ $first: '$sales.units' }, 0] } } },
        { $sort: { units: -1, ...recent } },
        { $group: { _id: '$seller.category', pick: { $first: '$$ROOT' } } },
        { $replaceWith: '$pick' },
        { $sort: { 'seller.category': 1 } },
        { $limit: 5 },
      ]) : undefined,
    ]);
    return { hasShops: Boolean(hasShops), stories, pickups, picks };
  }

  const [productResults, sellerResults, highlights] = await Promise.all([
    options.products ? readProducts() : [],
    options.sellers ? execute(sellers, [
      { $match: { $and: [categoryMatch, afterRecent(options.sellerCursor)] } },
      { $sort: recent },
      ...sellerSearch,
      { $limit: pageSize + 1 },
      ...coverLookup,
    ]) : [],
    options.highlights ? readHighlights() : {},
  ]);
  return { productResults, sellerResults, highlights };
}

function compareDescending(a, b) {
  return a === b ? 0 : a < b ? 1 : -1;
}

function compareRecent(a, b) {
  return compareDescending(a.created ?? '', b.created ?? '') || compareDescending(a._id, b._id);
}

function comparePrice(a, b, direction) {
  const left = isPriced(a) ? a.amount * direction : Infinity;
  const right = isPriced(b) ? b.amount * direction : Infinity;
  return (left === right ? 0 : left - right) || compareRecent(a, b);
}

function demoCatalog(tables, options) {
  const shops = [...tables('listings').values()].filter(shop =>
    !options.section || (options.section === 'services') === (shop.category === 'Services')).sort(compareRecent);
  const sellers = new Map(shops.map(row => [row._id, row]));
  const products = [...tables('products').values()].filter(row => availability(row) !== 'Archived' && sellers.has(row.shop)).sort(compareRecent);
  const byShop = Map.groupBy(products, row => row.shop);
  const terms = options.terms.map(term => term.toLowerCase());
  const matches = (shop, item) => {
    const text = [shop.name, shop.description, item?.name, item?.description].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  };
  const matchesItem = item =>
    (!options.available || availability(item) === 'Available') &&
    (options.budget === null || (isPriced(item) && (options.budget === 0 ? item.amount === 0 : item.amount < options.budget))) &&
    matches(sellers.get(item.shop), item);
  const inCategory = row => !options.category || row.category === options.category;
  const withCover = shop => {
    const photos = (byShop.get(shop._id) || []).filter(product => product.hasPhoto);
    return {
      ...shop,
      coverProduct: photos.find(product => product._id === shop.coverProduct)?._id || null,
      latestPhoto: photos[0]?._id || null,
    };
  };
  const withSeller = product => ({ ...product, seller: sellers.get(product.shop) });
  const after = (cursor, compare) => cursor ? row => compare(row, {
    _id: cursor.id, created: cursor.created,
    ...(cursor.amount !== null ? { currency: 'AED', amount: cursor.amount } : {}),
  }) > 0 : () => true;
  const productSort = options.byPrice ? (a,b) => comparePrice(a,b,options.byPrice) : compareRecent;
  const featured = new Set();
  const productResults = options.products ? products
    .filter(after(options.productCursor, productSort))
    .filter(row => inCategory(sellers.get(row.shop)) && matchesItem(row))
    .filter(row => !options.featured || (!featured.has(row.shop) && featured.add(row.shop)))
    .sort(productSort).slice(0, pageSize + 1).map(withSeller) : [];
  const sellerResults = options.sellers ? shops
    .filter(after(options.sellerCursor, compareRecent))
    .filter(shop => inCategory(shop) && ((!options.needsItem && matches(shop)) || byShop.get(shop._id)?.some(matchesItem)))
    .slice(0, pageSize + 1).map(withCover) : [];
  if (!options.highlights) return { productResults, sellerResults, highlights: {} };
  const [from, through] = daysForPickup();
  const stories = shops.filter(shop => shop.story?.trim()).map(withCover);
  const pickups = products.filter(row => row.pickupDate >= from && row.pickupDate <= through)
    .sort((a, b) => a.pickupDate.localeCompare(b.pickupDate) || a._id.localeCompare(b._id))
    .slice(0, 6).map(withSeller);
  let picks;
  if (options.showPicks) {
    const units = new Map();
    for (const order of tables('orders').values()) {
      if (order.status === 'completed') units.set(order.product, (units.get(order.product) || 0) + order.quantity);
    }
    const allShops = new Map([...tables('listings').values()].map(shop => [shop._id, shop]));
    const best = new Map();
    for (const row of tables('products').values()) {
      const seller = allShops.get(row.shop);
      if (!seller || availability(row) !== 'Available') continue;
      const current = best.get(seller.category);
      const count = units.get(row._id) || 0;
      if (!current || count > current.units || (count === current.units && compareRecent(row, current) < 0)) {
        best.set(seller.category, { ...row, seller, units: count });
      }
    }
    picks = [...categories].sort().map(name => best.get(name)).filter(Boolean);
  }
  return { productResults, sellerResults,
    highlights: { hasShops: shops.length > 0, stories, pickups, picks } };
}

export async function browseCatalog(db, demoTables, input) {
  const options = normalize(input);
  const { productResults, sellerResults, highlights } = db ? await mongoCatalog(db, options) : demoCatalog(demoTables, options);
  return {
    ...highlights,
    ...(options.products ? { products: makePage(productResults, 'products', options.productKey, options.byPrice) } : {}),
    ...(options.sellers ? { sellers: makePage(sellerResults, 'sellers', options.sellerKey) } : {}),
  };
}
