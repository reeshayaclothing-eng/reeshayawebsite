// Product + collection data for the local preview, built from catalog.json
// (scraped from reeshaya.com by fetch-products.js). Shapes mirror Shopify's Liquid objects.
const fs = require('fs');
const path = require('path');

const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalog.json'), 'utf8'));

// Old WordPress photo links → the same photos on the live Shopify store (see refresh-images.js)
const liveFile = path.join(__dirname, 'live-images.json');
const LIVE = fs.existsSync(liveFile) ? JSON.parse(fs.readFileSync(liveFile, 'utf8')) : {};
const photoKey = (u) => decodeURIComponent(String(u).split('?')[0].split('/').pop()).toLowerCase()
  .replace(/-scaled/g, '').replace(/(\.|_|-)(jpe?g|png|webp)/g, '').replace(/[^a-z0-9]/g, '');
const LIVE_BY_NAME = new Map();
Object.values(LIVE).forEach((srcs) => srcs.forEach((s) => LIVE_BY_NAME.set(photoKey(s), s)));
function livePhoto(src, handle, i) {
  if (!/\/wp-content\/uploads\//.test(src)) return src;
  const byName = LIVE_BY_NAME.get(photoKey(src));
  if (byName) return byName;
  const same = LIVE[handle];
  return same && same.length ? same[i % same.length] : src;
}

let mediaId = 100000;
const mkImage =(src, alt) => ({ id: mediaId++, src, alt: alt || '', width: 1200, height: 1500, aspect_ratio: 0.8, media_type: 'image' });

const CATEGORY_TITLES = {
  kurtis: 'Kurtas', 'short-kurti': 'Short kurti', 'long-kurti': 'Long kurti', 'dupatta-set': 'Dupatta sets',
  dresses: 'Dresses', minis: 'Mini dresses', maxis: 'Maxi dresses',
  tops: 'Tops', 'crop-tops': 'Short tops', shirts: 'Shirts', shrug: 'Shrugs',
  'co-ord-sets': 'Co-ord sets', skirts: 'Skirts', 'long-skirts': 'Long skirts', 'short-skirts': 'Short skirts', palazzos: 'Palazzos'
};
const PRINTS = [
  ['Ikkat', /ikk?at/i], ['Bagru', /bagru/i], ['Dabu', /dabu/i], ['Vanaspati', /vansapti|vanaspati/i], ['Kalamkari', /kalamkari/i],
  ['Kantha', /kantha/i], ['Handblock', /hand\s?block/i]
];

// Pull "Fabric" / "Care" out of the WooCommerce description → per-product metafield (custom.fabric_care)
function fabricCare(desc) {
  const text = desc.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '\n');
  const care = (text.match(/Care:\s*\n*\s*([^\n]+)/i) || [])[1];
  const fabric = /pure cotton/i.test(text) ? 'Pure cotton' : /cotton/i.test(text) ? 'Cotton' : null;
  if (!care && !fabric) return null;
  let html = '';
  if (fabric) html += `<p><strong>Fabric:</strong> ${fabric}</p>`;
  if (care) html += `<p><strong>Care:</strong> ${care.trim()}</p>`;
  return { type: 'rich_text_field', value: html };
}

// WooCommerce data is inconsistent ("s" vs "S", or one option "S, M, L, XL,"): normalise to S, M, L, XL…
function normaliseSizes(p) {
  const sizes = [], stock = {};
  p.sizes.forEach((s) => s.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean).forEach((u) => {
    if (!sizes.includes(u)) { sizes.push(u); stock[u] = p.sizeStock[s] !== false; }
  }));
  return { sizes, stock };
}

