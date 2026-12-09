// Reeshaya — dynamic local preview of the Shopify theme.
// Every URL is rendered on request from the theme folders at the repo root with real catalogue data (catalog.json),
// and the cart / search / recommendations endpoints behave like Shopify's, so the whole store is clickable.
// Start: `npm run dev` in the project root  →  http://localhost:4173
const http = require('http');
const fs = require('fs');
const path = require('path');
const { THEME, read, exists, loadSettings, makeEngine, renderSection } = require('./engine');
const C = require('./catalog');

const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const ORIGIN = `http://localhost:${PORT}`;

/* ---------------------------------------------------------------- menus */
const L = (title, url, links = []) => ({ title, url, links });
const MENUS = {
  'main-menu': [
    L('New in', '/collections/trending-now'),
    L('Kurtas', '/collections/kurtis', [L('Short kurti', '/collections/short-kurti'), L('Long kurti', '/collections/long-kurti'), L('Dupatta sets', '/collections/dupatta-set')]),
    L('Dresses', '/collections/dresses'),
    L('Co-ord sets', '/collections/co-ord-sets'),
    L('Tops', '/collections/tops', [L('Short tops', '/collections/short-tops'), L('Shirts', '/collections/shirts')]),
    L('Bottoms', '/collections/skirts', [L('Long skirts', '/collections/long-skirts'), L('Short skirts', '/collections/short-skirts'), L('Palazzos', '/collections/palazzos')]),
    L('Our story', '/pages/about-us'),
    L('Blouses', '/collections/blouses')
  ],
  footer: [L('Track your order', '/pages/track-order'), L('FAQs', '/pages/faq'), L('Shipping policy', '/policies/shipping-policy'), L('Returns & exchanges', '/policies/refund-policy'), L('Contact us', '/pages/contact'), L('About us', '/pages/about-us')]
};
function menusFor(pathname) {
  const mark = (links) => links.map((l) => {
    const kids = mark(l.links);
    const active = pathname === l.url;
    return { ...l, links: kids, active, current: active, child_active: kids.some((k) => k.active || k.child_active) };
  });
  return Object.fromEntries(Object.entries(MENUS).map(([h, links]) => [h, { handle: h, links: mark(links) }]));
}

/* ---------------------------------------------------------------- cart (in memory) */
const cartState = { lines: [], note: '', discount: null };
const DISCOUNTS = { FIRST10: 10 };
function cartObject() {
  const items = cartState.lines.map((l, i) => {
    const { product: p, variant: v } = C.byVariant[l.variantId];
    const line = v.price * l.quantity;
    return {
      key: `${v.id}:${i}`, id: v.id, variant_id: v.id, product_id: p.id, quantity: l.quantity, title: p.has_only_default_variant ? p.title : `${p.title} - ${v.title}`,
      product: p, variant: v, url: v.url, image: p.featured_media, handle: p.handle, sku: '',
      options_with_values: p.has_only_default_variant ? [] : [{ name: 'Size', value: v.title }],
      properties: [], line_level_discount_allocations: [], selling_plan_allocation: null,
      price: v.price, final_price: v.price, original_price: v.price, original_line_price: line, final_line_price: line, line_price: line
    };
  });
  const subtotal = items.reduce((s, x) => s + x.final_line_price, 0);
  const pct = cartState.discount ? DISCOUNTS[cartState.discount] : 0;
  const disc = Math.round(subtotal * pct / 100);
  const apps = disc ? [{ title: cartState.discount, type: 'discount_code', value: pct, value_type: 'percentage', total_allocated_amount: disc }] : [];
  return {
    items, item_count: items.reduce((s, x) => s + x.quantity, 0), items_subtotal_price: subtotal, original_total_price: subtotal,
    total_discount: disc, total_price: subtotal - disc, note: cartState.note, currency: { iso_code: 'INR', symbol: '₹' }, taxes_included: true,
    requires_shipping: items.length > 0, discount_applications: apps, cart_level_discount_applications: apps
  };
}
const itemJson = (x) => ({ id: x.id, variant_id: x.id, key: x.key, quantity: x.quantity, title: x.title, product_title: x.product.title, variant_title: x.variant.title, handle: x.handle, url: x.url, price: x.price, line_price: x.final_line_price, final_line_price: x.final_line_price, image: x.image && x.image.src });
const cartJson = (tried) => { const c = cartObject(); const codes = cartState.discount ? [{ code: cartState.discount, applicable: c.total_discount > 0 }] : []; if (tried && !codes.some((d) => d.code === tried)) codes.push({ code: tried, applicable: false }); return { token: 'local-preview', note: c.note, item_count: c.item_count, total_price: c.total_price, items_subtotal_price: c.items_subtotal_price, total_discount: c.total_discount, discount_codes: codes, currency: 'INR', items: c.items.map(itemJson) }; };

