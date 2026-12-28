import {createHash} from 'node:crypto';

// Only the existing Konnekt deployment has a default reviewer. Forks opt in.
// This is a lookup value, never a credential. Google supplies the verified identity.
const liveReviewer = 'bc5e6dc4413cf84da7a991b84a701293bef34205496d872bfe2fac8c8eed5913';
export function reviewerKey(access, env) {
  if (!access.googleEnabled) return '';
  const origin = access.publicOrigin || new URL(access.redirectUri).origin;
  const key = env.ADMIN_GOOGLE_EMAIL_SHA256 ?? (origin === 'https://bsu-connect.onrender.com' ? liveReviewer : '');
  return /^[a-f0-9]{64}$/.test(key) ? key : '';
}

// Called only after OAuth2Client.verifyIdToken verifies the token and audience.
// The subject identifies the account. A verified Gmail address authorises this session (Google, n.d.).
export function verifiedReviewer(claims, key) {
  if (!key || !claims?.sub || claims.email_verified !== true || typeof claims.email !== 'string') return false;
  const email = claims.email.trim().toLowerCase();
  return email.endsWith('@gmail.com') && createHash('sha256').update(email).digest('hex') === key;
}

export function adminSession(account, session, key, demo) {
  if (!account || account.banned || account._id !== session.handle) return false;
  if (demo) return account._id === 'maker';
  return Boolean(key && account.provider === 'google' && session.adminKey === key);
}

export async function reportTargets(store, reports, actor, display) {
  async function byId(collection, ids, projection) {
    const unique = [...new Set(ids.filter(Boolean))];
    if (!unique.length) return new Map();
    const rows = await store.find(collection, { _id: { $in: unique } }, projection);
    return new Map(rows.map(row => [row._id, row]));
  }
  const [shops, products] = await Promise.all([
    byId('listings', reports.map(r => r.shop), { name:1, owner:1 }),
    byId('products', reports.map(r => r.product), { name:1, shop:1, availability:1 }),
  ]);
  const ownerOf = r => r.pass || r.owner || shops.get(r.shop)?.owner;
  const accounts = await byId('users', reports.map(ownerOf), { display:1, banned:1 });
  return reports.map(report => {
    const shop = shops.get(report.shop);
    const item = products.get(report.product);
    const owner = ownerOf(report);
    const account = accounts.get(owner);
    const current = Boolean(shop && shop.owner === owner);
    return { ...report, target: {
      owner, display: account && display(account, owner), banned: Boolean(account?.banned),
      canBan: Boolean(account && owner !== actor),
      shopName: shop?.name || report.shopName, shopExists: current,
      productName: item?.name, productExists: Boolean(current && item && item.shop === report.shop),
      archived: item?.availability === 'Archived',
    }};
  });
}

export function registerAdminActions(app, {store, signed, field, fail, now, privateResponse}) {
  // Resolve identity and ownership on every request, including direct API calls (OWASP, n.d.).
  app.post('/api/reports/:id/action', async (req, res) => {
    privateResponse(res);
    const actor = signed(req);
    if (!req.admin) fail(403, 'Administrator access required.');
    const {action, revision} = req.body || {};
    if (!['ban', 'unban', 'deleteBusiness', 'deleteProduct'].includes(action)) fail(400, 'Choose a review action.');
    const reason = field(req.body.reason, 200, 'review reason');
    const report = await store.get('reports', req.params.id);
    if (!report) fail(404, 'Report unavailable.');
    if (revision !== (report.revision ?? 0)) fail(409, 'This report changed. Refresh the queue.');
    const shop = report.shop && await store.get('listings', report.shop);
    const owner = report.pass || report.owner || shop?.owner;
    if (!owner || owner === actor) fail(403, 'You cannot take this action on your own account.');
    const decision = { action, actor, reason, at:now(), reportedReason:report.reason };
    if (action === 'ban' || action === 'unban') {
      const account = await store.get('users', owner);
      const banned = action === 'ban';
      if (!account || Boolean(account.banned) === banned) fail(409, 'Account status changed. Refresh the queue.');
      await store.reviewAccount(report, decision, account, banned);
    } else {
      if (!shop || shop.owner !== owner) fail(409, 'The business changed. Refresh the queue.');
      if (action === 'deleteProduct' && !report.product) fail(400, 'This report is not for a listing.');
      const review = { report, decision, owner };
      const deleted = action === 'deleteProduct'
        ? await store.deleteProduct(shop._id, report.product, review)
        : await store.deleteBusiness(shop._id, owner, review);
      if (!deleted) fail(409, 'This listing or business is no longer available.');
    }
    res.json({ok:true});
  });
}