const products = raw.map((p, i) => {
  const id = 9000 + i;
  const media = p.images.map((src, n) => mkImage(livePhoto(src, p.handle, n), p.title));
  const norm = normaliseSizes(p);
  const sizes = norm.sizes.length ? norm.sizes : ['Default Title'];
  const single = !norm.sizes.length;
  const variants = sizes.map((s, j) => {
    const vid = 50000 + i * 20 + j;
    return {
      id: vid, product_id: id, title: s, name: `${p.title} - ${s}`, options: [s], option1: s,
      available: !p.outOfStock && norm.stock[s] !== false,
      price: p.price, compare_at_price: p.compare > p.price ? p.compare : null,
      featured_media: null, featured_image: null, inventory_management: null, inventory_policy: 'deny', inventory_quantity: null,
      url: `/products/${p.handle}?variant=${vid}`, sku: ''
    };
  });
  const firstAvail = variants.find((v) => v.available) || variants[0];
  const primary = p.categories[0];
  return {
    id, object_type: 'product', title: p.title, handle: p.handle, url: `/products/${p.handle}`, vendor: 'Reeshaya',
    type: CATEGORY_TITLES[primary] || '', tags: p.categories,
    price: p.price, price_min: p.price, price_max: p.price, price_varies: false,
    compare_at_price: p.compare > p.price ? p.compare : null,
    available: variants.some((v) => v.available),
    media, featured_media: media[0] || null, featured_image: media[0] || null, images: media,
    has_only_default_variant: single, options: ['Size'],
    options_with_values: single ? [] : [{ name: 'Size', position: 1, values: sizes, selected_value: firstAvail.title }],
    variants, selected_or_first_available_variant: firstAvail, first_available_variant: firstAvail, selected_variant: null,
    published_at: '2026-06-01T00:00:00Z', created_at: '2026-06-01T00:00:00Z',
    description: p.description || p.shortDesc, content: p.description || p.shortDesc,
    metafields: { custom: { fabric_care: fabricCare(p.description || '') } },
    categories: p.categories, order: i,
    prints: PRINTS.filter(([, re]) => re.test(p.title + ' ' + (p.description || ''))).map(([name]) => name)
  };
});
const byHandle = Object.fromEntries(products.map((p) => [p.handle, p]));
const byVariant = {};
products.forEach((p) => p.variants.forEach((v) => { byVariant[v.id] = { product: p, variant: v }; }));

// Product with a specific variant selected (?variant=123)
function withVariant(p, variantId) {
  const v = p.variants.find((x) => String(x.id) === String(variantId));
  if (!v) return p;
  return { ...p, selected_variant: v, selected_or_first_available_variant: v,
    options_with_values: p.options_with_values.map((o) => ({ ...o, selected_value: v.title })) };
}

/* ---------- collections ---------- */
const inCats = (cats) => products.filter((p) => p.categories.some((c) => cats.includes(c)));
const pick = (handles) => handles.map((h) => byHandle[h]).filter(Boolean);
const DEFS = [
  { handle: 'all', title: 'Shop all', list: () => products, description: '<p>Every hand block printed piece, in one place.</p>' },
  { handle: 'kurtis', title: 'Kurtas', list: () => inCats(['kurtis', 'short-kurti', 'long-kurti', 'dupatta-set']), description: '<p>Breathable cotton kurtas and kurta sets — short, long and with dupatta.</p>' },
  { handle: 'short-kurti', title: 'Short kurti', list: () => inCats(['short-kurti']) },
  { handle: 'long-kurti', title: 'Long kurti', list: () => inCats(['long-kurti']) },
  { handle: 'dupatta-set', title: 'Dupatta sets', list: () => inCats(['dupatta-set']) },
  { handle: 'dresses', title: 'Dresses', list: () => inCats(['dresses', 'minis', 'maxis']), description: '<p>Easy, airy dresses in hand block printed cotton.</p>' },
  { handle: 'minis', title: 'Mini dresses', list: () => inCats(['minis']) },
  { handle: 'maxis', title: 'Maxi dresses', list: () => inCats(['maxis']) },
  { handle: 'tops', title: 'Tops', list: () => inCats(['tops', 'crop-tops']) },
  { handle: 'short-tops', title: 'Short tops', list: () => inCats(['crop-tops']) },
  { handle: 'shirts', title: 'Shirts', list: () => inCats(['shirts']) },
  { handle: 'shrug', title: 'Shrugs', list: () => inCats(['shrug']) },
  { handle: 'co-ord-sets', title: 'Co-ord sets', list: () => inCats(['co-ord-sets']) },
  { handle: 'skirts', title: 'Skirts', list: () => inCats(['skirts', 'long-skirts', 'short-skirts']) },
  { handle: 'long-skirts', title: 'Long skirts', list: () => inCats(['long-skirts']) },
  { handle: 'short-skirts', title: 'Short skirts', list: () => inCats(['short-skirts']) },
  { handle: 'palazzos', title: 'Palazzos', list: () => inCats(['palazzos']) },
  { handle: 'blouses', title: 'Blouses', template_suffix: 'blouses', list: () => [], description: '<p>Hand block printed blouses.</p>' },
  { handle: 'sale', title: 'Sale', list: () => products.filter((p) => p.compare_at_price), description: '<p>Pieces with a reduced price. Set a compare-at price on any product in Shopify to include it here.</p>' },
  { handle: 'trending-now', title: 'Trending now', list: () => pick(['paisley-muse-a-line-fit-dress', 'indigo-anarkali-set', 'rangrez-embroidered-kurta-set', 'noor-grey-floral-handblock-print-a-line-kurta-set', 'olive-green-cotton-bagru-print-kurti-set', 'neelrekha-print-short-kurti', 'vansapti-a-line-slit-dress', 'sage-blue-base-vansapti-cotton-short-kurti', 'mustard-bloom-tiered-maxi-dress', 'blue-floral-cotton-kurta-set']) },
  { handle: 'soft-girl-summer', title: 'Soft girl summer', list: () => pick(['ivory-bloom-short-kurti', 'boat-neck-kurti', 'reeshaya-midnight-bloom-tulip-top', 'reeshaya-bluebell-bloom-top', 'reeshaya-floral-mini-dress', 'reeshaya-midnight-paisley-mini-dress', 'reeshaya-aline-dabu-print-kurti', 'vansapti-print-short-kurti']) },
  // Fabric by the metre — empty until fabric products are added in Shopify
  { handle: 'fabrics', title: 'Fabrics', list: () => [], description: '<p>Hand block printed fabrics, sold by the metre.</p>' },
  // One collection per print (template collection.print): fabrics + clothes in that print
  ...['Ikkat', 'Kalamkari', 'Bagru', 'Dabu', 'Vanaspati'].map((name) => ({
    handle: name.toLowerCase(), title: name, template_suffix: 'print', list: () => products.filter((p) => p.prints.includes(name))
  })),
  { handle: 'best-sellers', title: 'Best sellers', list: () => pick(['paisley-muse-a-line-fit-dress', 'rangrez-embroidered-kurta-set', 'indigo-anarkali-set', 'noor-grey-floral-handblock-print-a-line-kurta-set', 'a-line-handblock-print-dress', 'cotton-3-piece-set']) }
];
const SORT_OPTIONS = [
  ['manual', 'Featured'], ['best-selling', 'Best selling'], ['title-ascending', 'Alphabetically, A–Z'], ['title-descending', 'Alphabetically, Z–A'],
  ['price-ascending', 'Price, low to high'], ['price-descending', 'Price, high to low'], ['created-descending', 'Date, new to old'], ['created-ascending', 'Date, old to new']
].map(([value, name]) => ({ value, name }));