/* ---------------------------------------------------------------- routing → page context */
const PAGE_TEMPLATES = { 'about-us': 'page.about', about: 'page.about', contact: 'page.contact', faq: 'page.faq', 'track-order': 'page.track-order', wishlist: 'page.wishlist' };
const PAGE_TITLES = { 'page.about': 'Our story', 'page.contact': 'Contact us', 'page.faq': 'FAQs', 'page.track-order': 'Track your order', 'page.wishlist': 'Wishlist' };

function route(url) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const q = url.searchParams;
  let m;
  if (p === '/') return { template: 'index', pageType: 'index', title: 'Reeshaya — Hand block printed clothing' };
  if (p === '/collections') return { template: 'list-collections', pageType: 'list-collections', title: 'Collections' };
  if ((m = p.match(/^\/collections\/([^/]+)\/products\/([^/]+)$/)) || (m = p.match(/^\/products\/([^/]+)$/))) {
    const handle = m[2] || m[1];
    const prod = C.byHandle[handle];
    if (!prod) return notFound();
    const product = q.get('variant') ? C.withVariant(prod, q.get('variant')) : prod;
    const collection = m[2] ? C.collections[m[1]] || null : null;
    return { template: 'product', pageType: 'product', title: product.title, extra: { product, collection }, description: product.description };
  }
  if ((m = p.match(/^\/collections\/([^/]+)$/))) {
    const collection = C.collectionForRequest(m[1], url.pathname, q);
    if (!collection) return notFound();
    return { template: collection.template_suffix ? `collection.${collection.template_suffix}` : 'collection', pageType: 'collection', title: collection.title, extra: { collection, current_tags: null } };
  }
  if (p === '/cart') return { template: 'cart', pageType: 'cart', title: 'Your bag' };
  if (p === '/search') {
    const terms = q.get('q') || '';
    const results = C.search(terms);
    return { template: 'search', pageType: 'search', title: terms ? `Search: ${terms}` : 'Search', extra: { search: { performed: !!terms, terms, results, results_count: results.length } } };
  }
  if ((m = p.match(/^\/pages\/([^/]+)$/))) {
    const t = PAGE_TEMPLATES[m[1]];
    if (!t) return notFound();
    return { template: t, pageType: 'page', title: PAGE_TITLES[t], extra: { page: { title: PAGE_TITLES[t], handle: m[1], content: t === 'page.contact' ? '<p>We usually reply within one working day.</p>' : '' } } };
  }
  if ((m = p.match(/^\/policies\/([^/]+)$/))) {
    const title = m[1].split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    return { template: 'page', pageType: 'page', title, extra: { page: { title, content: `<p>In the live store this page shows your <strong>${title}</strong> from Shopify Admin → Settings → Policies. Copy the text from the current website into Shopify and it appears here automatically.</p>` } } };
  }
  if (p === '/account' || p === '/account/login') return { template: 'customers/login', pageType: 'customers/login', title: 'Log in' };
  if (p === '/account/register') return { template: 'customers/register', pageType: 'customers/register', title: 'Create account' };
  return notFound();
}
const notFound = () => ({ template: '404', pageType: '404', title: 'Page not found', status: 404 });

