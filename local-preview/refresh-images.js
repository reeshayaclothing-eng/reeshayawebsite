// reeshaya.com moved from WordPress to Shopify, so the old /wp-content/uploads/ photo links in
// catalog.json now 404. This saves the live store's photo links (Shopify CDN) to live-images.json;
// catalog.js swaps each old link for the same photo on the CDN (matched by file name, then by product).
// Usage: node local-preview/refresh-images.js
const fs = require('fs');
const path = require('path');

(async () => {
  const products = [];
  for (let page = 1; page < 20; page++) {
    const res = await fetch(`https://reeshaya.com/products.json?limit=250&page=${page}`);
    if (!res.ok) throw new Error(`products.json page ${page}: HTTP ${res.status}`);
    const batch = (await res.json()).products || [];
    products.push(...batch);
    if (batch.length < 250) break;
  }
  const out = {};
  products.forEach((p) => { out[p.handle] = p.images.map((i) => i.src); });
  fs.writeFileSync(path.join(__dirname, 'live-images.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`saved photo links for ${products.length} products`);
})().catch((e) => { console.error(e.message); process.exit(1); });