// Plain collection (no filtering) — used for homepage sections, menus, breadcrumbs
function baseCollection(def, i) {
  const list = def.list();
  return {
    id: 7000 + i, handle: def.handle, title: def.title, url: `/collections/${def.handle}`, template_suffix: def.template_suffix || null,
    description: def.description || '', image: null, featured_image: list[0] ? list[0].featured_media : null,
    products: list, products_count: list.length, all_products_count: list.length,
    sort_by: null, default_sort_by: 'manual', sort_options: SORT_OPTIONS, filters: []
  };
}
const collectionsList = DEFS.map(baseCollection);
// Liquid `collections`: iterable array that also answers collections['handle']
const collections = Object.assign([...collectionsList], Object.fromEntries(collectionsList.map((c) => [c.handle, c])));
products.forEach((p) => {
  p.collections = p.categories.map((c) => collections[c] || collections[{ minis: 'dresses', maxis: 'dresses' }[c]]).filter(Boolean);
});

/* ---------- filtering, sorting (Shopify storefront filtering) ---------- */
function urlWith(pathname, query, mutate) {
  const q = new URLSearchParams(query.toString());
  q.delete('page');
  mutate(q);
  const s = q.toString();
  return pathname + (s ? '?' + s : '');
}

function collectionForRequest(handle, pathname, query) {
  const base = collections[handle];
  if (!base) return null;
  const all = base.products;
  const sizesSel = query.getAll('filter.v.option.size');
  const availSel = query.getAll('filter.v.availability');
  const printSel = query.getAll('filter.p.m.custom.print');
  const gte = query.get('filter.v.price.gte'), lte = query.get('filter.v.price.lte');
  const min = gte !== null && gte !== '' ? Math.round(parseFloat(gte) * 100) : null;
  const max = lte !== null && lte !== '' ? Math.round(parseFloat(lte) * 100) : null;

  const pass = (p, skip) => {
    if (skip !== 'size' && sizesSel.length && !p.variants.some((v) => v.available && sizesSel.includes(v.title))) return false;
    if (skip !== 'avail' && availSel.length && !availSel.includes(p.available ? '1' : '0')) return false;
    if (skip !== 'print' && printSel.length && !p.prints.some((x) => printSel.includes(x))) return false;
    if (skip !== 'price' && min !== null && p.price < min) return false;
    if (skip !== 'price' && max !== null && p.price > max) return false;
    return true;
  };
  const listValue = (label, value, param, selected, count) => ({
    label, value, param_name: param, count, active: selected.includes(value),
    url_to_remove: urlWith(pathname, query, (q) => { const keep = q.getAll(param).filter((x) => x !== value); q.delete(param); keep.forEach((x) => q.append(param, x)); }),
    url_to_add: urlWith(pathname, query, (q) => q.append(param, value))
  });

  const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
  const sizesAll = [...new Set(all.flatMap((p) => p.has_only_default_variant ? [] : p.variants.map((v) => v.title)))]
    .sort((a, b) => (sizeOrder.indexOf(a) + 99) % 99 - (sizeOrder.indexOf(b) + 99) % 99);
  const filters = [];
  const availVals = [['In stock', '1'], ['Out of stock', '0']].map(([l, v]) =>
    listValue(l, v, 'filter.v.availability', availSel, all.filter((p) => pass(p, 'avail') && (p.available ? '1' : '0') === v).length));
  filters.push({ label: 'Availability', type: 'list', param_name: 'filter.v.availability', values: availVals, active_values: availVals.filter((v) => v.active) });
  if (sizesAll.length) {
    const vals = sizesAll.map((s) => listValue(s, s, 'filter.v.option.size', sizesSel, all.filter((p) => pass(p, 'size') && p.variants.some((v) => v.available && v.title === s)).length));
    filters.push({ label: 'Size', type: 'list', param_name: 'filter.v.option.size', values: vals, active_values: vals.filter((v) => v.active) });
  }
  const rangeMax = Math.max(0, ...all.map((p) => p.price));
  filters.push({
    label: 'Price', type: 'price_range', range_max: rangeMax, values: [], active_values: [],
    min_value: { param_name: 'filter.v.price.gte', value: min }, max_value: { param_name: 'filter.v.price.lte', value: max },
    url_to_remove: urlWith(pathname, query, (q) => { q.delete('filter.v.price.gte'); q.delete('filter.v.price.lte'); })
  });
  const printNames = PRINTS.map(([n]) => n).filter((n) => all.some((p) => p.prints.includes(n)));
  if (printNames.length) {
    const vals = printNames.map((n) => listValue(n, n, 'filter.p.m.custom.print', printSel, all.filter((p) => pass(p, 'print') && p.prints.includes(n)).length));
    filters.push({ label: 'Print', type: 'list', param_name: 'filter.p.m.custom.print', values: vals, active_values: vals.filter((v) => v.active) });
  }

  let list = all.filter((p) => pass(p));
  const sortBy = query.get('sort_by') || 'manual';
  const best = collections['best-sellers'].products.map((p) => p.handle);
  const sorters = {
    'best-selling': (a, b) => ((best.indexOf(a.handle) + 999) % 999) - ((best.indexOf(b.handle) + 999) % 999) || a.order - b.order,
    'title-ascending': (a, b) => a.title.localeCompare(b.title), 'title-descending': (a, b) => b.title.localeCompare(a.title),
    'price-ascending': (a, b) => a.price - b.price || a.order - b.order, 'price-descending': (a, b) => b.price - a.price || a.order - b.order,
    'created-descending': (a, b) => b.order - a.order, 'created-ascending': (a, b) => a.order - b.order
  };
  if (sorters[sortBy]) list = [...list].sort(sorters[sortBy]);

  return { ...base, products: list, products_count: list.length, all_products_count: all.length, sort_by: query.get('sort_by') || null, filters };
}