// Sample photos for homepage/about sections that the merchant fills in the theme editor
function samplePhotos(tpl, t) {
  const s = t.sections, img = (h, i = 0) => C.byHandle[h] && C.byHandle[h].media[i] && C.byHandle[h].media[i].src;
  if (tpl === 'index') {
    if (s.summer) s.summer.settings.feature_image = img('reeshaya-floral-mini-dress');
    if (s.lookbook) { const pics = C.products.slice(10, 34).map((p) => p.featured_media && p.featured_media.src).filter(Boolean); Object.values(s.lookbook.blocks).forEach((b, i) => { b.settings.image = pics[i * 3]; }); }
  }
  if (tpl === 'page.about') {
    if (s.intro && !s.intro.blocks.slide.settings.image_asset) s.intro.blocks.slide.settings.image = img('indigo-anarkali-set');
    if (s.craft) s.craft.settings.image = img('noor-grey-floral-handblock-print-a-line-kurta-set');
  }
}

function buildContext(url) {
  const r = route(url);
  const settings = loadSettings();
  const helpers = {
    page: parseInt(url.searchParams.get('page'), 10) || 1,
    posted: url.searchParams.has('posted'),
    pageUrl: (n) => { const q = new URLSearchParams(url.search); if (n > 1) q.set('page', n); else q.delete('page'); const s = q.toString(); return url.pathname + (s ? '?' + s : ''); },
    resolveSetting: (s, v) => {
      if (v === undefined || v === null || v === '') return v;
      if (s.type === 'collection') return C.collections[v] || null;
      if (s.type === 'link_list') return menus[v] || { links: [] };
      if (s.type === 'product') return C.byHandle[v] || null;
      if (s.type === 'image_picker') return typeof v === 'string' ? { src: v, alt: '', width: 1200, height: 1500, aspect_ratio: 0.8 } : v;
      return v;
    }
  };
  const menus = menusFor(url.pathname);
  const globals = {
    settings, linklists: menus, collections: C.collections, all_products: C.byHandle,
    shop: { name: 'Reeshaya', url: ORIGIN, description: 'Hand block printed clothing, made in India.', customer_accounts_enabled: true, money_format: '₹{{amount}}', enabled_payment_types: ['upi', 'visa', 'master', 'rupay', 'paytm'], policies: [{ title: 'Refund policy', url: '/policies/refund-policy' }, { title: 'Privacy policy', url: '/policies/privacy-policy' }, { title: 'Terms of service', url: '/policies/terms-of-service' }, { title: 'Shipping policy', url: '/policies/shipping-policy' }], shipping_policy: { body: 'x', url: '/policies/shipping-policy' }, checkout: {}, password_message: '' },
    cart: cartObject(),
    routes: { root_url: '/', cart_url: '/cart', cart_add_url: '/cart/add', cart_change_url: '/cart/change', cart_update_url: '/cart/update', search_url: '/search', predictive_search_url: '/search/suggest', product_recommendations_url: '/recommendations/products', account_url: '/account', account_login_url: '/account/login', account_register_url: '/account/register', account_logout_url: '/', account_addresses_url: '/account', all_products_collection_url: '/collections/all', collections_url: '/collections' },
    request: { page_type: r.pageType, path: url.pathname, locale: { iso_code: 'en' }, origin: ORIGIN, host: `localhost:${PORT}` },
    template: { name: r.pageType.replace(/^customers\//, ''), suffix: r.template.includes('.') ? r.template.split('.')[1] : null, directory: r.template.startsWith('customers/') ? 'customers' : null },
    canonical_url: ORIGIN + url.pathname, page_title: r.title, page_description: r.description ? String(r.description).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) : 'Hand block printed, breathable cotton clothing made in India.',
    content_for_header: '', current_page: helpers.page, customer: null, recommendations: { 'performed?': false, products: [], products_count: 0 },
    ...(r.extra || {})
  };
  const engine = makeEngine(globals, helpers);
  return { r, engine, helpers, globals };
}

function templateJson(name) {
  const t = JSON.parse(read(`templates/${name}.json`));
  return t;
}

async function renderPage(url) {
  const { r, engine, helpers } = buildContext(url);
  const t = templateJson(r.template);
  samplePhotos(r.template, t);
  let body = '';
  for (const id of t.order) {
    if (t.sections[id].disabled) continue;
    body += await renderSection(engine, t.sections[id].type, `template--${id}`, t.sections[id], '', helpers);
  }
  const html = await engine.parseAndRender(read('layout/theme.liquid'), { content_for_layout: body });
  return { status: r.status || 200, html };
}

// Shopify Section Rendering API: render named sections in the context of a page URL
async function renderSectionsFor(url, ids) {
  const { r, engine, helpers } = buildContext(url);
  const t = templateJson(r.template);
  samplePhotos(r.template, t);
  const groups = ['header-group', 'footer-group'].map((g) => JSON.parse(read(`sections/${g}.json`)));
  const out = {};
  for (const id of ids) {
    let html = null;
    if (id.startsWith('template--') && t.sections[id.slice(10)]) {
      const key = id.slice(10);
      html = await renderSection(engine, t.sections[key].type, id, t.sections[key], '', helpers);
    } else if (id.startsWith('sections--')) {
      const g = groups.find((x) => x.sections[id.slice(10)]);
      if (g) html = await renderSection(engine, g.sections[id.slice(10)].type, id, g.sections[id.slice(10)], '', helpers);
    } else if (/^[a-z0-9-]+$/.test(id) && exists(`sections/${id}.liquid`)) {
      html = await renderSection(engine, id, id, {}, '', helpers);
    }
    out[id] = html;
  }
  return out;
}

/* ---------------------------------------------------------------- request helpers */
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const send = (res, status, body, type = 'text/html; charset=utf-8', extra = {}) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra }); res.end(body); };
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8');
const redirect = (res, to) => { res.writeHead(302, { Location: to }); res.end(); };

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const buf = Buffer.concat(chunks);
      const type = req.headers['content-type'] || '';
      const fields = {};
      const add = (k, v) => { if (k in fields) fields[k] = [].concat(fields[k], v); else fields[k] = v; };
      try {
        if (type.includes('application/json')) return resolve(JSON.parse(buf.toString() || '{}'));
        if (type.includes('multipart/form-data')) {
          const boundary = '--' + type.split('boundary=')[1];
          buf.toString('binary').split(boundary).forEach((part) => {
            const m = part.match(/name="([^"]+)"\r\n\r\n([\s\S]*)\r\n$/);
            if (m) add(m[1], Buffer.from(m[2], 'binary').toString('utf8'));
          });
          return resolve(fields);
        }
        new URLSearchParams(buf.toString()).forEach((v, k) => add(k, v));
      } catch (e) { /* ignore malformed bodies */ }
      resolve(fields);
    });
  });
}
const sectionsParam = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((s) => s.trim()).filter(Boolean);

