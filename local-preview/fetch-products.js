// Builds local-preview/products.json from the live reeshaya.com (WooCommerce) catalogue:
// title, prices, every gallery image, sizes + stock, categories, descriptions, details.
// Usage: node local-preview/fetch-products.js            (all products)
//        node local-preview/fetch-products.js handle-a   (just one, for testing)
const fs = require('fs');
const path = require('path');

const BASE = 'https://reeshaya.com';
const decode = (s) => String(s || '')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;/g, "'").replace(/&#8211;/g, '–').replace(/&#8212;/g, '—')
  .replace(/&#8377;/g, '₹').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// Keep only simple, safe formatting tags from WordPress HTML
function cleanHtml(html) {
  if (!html) return '';
  let s = html
    .replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(\/?)(p|ul|ol|li|strong|em|b|i|br|h2|h3|h4)\b[^>]*>/gi, '<$1$2>')
    .replace(/<(?!\/?(p|ul|ol|li|strong|em|b|i|br|h2|h3|h4)>)[^>]+>/gi, '')
    .replace(/<p>\s*(&nbsp;)?\s*<\/p>/gi, '')
    .replace(/\n\s*\n+/g, '\n').trim();
  s = decode(s);
  return s;
}

function between(html, startRe, endRe) {
  const m = html.match(startRe);
  if (!m) return '';
  const rest = html.slice(m.index + m[0].length);
  const e = rest.search(endRe);
  return e === -1 ? rest : rest.slice(0, e);
}

async function scrape(handle) {
  const res = await fetch(`${BASE}/product/${handle}/`);
  if (!res.ok) throw new Error(`${handle}: HTTP ${res.status}`);
  const html = await res.text();

  const mainClass = (html.match(/class="([^"]*elementor-location-single[^"]*)"/) || [])[1] || '';
  const categories = [...mainClass.matchAll(/product_cat-([a-z0-9-]+)/g)].map((m) => m[1]);
  const outOfStock = /\boutofstock\b/.test(mainClass);

  const title = decode((html.match(/class="product_title[^"]*">([^<]+)</) || [])[1] || '').trim();

  const images = [...new Set([...html.matchAll(/data-large_image="([^"]+)"/g)].map((m) => m[1]))];

  // Sizes from the variation dropdown (WooCommerce attribute select)
  const select = (html.match(/<select[^>]*name="attribute_[^"]*"[^>]*>([\s\S]*?)<\/select>/) || [])[1] || '';
  const sizes = [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => decode(m[1]));

  // Variation JSON: prices + per-size stock
  let variations = [];
  const vj = (html.match(/data-product_variations="([^"]*)"/) || [])[1];
  if (vj && vj !== 'false') { try { variations = JSON.parse(decode(vj)); } catch (e) { variations = []; } }
  const priceFrom = (v) => Math.round((v.display_price || 0) * 100);
  const regularFrom = (v) => Math.round((v.display_regular_price || 0) * 100);

  // Simple products: read the summary price block
  const summary = between(html, /class="product_title/, /<form|class="product_meta|woocommerce-tabs/);
  const amounts = [...summary.matchAll(/<\/span>\s*([\d,]+\.\d{2})/g)].map((m) => Math.round(parseFloat(m[1].replace(/,/g, '')) * 100));

  let price, compare = 0;
  if (variations.length) {
    price = Math.min(...variations.map(priceFrom));
    const reg = Math.max(...variations.map(regularFrom));
    if (reg > price) compare = reg;
  } else if (amounts.length) {
    if (/<del/.test(summary) && amounts.length >= 2) { compare = amounts[0]; price = amounts[1]; } else price = amounts[0];
  }

  const sizeStock = {};
  for (const s of sizes) {
    const v = variations.find((x) => { const a = Object.values(x.attributes || {})[0]; return a === s || a === ''; });
    sizeStock[s] = v ? !!v.is_in_stock && !outOfStock : !outOfStock;
  }

  const shortDesc = cleanHtml(between(html, /woocommerce-product-details__short-description">/, /<\/div>/));
  const description = cleanHtml(between(html, /id="tab-description"[^>]*>/, /<div class="woocommerce-Tabs-panel|<\/div>\s*<\/div>\s*<div class="woocommerce-Tabs-panel/));
  const infoHtml = between(html, /id="tab-additional_information"[^>]*>/, /<\/table>/);
  const details = [...infoHtml.matchAll(/<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)]
    .map((m) => [decode(m[1].replace(/<[^>]+>/g, '').trim()), decode(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())]);

  return { handle, title, price: price || 0, compare, images, sizes, sizeStock, outOfStock, categories, shortDesc, description, details };
}

// Every product handle listed on the shop pages, in shop order
async function listHandles() {
  const handles = [];
  for (let page = 1; page < 50; page++) {
    const res = await fetch(page === 1 ? `${BASE}/shop/` : `${BASE}/shop/page/${page}/`);
    if (!res.ok) break;
    const html = await res.text();
    const found = [...html.matchAll(/<li[^>]+class="[^"]*\bproduct\b[^"]*type-product[\s\S]*?href="https:\/\/reeshaya\.com\/product\/([^/"]+)\/?"/g)].map((m) => m[1]);
    if (!found.length) break;
    found.forEach((h) => { if (!handles.includes(h)) handles.push(h); });
  }
  return handles;
}

(async () => {
  const only = process.argv[2];
  const handles = only ? [only] : await listHandles();
  const out = [];
  for (const h of handles) {
    try {
      const p = await scrape(h);
      out.push(p);
      process.stdout.write('.');
    } catch (e) { console.error('\n' + e.message); }
  }
  console.log('');
  if (only) { console.log(JSON.stringify(out[0], null, 1)); return; }
  fs.writeFileSync(path.join(__dirname, 'catalog.json'), JSON.stringify(out, null, 1));
  console.log(`Saved ${out.length} products to local-preview/catalog.json`);
})();