/* ---------- search, recommendations ---------- */
const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ');
function search(q, limit) {
  const terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hay = (p) => (p.title + ' ' + p.categories.join(' ') + ' ' + (CATEGORY_TITLES[p.categories[0]] || '') + ' ' + p.prints.join(' ') + ' ' + plain(p.description)).toLowerCase();
  const scored = products.map((p) => {
    const h = hay(p), t = p.title.toLowerCase();
    if (!terms.every((w) => h.includes(w))) return null;
    return { p, score: terms.reduce((s, w) => s + (t.includes(w) ? 10 : 1), 0) };
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.p.order - b.p.order).map((x) => x.p);
  return limit ? scored.slice(0, limit) : scored;
}
function searchCollections(q) {
  const t = String(q || '').toLowerCase();
  return collectionsList.filter((c) => c.products_count && !['all', 'sale'].includes(c.handle) && c.title.toLowerCase().includes(t)).slice(0, 4);
}
function recommendations(productId, limit) {
  const p = products.find((x) => String(x.id) === String(productId));
  if (!p) return [];
  const same = products.filter((x) => x !== p && x.categories.some((c) => p.categories.includes(c)));
  const rest = products.filter((x) => x !== p && !same.includes(x) && x.available);
  return [...same.sort((a, b) => b.available - a.available), ...rest].slice(0, limit || 8);
}

module.exports = { products, byHandle, byVariant, withVariant, collections, collectionForRequest, search, searchCollections, recommendations, CATEGORY_TITLES };