/* ---------------------------------------------------------------- cart API */
function addToCart(variantId, qty) {
  const hit = C.byVariant[variantId];
  if (!hit) return { status: 404, message: 'Cart Error', description: 'This product variant could not be found.' };
  if (!hit.variant.available) return { status: 422, message: 'Cart Error', description: `${hit.product.title}${hit.product.has_only_default_variant ? '' : ' - ' + hit.variant.title} is sold out.` };
  const line = cartState.lines.find((l) => String(l.variantId) === String(variantId));
  if (line) line.quantity += qty; else cartState.lines.push({ variantId: hit.variant.id, quantity: qty });
  return null;
}

async function handleCart(req, res, url) {
  const p = url.pathname.replace(/\.js$/, '');
  // Shopify answers with JSON for *.js URLs and for AJAX requests that ask for JSON
  const isJs = url.pathname.endsWith('.js') || /application\/json/.test(req.headers.accept || '') || req.headers['x-requested-with'] === 'XMLHttpRequest';
  const body = req.method === 'POST' ? await readBody(req) : {};
  const withSections = async (obj) => {
    const ids = sectionsParam(body.sections);
    if (ids.length) obj.sections = await renderSectionsFor(new URL(body.sections_url || '/', ORIGIN), ids);
    return obj;
  };

  if (p === '/cart' && req.method === 'GET' && isJs) return json(res, 200, cartJson());

  if (p === '/cart/add') {
    const id = body.id || (body.items && body.items[0] && body.items[0].id);
    const qty = Math.max(1, parseInt(body.quantity || (body.items && body.items[0] && body.items[0].quantity) || 1, 10));
    const err = addToCart(id, qty);
    if (!isJs) return redirect(res, body.return_to || '/cart');
    if (err) return json(res, err.status, err);
    const item = cartObject().items.find((x) => String(x.id) === String(id));
    return json(res, 200, await withSections(itemJson(item)));
  }

  if (p === '/cart/change') {
    let idx = body.line ? parseInt(body.line, 10) - 1 : cartState.lines.findIndex((l) => String(l.variantId) === String(body.id));
    const qty = Math.max(0, parseInt(body.quantity, 10) || 0);
    if (idx < 0 || idx >= cartState.lines.length) return json(res, 400, { status: 400, message: 'Cart Error', description: 'That line is no longer in your bag.' });
    if (qty === 0) cartState.lines.splice(idx, 1); else cartState.lines[idx].quantity = qty;
    return json(res, 200, await withSections(cartJson()));
  }

  if (p === '/cart/update') {
    if (typeof body.note === 'string') cartState.note = body.note;
    if (body.updates) Object.entries(body.updates).forEach(([vid, q]) => { const l = cartState.lines.find((x) => String(x.variantId) === vid); if (l) l.quantity = parseInt(q, 10) || 0; });
    cartState.lines = cartState.lines.filter((l) => l.quantity > 0);
    // Like Shopify: "discount" replaces the cart's codes (comma-separated); unknown codes come back applicable: false
    let tried = null;
    if (typeof body.discount === 'string') {
      const codes = body.discount.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);
      const good = codes.find((c) => DISCOUNTS[c]);
      cartState.discount = good || null;
      tried = codes.find((c) => !DISCOUNTS[c]) || null;
    }
    return json(res, 200, await withSections(cartJson(tried)));
  }

  if (p === '/cart/clear') { cartState.lines = []; cartState.discount = null; return isJs ? json(res, 200, cartJson()) : redirect(res, '/cart'); }

  if (p === '/cart' && req.method === 'POST') {
    if (typeof body.note === 'string') cartState.note = body.note;
    return redirect(res, 'checkout' in body ? '/checkout' : '/cart');
  }
  return null;
}

