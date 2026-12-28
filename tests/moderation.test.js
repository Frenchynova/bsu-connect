import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import sharp from 'sharp';

async function startDemo(t) {
  const server = spawn(process.execPath, ['server.js', '--demo'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', NO_BROWSER: '1', MODERATOR_HANDLES: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => server.kill());
  let base;
  for await (const line of createInterface({ input: server.stdout })) {
    base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (base) break;
  }
  assert.ok(base, 'demo server started');

  async function request(path, cookie = '', data, headers = {}) {
    const response = await fetch(new URL(path, base), {
      method: data === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(data),
    });
    const type = response.headers.get('content-type') || '';
    return {
      code: response.status,
      body: type.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer()),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
      headers: response.headers,
    };
  }

  async function login(handle) {
    const response = await request('/api/auth/login', '', { handle, password: 'CampusDemo24!' });
    assert.equal(response.code, 200);
    return response.cookie;
  }
  return { request, login };
}

async function photo() {
  const bytes = await sharp({ create: { width: 12, height: 12, channels: 3, background: 'tan' } }).png().toBuffer();
  return 'data:image/png;base64,' + bytes.toString('base64');
}

function assertPrivate(response) {
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.match(response.headers.get('vary'), /(?:^|,\s*)Cookie(?:$|,)/i);
}

test('pass moderation hides shared links and images until reviewers remove their holds', async t => {
  const { request, login } = await startDemo(t);
  const [reviewer, owner] = await Promise.all([login('maker'), login('friend')]);
  const { cookie: student, code } = await request('/api/auth/register', '', {
    handle: 'visitor', password: 'moderation-test-account',
  });
  assert.equal(code, 200);
  const pass = '/api/passes/friend';
  const reports = '/api/reports';
  assert.equal((await request(reports, student, { pass: 'friend', reason: 'Private' })).code, 404);

  const image = await photo();
  const canvas = '/api/canvas/profile/friend';
  const decorated = await request(canvas, owner, {
    revision: 0, color: null, background: image, stickers: [],
  });
  assert.equal(decorated.code, 200);
  assert.equal((await request(canvas, student)).code, 404);
  assert.equal((await request(decorated.body.backgroundUrl, student)).code, 404);
  assert.equal((await request('/api/profile', owner, { sharePass: true, avatar: image, cover: image, bio: 'My portfolio' })).code, 200);
  const publicPass = await request(pass, student);
  assert.equal(publicPass.code, 200);
  assert.equal((await request(canvas, student)).body.backgroundUrl, decorated.body.backgroundUrl);
  assert.equal((await request(decorated.body.backgroundUrl, student)).code, 200);
  assertPrivate(publicPass);
  for (const url of [publicPass.body.avatarUrl, publicPass.body.coverUrl]) {
    const reply = await request(url, student);
    assert.equal(reply.code, 200);
    assert.equal(reply.headers.get('content-type'), 'image/webp');
    assertPrivate(reply);
    assert.equal((await request(url)).code, 401);
  }
  const groups = (await request('/api/groups', reviewer)).body;
  const group = '/api/groups/' + groups[0].id;
  assert.ok((await request(group, reviewer)).body.passes.friend);
  const shop = (await request('/api/listings', owner, {
    name: 'Paper studio', category: 'Art & design', description: 'Campus studio',
  })).body;
  async function ownerPass() {
    const { body } = await request('/api/listings', student);
    return body.businesses.find(row => row.id === shop.id).ownerPass;
  }
  assert.ok(await ownerPass());

  assert.equal((await request(reports, '', { pass: 'friend', reason: 'Unauthenticated' })).code, 401);
  assert.equal((await request(reports, owner, { pass: 'friend', reason: 'Own pass' })).code, 400);
  assert.equal((await request(reports, student, { pass: 'friend', reason: ' ' })).code, 400);
  assert.equal((await request(reports, student, { pass: 'friend', reason: 'Inappropriate imagery' })).code, 200);
  assert.equal((await request(reports, student, { pass: 'friend', reason: 'Duplicate submission' })).code, 200);
  assert.equal((await request(reports, reviewer, { pass: 'friend', reason: 'Additional concern' })).code, 200);
  assert.equal((await request(reports, student)).code, 403);
  const queue = (await request(reports, reviewer)).body;
  assert.equal(queue.length, 2);
  const report = queue.find(row => row.user === 'visitor');
  assert.equal(report.reason, 'Inappropriate imagery');
  assert.equal(report.kind, 'pass');
  assert.equal(report.pass, 'friend');
  assert.ok(Number.isFinite(Date.parse(report.created)));
  const resolution = row => reports + '/' + encodeURIComponent(row._id) + '/resolve';
  const review = (row, action, reason) => request(resolution(row), reviewer, { action, reason, revision: row.revision ?? 0 });

  assert.equal((await request(resolution(report), student, { action: 'hide', reason: 'Forbidden' })).code, 403);
  assert.equal((await review(report, 'hide', '')).code, 400);
  const hidden = (await review(report, 'hide', 'Image breaks campus guidelines')).body.report;
  assert.equal(hidden.status, 'Hidden');
  assert.equal(hidden.decisions[0].actor, 'maker');
  assert.equal(hidden.decisions[0].reason, 'Image breaks campus guidelines');
  assert.ok(Number.isFinite(Date.parse(hidden.decisions[0].at)));
  assert.equal((await review(report, 'dismiss', 'Stale review')).code, 409);
  assert.equal((await request(pass, student)).code, 404);
  assert.equal((await request(canvas, student)).code, 404);
  const hiddenCanvasImage = await request(decorated.body.backgroundUrl, student);
  assert.equal(hiddenCanvasImage.code, 404);
  assertPrivate(hiddenCanvasImage);
  assert.equal((await request(canvas, owner)).code, 200);
  assert.equal(await ownerPass(), null);
  assert.equal((await request(group, reviewer)).body.passes.friend, null);
  for (const url of [publicPass.body.avatarUrl, publicPass.body.coverUrl]) {
    const reply = await request(url, reviewer);
    assert.equal(reply.code, 404);
    assertPrivate(reply);
  }
  assert.equal((await request(pass, owner)).body.passHidden, true);
  assert.equal((await request('/api/profile', owner, { sharePass: false })).body.passHidden, true);
  assert.equal((await request('/api/profile', owner, { sharePass: true, passHidden: false, bio: 'Updated' })).body.passHidden, true);
  assert.equal((await request(pass, student)).code, 404);
  assert.equal((await request(reports, student, { pass: 'friend', reason: 'Hidden pass' })).code, 404);

  const otherHold = (await review(queue.find(row => row.user === 'maker'), 'hide', 'Second concern confirmed')).body.report;
  const restored = (await review(hidden, 'restore', 'First concern addressed')).body.report;
  assert.equal(restored.status, 'Resolved');
  assert.equal((await request(pass, student)).code, 404);
  await request('/api/profile', owner, { sharePass: false });
  assert.equal((await review(otherHold, 'restore', 'Second concern addressed')).code, 200);
  assert.equal((await request(pass, student)).code, 404);
  assert.equal((await request('/api/profile', owner)).body.passHidden, false);
  await request('/api/profile', owner, { sharePass: true });
  assert.equal((await request(pass, student)).body.bio, 'Updated');
  assert.ok(await ownerPass());
  assert.equal((await request(publicPass.body.avatarUrl, student)).code, 200);

  assert.equal((await request(reports, student, { pass: 'friend', reason: 'New concern' })).code, 200);
  const reopened = (await request(reports, reviewer)).body[0];
  assert.equal((await review(reopened, 'dismiss', 'Content now meets guidelines')).code, 200);
  const history = (await request(reports + '?history=1', reviewer)).body;
  const reviewed = history.find(row => row._id === report._id);
  assert.deepEqual(reviewed.decisions.map(row => row.action), ['hide', 'restore', 'dismiss']);
  assert.equal(reviewed.decisions[0].reportedReason, 'Inappropriate imagery');
  assert.equal(reviewed.decisions.at(-1).reason, 'Content now meets guidelines');
  assert.equal((await request(pass, student)).code, 200);
});

test('shop canvas saves photos and movable stickers with owner and revision checks', async t => {
  const { request, login } = await startDemo(t);
  const [owner, visitor] = await Promise.all([login('maker'), login('friend')]);
  const {body: shop} = await request('/api/listings', owner, {
    name: 'Paper studio', category: 'Art & design', description: 'Campus studio',
  });
  const path = '/api/canvas/shop/' + shop.id;
  const empty = await request(path);
  assert.equal(empty.code, 200);
  assert.deepEqual(empty.body, {revision: 0, color: null, backgroundUrl: null, stickers: []});

  const image = await photo();
  const placement = {id: 'first', preset: 'image', x: 30.456, y: 75, size: 23};
  const design = {
    revision: 0, color: '#f7eadd', background: image, stickers: [{...placement, image}],
  };
  assert.equal((await request(path, visitor, design)).code, 403);
  assert.equal((await request(path, '', design)).code, 401);
  assert.equal((await request(path, owner, {...design, stickers: [{...placement, x: 400}]})).code, 400);

  const attempts = await Promise.all([request(path, owner, design), request(path, owner, design)]);
  assert.deepEqual(attempts.map(result => result.code).sort(), [200, 409]);
  const saved = attempts.find(result => result.code === 200).body;
  assert.equal(saved.revision, 1);
  assert.equal(saved.color, '#F7EADD');
  assert.equal(saved.stickers[0].x, 30.46);
  assert.equal(Object.hasOwn(saved.stickers[0], 'image'), false);
  assert.deepEqual((await request(path)).body, saved);
  const sticker = await request(saved.stickers[0].imageUrl);
  assert.equal(sticker.headers.get('content-type'), 'image/webp');
  assert.equal((await request(saved.backgroundUrl)).code, 200);

  const moved = await request(path, owner, {
    revision: 1, color: saved.color, background: null, stickers: [{...placement, x: 50}],
  });
  assert.equal(moved.code, 200);
  assert.equal(moved.body.revision, 2);
  assert.equal(moved.body.backgroundUrl, null);
  assert.equal(moved.body.stickers[0].x, 50);
  assert.deepEqual((await request(moved.body.stickers[0].imageUrl)).body, sticker.body);
  assert.equal((await request(saved.backgroundUrl)).code, 404);
});

test('archiving a reported product revokes old image links for every nonowner', async t => {
  const { request, login } = await startDemo(t);
  const [owner, student] = await Promise.all([login('maker'), login('friend')]);
  const shop = (await request('/api/listings', owner, {
    name: 'Paper studio', category: 'Art & design', description: 'Campus studio',
  })).body;
  const products = '/api/listings/' + shop.id + '/products';
  const photoData = {
    name: 'Test print', description: 'Campus artwork', kind: 'Fixed', amount: 10,
    availability: 'Sold out', photo: await photo(), alt: 'Tan print',
  };
  const product = await request(products, owner, photoData);
  assert.equal(product.code, 201);
  const image = '/api/products/' + product.body._id + '/image';
  const publicImage = await request(image);
  assert.equal(publicImage.code, 200);
  assertPrivate(publicImage);
  const bookmarked = await request('/api/products/' + product.body._id + '/bookmark', student, { saved: true });
  assert.equal(bookmarked.code, 200);

  assert.equal((await request('/api/reports', student, { product: product.body._id, reason: 'Wrong availability' })).code, 200);
  const [report] = (await request('/api/reports', owner)).body;
  assert.equal(report.product, product.body._id);
  const archive = await request('/api/reports/' + encodeURIComponent(report._id) + '/resolve', owner, { archive: true });
  assert.equal(archive.code, 200);
  assert.deepEqual((await request('/api/reports', owner)).body, []);
  for (const viewer of ['', student]) {
    const unavailable = await request(image, viewer, undefined, { 'if-none-match': publicImage.headers.get('etag') });
    assert.equal(unavailable.code, 404);
    assert.equal(unavailable.body.error, 'Image unavailable.');
    assertPrivate(unavailable);
  }
  const ownerImage = await request(image, owner);
  assert.equal(ownerImage.code, 200);
  assert.deepEqual(ownerImage.body, publicImage.body);
  assertPrivate(ownerImage);
});

async function reportedShop(t) {
  const { request, login } = await startDemo(t);
  const [admin, owner] = await Promise.all([login('maker'), login('friend')]);
  const registration = await request('/api/auth/register', '', {
    handle: 'visitor', password: 'moderation-test-account',
  });
  assert.equal(registration.code, 200);
  const visitor = registration.cookie;
  const business = await request('/api/listings', owner, {
    name: 'Print workshop', category: 'Art & design', description: 'Student prints',
  });
  assert.equal(business.code, 201);
  const shop = business.body.id;
  async function print(name) {
    const item = await request('/api/listings/' + shop + '/products', owner, {
      name, kind: 'Free', description: 'An A4 print', photo: await photo(), alt: name,
    });
    assert.equal(item.code, 201);
    return item.body._id;
  }
  const product = await print('First edition');
  const targets = [{ shop, reason: 'Misleading shop details' }, { product, reason: 'Wrong image' }];
  for (const target of targets) {
    assert.equal((await request('/api/reports', owner, target)).code, 400);
    assert.equal((await request('/api/reports', visitor, target)).code, 200);
    assert.equal((await request('/api/reports', visitor, { ...target, reason: 'Duplicate' })).code, 200);
  }
  const queue = await request('/api/reports', admin);
  assert.equal(queue.code, 200);
  assert.equal(queue.body.length, 2);
  const shopReport = queue.body.find(row => row.shop === shop && !row.product);
  const productReport = queue.body.find(row => row.product === product);
  assert.equal(shopReport?.reason, targets[0].reason);
  assert.equal(productReport?.reason, targets[1].reason);

  async function review(report, action, actor = admin, expected = 200) {
    const history = await request('/api/reports?history=1', admin);
    assert.equal(history.code, 200);
    const current = history.body.find(row => row._id === report._id);
    assert.ok(current, 'Report still available for ' + action);
    const result = await request('/api/reports/' + encodeURIComponent(current._id) + '/action', actor, {
      action, reason: 'Verified by campus moderator', revision: current.revision ?? 0,
      owner: 'visitor', // The target must come from the report, even with a conflicting request body.
    });
    assert.equal(result.code, expected, action + ': ' + (result.body.error || result.code));
  }
  return { request, login, admin, owner, visitor, shop, product, print, shopReport, productReport, review };
}

test('duplicate reports alert only moderators once per target and support reading one or all', async t => {
  const { request, admin, owner, visitor } = await reportedShop(t);
  async function feed(cookie) {
    const response = await request('/api/notifications?type=all', cookie);
    assert.equal(response.code, 200);
    return response.body;
  }
  const alerts = page => page.events.filter(event => event.type === 'reports');
  const inbox = await feed(admin);
  assert.equal(inbox.counts.reports, 2);
  const [first, second] = alerts(inbox);
  assert.equal(alerts(inbox).length, 2);
  assert.notEqual(first.id, second.id);
  assert.ok(alerts(inbox).every(event => !event.read));
  const read = (user, data) => request('/api/notifications/read', user, data);
  for (const user of [owner, visitor]) {
    const personal = await feed(user);
    assert.equal(personal.counts.reports ?? 0, 0);
    assert.deepEqual(alerts(personal), []);
    assert.equal((await request('/api/reports?history=1', user)).code, 403);
    assert.deepEqual((await read(user, { ids: [first.id] })).body.readIds, []);
  }
  assert.equal((await read(admin, { through: inbox.asOf, type: 'orders' })).code, 200);
  assert.equal((await feed(admin)).counts.reports, 2, 'Clearing order alerts leaves reports unread');
  assert.deepEqual((await read(admin, { ids: [first.id] })).body.readIds, [first.id]);
  const partial = await feed(admin);
  assert.equal(partial.counts.reports, 1);
  assert.equal(alerts(partial).find(event => event.id === first.id).read, true);
  assert.equal(alerts(partial).find(event => event.id === second.id).read, false);
  assert.equal((await read(admin, { through: partial.asOf, type: 'all' })).code, 200);
  const cleared = await feed(admin);
  assert.equal(cleared.counts.reports, 0);
  assert.ok(alerts(cleared).every(event => event.read));
  assert.equal((await request('/api/reports', admin)).body.length, 2, 'Reading leaves reports open');
});

test('a ban revokes every session for the reported seller and an unban requires a fresh login', async t => {
  const { request, login, owner, visitor, shopReport, review } = await reportedShop(t);
  const otherDevice = await login('friend');
  const session = async cookie => (await request('/api/notifications', cookie)).code;
  await review(shopReport, 'ban', visitor, 403);
  assert.equal(await session(owner), 200);
  await review(shopReport, 'ban');
  for (const cookie of [owner, otherDevice]) assert.ok([401, 403].includes(await session(cookie)));
  assert.equal(await session(visitor), 200, 'A forged owner must not redirect a ban to the reporter');
  const blocked = await request('/api/auth/login', '', { handle: 'friend', password: 'CampusDemo24!' });
  assert.ok([401, 403].includes(blocked.code));
  await review(shopReport, 'unban', visitor, 403);
  await review(shopReport, 'unban');
  for (const cookie of [owner, otherDevice]) assert.equal(await session(cookie), 401);
  assert.equal(await session(await login('friend')), 200);
});

test('a moderator can delete one reported product and still remove the business after banning its seller', async t => {
  const { request, visitor, shop, product, print, shopReport, productReport, review } = await reportedShop(t);
  const other = await print('Second edition');
  const details = async id => (await request('/api/listings/detail?' + new URLSearchParams({shop, product:id}), visitor)).body;
  const image = async id => (await request('/api/products/' + id + '/image', visitor)).code;
  await review(productReport, 'deleteProduct', visitor, 403);
  await review(shopReport, 'deleteBusiness', visitor, 403);
  assert.equal(await image(product), 200);
  assert.equal(await image(other), 200);
  await review(productReport, 'deleteProduct');
  assert.equal((await details(product)).product, null);
  assert.equal(await image(product), 404);
  const remaining = await details(other);
  assert.equal(remaining.business.id, shop);
  assert.equal(remaining.product._id, other);
  assert.equal(await image(other), 200);
  await review(shopReport, 'ban');
  await review(shopReport, 'deleteBusiness');
  const removed = await details(other);
  assert.equal(removed.business, null);
  assert.equal(removed.product, null);
  assert.equal(await image(other), 404);
});
