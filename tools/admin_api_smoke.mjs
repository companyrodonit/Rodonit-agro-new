/**
 * Смоук адмінки через REST під логіном (лише читання, нічого не пише).
 * Перевіряє те, що зачіпають security-фікси Payload 3.94.2: вхід, /me, списки з depth
 * (relationship), чернетки (draft), глобали, пошук по полю зв'язку, і що без логіну
 * закрите лишається закритим (leads, users).
 *
 * Креди — лише з оточення (RODONIT_ADMIN_EMAIL / RODONIT_ADMIN_PASSWORD), не друкуються.
 * Запуск: node tools/admin_api_smoke.mjs http://localhost:4002
 */
const BASE = (process.argv[2] || 'http://localhost:4002').replace(/\/$/, '');
const email = process.env.RODONIT_ADMIN_EMAIL;
const password = process.env.RODONIT_ADMIN_PASSWORD;
if (!email || !password) { console.error('Немає RODONIT_ADMIN_EMAIL / RODONIT_ADMIN_PASSWORD'); process.exit(2); }

let fails = 0;
const ok = (c, m) => { console.log(`${c ? '✓' : '✗'} ${m}`); if (!c) fails++; };
const j = async (path, token, init = {}) => {
  const r = await fetch(BASE + path, { ...init, headers: { 'content-type': 'application/json', ...(token ? { Authorization: `JWT ${token}` } : {}), ...(init.headers || {}) } });
  let body = null; try { body = await r.json(); } catch {}
  return { status: r.status, body };
};

// без логіну
for (const c of ['leads', 'users']) {
  const r = await j(`/api/${c}?limit=1`);
  ok(r.status === 403 || (r.status === 200 && (r.body?.docs?.length ?? 0) === 0), `без логіну /api/${c} закрито (HTTP ${r.status})`);
}
const pub = await j('/api/products?limit=1&depth=1');
ok(pub.status === 200 && pub.body?.docs?.length > 0, `публічні products читаються (HTTP ${pub.status})`);

// логін
const login = await j('/api/users/login', null, { method: 'POST', body: JSON.stringify({ email, password }) });
ok(login.status === 200 && !!login.body?.token, `вхід адміна (HTTP ${login.status})`);
const t = login.body?.token;
if (!t) { console.log(`ПІДСУМОК: ${fails} помилок`); process.exit(1); }

const me = await j('/api/users/me', t);
ok(me.status === 200 && !!me.body?.user?.id, '/api/users/me');

for (const c of ['products', 'cultures', 'solutions', 'categories', 'distributors', 'posts', 'blog-categories', 'media', 'leads', 'users']) {
  const r = await j(`/api/${c}?limit=3&depth=2`, t);
  ok(r.status === 200 && Array.isArray(r.body?.docs), `адмін: /api/${c} depth=2 → ${r.body?.totalDocs ?? '?'} записів (HTTP ${r.status})`);
}
const drafts = await j('/api/posts?limit=3&draft=true&depth=1', t);
ok(drafts.status === 200, `адмін: posts draft=true (HTTP ${drafts.status})`);
for (const g of ['home', 'settings']) {
  const r = await j(`/api/globals/${g}?depth=1`, t);
  ok(r.status === 200 && r.body && typeof r.body === 'object', `адмін: глобал ${g} (HTTP ${r.status})`);
}
// фільтр по полю зв'язку (вкладений relationship-запит)
const cat = (await j('/api/categories?limit=1', t)).body?.docs?.[0];
if (cat) {
  const r = await j(`/api/products?limit=50&where[category][equals]=${cat.id}`, t);
  ok(r.status === 200, `адмін: products where category=${cat.id} → ${r.body?.totalDocs ?? '?'} (HTTP ${r.status})`);
}
const pubCult = await j('/api/cultures?limit=2&depth=2');
ok(pubCult.status === 200 && pubCult.body?.docs?.length > 0, `публічні cultures depth=2 (HTTP ${pubCult.status})`);

await j('/api/users/logout', t, { method: 'POST' });
console.log(`ПІДСУМОК: ${fails} помилок`);
process.exit(fails ? 1 : 0);