function checkoutPage() {
  const c = cartObject();
  const money = (n) => '₹' + (n / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 });
  const rows = c.items.map((x) => `<tr><td>${x.title}</td><td>× ${x.quantity}</td><td style="text-align:right">${money(x.final_line_price)}</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Checkout — local preview</title>
<style>body{font-family:system-ui,sans-serif;background:#F7F1E8;color:#3B261C;display:grid;place-items:center;min-height:100vh;margin:0;padding:1rem}main{max-width:520px;width:100%;background:#fff;padding:2rem;border:1px solid #e6dccb}h1{font-family:Georgia,serif;font-weight:400}table{width:100%;border-collapse:collapse;margin:1rem 0}td{padding:.5rem 0;border-bottom:1px solid #eee}a{color:#B4583B}</style></head>
<body><main><h1>Checkout</h1><p>On the live store this opens <strong>Shopify's secure checkout</strong> (address, shipping, UPI / cards / net banking via your payment provider). The local preview stops here.</p>
<table>${rows || '<tr><td>Your bag is empty</td></tr>'}${c.total_discount ? `<tr><td colspan="2">Discount (${c.discount_applications[0].title})</td><td style="text-align:right">−${money(c.total_discount)}</td></tr>` : ''}<tr><td colspan="2"><strong>Total</strong></td><td style="text-align:right"><strong>${money(c.total_price)}</strong></td></tr></table>
<p><a href="/cart">← Back to bag</a> · <a href="/">Continue shopping</a></p></main></body></html>`;
}

/* ---------------------------------------------------------------- server */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  try {
    // Theme assets straight from assets/
    if (url.pathname.startsWith('/assets/')) {
      const f = path.join(THEME, 'assets', path.basename(url.pathname));
      if (!fs.existsSync(f)) return send(res, 404, 'Not found', 'text/plain');
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      return fs.createReadStream(f).pipe(res);
    }
    if (url.pathname === '/favicon.ico') return send(res, 204, '');
    if (url.pathname === '/__preview') return json(res, 200, { preview: 'reeshaya-dynamic', products: C.products.length });

    // Cart API + forms
    if (url.pathname.startsWith('/cart')) { const done = await handleCart(req, res, url); if (done !== null) return; }
    if (url.pathname === '/checkout') return send(res, 200, checkoutPage());
    if (url.pathname.startsWith('/discount/')) {
      const code = decodeURIComponent(url.pathname.split('/')[2] || '').toUpperCase();
      if (DISCOUNTS[code]) cartState.discount = code;
      return redirect(res, url.searchParams.get('redirect') || '/cart');
    }
    if (req.method === 'POST') { // contact / newsletter / account forms: show the "posted" state
      await readBody(req);
      const back = new URL(req.headers.referer || '/', ORIGIN);
      return redirect(res, back.pathname + (back.pathname === '/account/login' || back.pathname === '/account' ? '' : '?posted=1'));
    }

    // Predictive search
    if (url.pathname === '/search/suggest') {
      const q = url.searchParams.get('q') || '';
      const { engine, helpers } = buildContext(new URL('/search', ORIGIN));
      const predictive_search = { performed: true, terms: q, resources: { products: C.search(q, 6), collections: C.searchCollections(q), pages: [] } };
      const html = await engine.parseAndRender(read('sections/predictive-search.liquid'), { predictive_search });
      return send(res, 200, `<div id="shopify-section-predictive-search" class="shopify-section">${html}</div>`);
    }

    // Product recommendations (rendered as the product template's "related" section)
    if (url.pathname === '/recommendations/products') {
      const pid = url.searchParams.get('product_id');
      const prod = C.products.find((x) => String(x.id) === String(pid));
      const sid = url.searchParams.get('section_id') || 'template--related';
      if (!prod) return send(res, 404, '');
      const { engine, helpers, globals } = buildContext(new URL(prod.url, ORIGIN));
      const recs = C.recommendations(pid, parseInt(url.searchParams.get('limit'), 10) || 8);
      globals.recommendations = { 'performed?': true, products: recs, products_count: recs.length };
      const t = templateJson('product');
      const key = sid.replace(/^template--/, '');
      if (!t.sections[key]) return send(res, 404, '');
      return send(res, 200, await renderSection(engine, t.sections[key].type, sid, t.sections[key], '', helpers));
    }

    // Section Rendering API on any page: ?section_id=x  or  ?sections=a,b
    const sid = url.searchParams.get('section_id');
    const sids = url.searchParams.get('sections');
    if (sid || sids) {
      const pageUrl = new URL(url.pathname, ORIGIN);
      url.searchParams.forEach((v, k) => { if (k !== 'section_id' && k !== 'sections') pageUrl.searchParams.append(k, v); });
      if (route(pageUrl).status === 404) return send(res, 404, '');
      const out = await renderSectionsFor(pageUrl, sid ? [sid] : sectionsParam(sids));
      return sid ? (out[sid] ? send(res, 200, out[sid]) : send(res, 404, '')) : json(res, 200, out);
    }

    // Pages
    const { status, html } = await renderPage(url);
    return send(res, status, html);
  } catch (e) {
    console.error(`[preview] ${req.method} ${req.url}\n${e.stack || e}`);
    return send(res, 500, `<pre style="padding:2rem;white-space:pre-wrap">Theme render error on ${req.url}\n\n${String(e.message || e).replace(/</g, '&lt;')}\n\nFix the file and refresh.</pre>`);
  }
});

server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  // Is the thing on this port the current dynamic preview, or an old/static one?
  let current = false;
  try { current = (await (await fetch(`${ORIGIN}/__preview`)).json()).preview === 'reeshaya-dynamic'; } catch (err) { current = false; }
  if (current) {
    console.log(`\n  The Reeshaya preview is already running:  http://localhost:${PORT}\n  (Use that window. Press Ctrl+C there to stop it.)\n`);
  } else {
    console.error('\n  ✗ Port ' + PORT + ' is taken by an OLD preview server (or another app).');
    console.error('    That old version shows the same product on every page and the bag does not work.\n');
    console.error('    Fix: go to the other Command Prompt window, press Ctrl+C, then run  npm run dev  again.');
    console.error('    (Or close all Command Prompt windows running the preview and start it again.)\n');
  }
  process.exit(current ? 0 : 1);
});

server.listen(PORT, () => {
  console.log(`\n  Reeshaya website:  http://localhost:${PORT}\n`);
  console.log(`  (${C.products.length} products · live cart, filters, search · edits show on refresh · Ctrl+C to stop)\n`);
});
