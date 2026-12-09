# Reeshaya theme: where each part of the UI lives

This file maps every visible part of the Reeshaya website to the code that builds it, so a developer can find and change things quickly.

- **Platform:** Shopify Online Store 2.0 theme. Liquid templates, one CSS file, one JS file. No build step, no framework, no npm needed for the theme itself.
- **Theme folders:** `assets/ config/ layout/ locales/ sections/ snippets/ templates/` at the repo root. Shopify syncs these from the `main` branch via its GitHub integration.
- **Line numbers** (`file:123`) are accurate as of this version but drift as code changes. The CSS sections have numbered headers like `/* ---------- 9. Hero ---------- */`; search for those instead.

---

## 1. How a page is put together

```
layout/theme.liquid              ← the <html> shell on every page: <head>, fonts, CSS/JS, header group, main, footer group, cart drawer
 ├─ sections/header-group.json   ← which sections sit at the top of every page (announcement → header)
 ├─ templates/<page>.json        ← which sections make up that page, in what order, with what default text
 │    └─ sections/<name>.liquid  ← the HTML for one section + its {% schema %} (settings shown in the Shopify theme editor)
 │         └─ snippets/<name>.liquid   ← reusable pieces (product card, price, icons…)
 ├─ sections/footer-group.json   ← footer on every page
 └─ sections/cart-drawer.liquid  ← slide-out bag (static section, re-rendered by JS after add-to-bag)

assets/base.css   ← ALL styling (design tokens, every component), mobile-first
assets/theme.js   ← ALL interactivity (vanilla JS, no dependencies)
config/settings_schema.json  ← global Theme settings (colours, fonts, logo, cart, wishlist, contact, social)
config/settings_data.json    ← the saved values of those settings
```

**Editing rule of thumb**
- **Text and images:** change them in **Shopify Admin → Online Store → Themes → Customize**, not in code. The values are stored in `templates/*.json` and `sections/*-group.json`.
- **Layout or markup:** edit `sections/*.liquid` or `snippets/*.liquid`.
- **Look and spacing:** edit `assets/base.css`.
- **Behaviour:** edit `assets/theme.js`.
- **Products, prices, menus, collections, policies:** these live in Shopify Admin, not the theme.

---

## 2. Global parts (on every page)

| UI part | Liquid (markup) | CSS (`assets/base.css`) | JS (`assets/theme.js`) | Where the content comes from |
|---|---|---|---|---|
| Page shell, `<head>`, SEO tags, fonts | `layout/theme.liquid`, `snippets/meta-tags.liquid`, `snippets/theme-fonts.liquid` | — | `window.theme` config in `layout/theme.liquid` | Theme settings → Typography |
| Colour/font/size tokens (CSS variables) | `snippets/css-variables.liquid` | `:root` + colour schemes `.scheme-*` (`:36`) | — | Theme settings → Colours / Typography / Layout |
| **Announcement bar** ("10% off your first order · code FIRST10") | `sections/announcement-bar.liquid` | Section 6 (`:228`) | `initAnnouncement()` (`:108`): arrows, swipe on phones, pauses on hover | `sections/header-group.json` → `announcement` |
| **Header**: logo, search/account/wishlist/bag icons | `sections/header.liquid` | Section 6: `.site-header` (`:247`), `.logo` | `initHeader()` (`:92`): sticky shadow, `--header-h` | `header-group.json` → `header`; logo in Theme settings |
| **Brand logo** (Reeshaya logo artwork: dress + R + "eeshaya") in header, mobile menu, footer, password page, gift card | `snippets/brand-mark.liquid` (rendered by `header.liquid`, `footer.liquid`, `main-password.liquid`, `templates/gift_card.liquid`); images `assets/logo-reeshaya.png` (on light backgrounds) and `assets/logo-reeshaya-light.png` (footer) | `.brand` (`:687`), `.brand__img` | — | Theme settings → Logo & favicon: "Use the Reeshaya logo artwork". An uploaded logo image (Theme settings → Logo, or Header → Logo override) replaces it in the header |
| **Navigation bar** + dropdowns | `sections/header.liquid` (`<nav class="nav">`) | `.nav` (`:270`, rust orange = theme accent colour, cream text), `.drop` (`:280`) | CSS hover; no JS | **Admin → Navigation → Main menu** (current items: New in, Kurtas ▾, Dresses, Co-ord sets, Tops ▾ (Short tops, Shirts), Bottoms ▾, Our story, Blouses) |
| Mobile menu drawer | `sections/header.liquid` (`#MenuDrawer`) | `.mnav` (`:301`), drawers section 7 (`:314`) | `Drawer` (`:38`), opened by `[data-open]` (`:61`) | Main menu + Store contact settings |
| **Back button** ("‹ Back" pill under the header, on every page except the homepage) | `layout/theme.liquid` (`.backbar`, `data-back`) | `.back-btn` (end of `base.css`) | `initBack()` in `theme.js`: goes to the previous page on this site, or to the homepage if the visitor came from elsewhere | — |
| Search panel + live suggestions | `sections/header.liquid` (`#SearchDrawer`), `sections/predictive-search.liquid` | `.search-panel` (`:347`), `.predictive` (`:356`) | `initSearch()` (`:681`) | Shopify Predictive Search API |
| Slide-out **bag (cart drawer)** | `sections/cart-drawer.liquid`, `snippets/cart-item.liquid`, `snippets/free-shipping.liquid`, `snippets/cart-discount.liquid` (discount code box + "First order? Use code FIRST10" hint) | Section 23 Cart (`:910`), `.ship-bar` (`:927`) | `Cart` object (`:249`): add/change/render via Section Rendering API | Shopify cart; threshold, discount box on/off, first-order code and hint text in Theme settings → Cart |
| Toast messages ("Saved to wishlist") | `layout/theme.liquid` (`[data-toast]`) | `.toast` (`:339`) | `toast()` (`:26`) | — |
| Image zoom lightbox | `layout/theme.liquid` (`#Lightbox`) | `.lightbox` (`:341`) | `[data-zoom]` handler (`:633`) | — |
| **Footer**: brand, menus, contact, newsletter, policies, payment icons | `sections/footer.liquid`, `snippets/social-links.liquid` | Section 19 (`:678`); block-print border `.band` (`:126`) | — | `sections/footer-group.json`; Footer menu in Admin; contact in Theme settings → Contact (address is just "Vashi, Navi Mumbai"; Hours is empty, so the timing line is hidden here and on the contact page) |
| Oversized footer wordmark (currently **off**) | `sections/footer.liquid` (`.footer__mark`) | `.footer__mark` (`:1111`) | — | Footer setting "Show oversized wordmark" |
| Fade-in on scroll | `class="reveal"` on sections | Section 28 Reveal (`:1207`) | `initReveal()` (`:799`) | Theme settings → Layout → animations |

---

## 3. Homepage, top to bottom

Order and default text: **`templates/index.json`**. Each row below is one entry in that file.

| # | What you see | `index.json` key | Section file | CSS | JS |
|---|---|---|---|---|---|
| 1 | **Hero carousel**, 3 slides, auto-rotates every 2s (waits ~4s after mouse movement or a tap, then carries on) | `hero` | `sections/hero.liquid` | Section 9 Hero (`:379`), collage (`:420`), Sale + Story slides (section 27c, `:1052`) | `initHero()` (`:152`) |
| 1a | ↳ Slide 1: "Slow prints for sunlit days" (arch photo, print close-up, badge, highlights) | block `slide-1` | `hero.liquid:89` (`slide` block) | `:374`–`:466` | — |
| 1b | ↳ Slide 2: **Sale** ("Flat 10% off" on the first order, code FIRST10, photo, fabric swatches) | block `sale` | `hero.liquid:35` | `/* Sale slide */` (`:1126`) | — |
| 1c | ↳ Slide 3: **Our Story** collage | block `story` | `hero.liquid:65` | `/* Our Story slide */` (`:1169`) | — |
| 1d | ↳ Slide dots | — | `hero.liquid:183` (`.hero__nav`) | `.hero__dot` (`:477`) | dot clicks in `initHero()` |
| 1e | Muted pink-orange scrolling **ribbon** ("Hand block printed • Pure breathable cotton • …"), large size, right under the hero | `ribbon` | `sections/ticker.liquid` (colour scheme "blush", size "Large") | `.ticker` (`:1059`), `.ticker--large`, `.scheme-blush` (`:41`) | CSS animation only |
| 2 | "A collection for every chapter": arch category tiles (every tile uses a bundled photo: `category-kurtas.jpg`, `category-dresses.jpg`, `category-co-ords.jpg`, `category-tops.jpg`, `category-minis.jpg`; clear a tile's "Bundled photo file" to fall back to the collection image or its first product photo) | `categories` | `sections/collection-list.liquid` (block setting "Bundled photo file") | Section 11 (`:494`) | — |
| 3 | "Shop by print": round fabric covers (Ikkat, Kalamkari, Bagru, Dabu, Vanaspati), each opening that print's page (section 4a), plus the plain "— Love a fabric?…" line (section setting "Customise line") | `prints` | `sections/print-swatches.liquid` (section `id="prints"`; each block links to collection `ikkat`, `kalamkari`, `bagru`, `dabu`, `vanaspati`) | `.prints` (`:1071`), `.prints__custom` (dash + italic line) | — |
| 4 | "Every print, pressed by hand": craft story with 4 steps | `craft` | `sections/image-with-text.liquid` | Section 13 (`:585`) | — |
| 5 | "Clothes that feel like home" on **olive** | `statement` | `sections/rich-text.liquid` (`color_scheme: olive`) | Section 16 (`:653`), `.scheme-olive` | — |
| 6 | Promise strip (block printed · cotton · 24–48h · exchange) | `promises` | `sections/usp-bar.liquid` | Section 10 (`:481`) | — |
| 7 | "Join the Reeshaya circle": newsletter | `newsletter` | `sections/newsletter.liquid` | Section 18 (`:672`) | — (native Shopify `customer` form) |

**Selling fabrics and print pages:** see section 4a. In short: create one collection per print (handles `ikkat`, `kalamkari`, `bagru`, `dabu`, `vanaspati`) with theme template **collection.print**. Until a print collection exists, its circle falls back to a store search.

**Not on the homepage right now (but still in the theme):** "Best sellers"/"Most loved" and "Shop fabrics" (`featured-collection.liquid`), "Trending now" (`featured-collection.liquid`, carousel layout), "Soft girl summer" (`featured-collection.liquid` with the **Editorial** layout) and the "Worn slow, worn often" photo gallery (`gallery.liquid`). Add either back from **Theme editor → Add section**.

**Hero images:** when no image is chosen in the editor, the hero uses photos bundled in `assets/` (see section 10). That fallback is in `snippets/hero-img.liquid`, controlled by the Hero setting "Use Reeshaya sample photos".

**Hero timing:** the speed is the Hero setting `speed` (stored in `index.json`, currently `2` seconds). Autoplay, pausing and reduced-motion logic are in `initHero()`.

---

## 4. Collection pages (`/collections/...`)

Template: `templates/collection.json`. Main section: **`sections/main-collection.liquid`**.

| UI part | Where in Liquid | CSS | JS |
|---|---|---|---|
| Banner (title, breadcrumb, description, optional image) | top of `main-collection.liquid` | `.coll-banner` (`:722`), `.page-head` (`:717`), `.crumbs` (`:714`) | — |
| Sub-category chips (e.g. Kurtas → Short / Long) | `main-collection.liquid` (uses the Main menu) | `.coll-chips` (`:727`) | — |
| Toolbar: count, Filter button (mobile), Sort | `main-collection.liquid` `.toolbar` | `.toolbar` (`:731`) | sort change → `initFacets()` (`:709`) |
| **Filters sidebar** (Availability, Size, Price, Print): right-hand column on desktop, slide-in drawer from the right on mobile | `main-collection.liquid` `#FacetDrawer` | `.facet*` (`:757`); sidebar sits on the **right** via `.coll-layout--filters` (`:741`) | `initFacets()` (`:709`): auto-apply on change |
| Active filter chips + "Clear all" | `main-collection.liquid` `.active-filters` | `.active-filters` (`:781`) | — |
| Product grid | `main-collection.liquid` → `snippets/product-card.liquid` | `.grid` (`:512`), `.card` (`:530`) | quick add (`:364`), wishlist (`:783`) |
| Pagination | `snippets/pagination.liquid` | `.pagination` (`:789`) | — |
| Empty state: a collection with no products (e.g. **Blouses**) shows "Coming soon" and hides the toolbar and filters; with filters applied it shows "No pieces match" | `main-collection.liquid` | `.empty` (`:785`), `.empty__soon` | — |

Filters themselves (which ones appear) are configured in the **Shopify Search & Discovery app**, not in code.

### 4a. Print pages (`/collections/dabu` etc.)

Template: **`templates/collection.print.json`**. Main section: **`sections/main-print.liquid`**. In Shopify Admin → Collections, pick **collection.print** as the theme template for each print collection. Easiest: a smart collection per print (e.g. "Product tag is equal to dabu"), so fabrics and clothes in that print land there on their own.

| UI part | Where in Liquid | CSS | JS |
|---|---|---|---|
| Intro: round cover photo, breadcrumb, caption, description, **fabric price** (e.g. ₹299 / metre), "Shop Dabu" button | top of `main-print.liquid`; the matching **Print** block (its "Match" word is found in the collection handle or title) supplies caption, intro text, price, cover and sample photos | `.print-hero*` | — |
| "Shop Dabu": **one grid** with fabric first, then kurtas, tops, dresses…, and tabs All · Fabric · Kurtas · Tops · Dresses · Blouses · Co-ord sets · Bottoms (only tabs that have products) | `main-print.liquid` `#shop` → `snippets/product-card.liquid`. Fabric = product **type or tag contains "Fabric"**; the rest are sorted by type + title | `.grid`, `.card`, `.print-wear*`, `.chip` | inline script at the end of `main-print.liquid` (tab filter) |
| ↳ Sample fabric cards (cropped photos, block price, "Coming soon" badge) until real fabric products exist | same, `.card--demo`; photos `fabric-<print>-1..3.jpg`; turn off with "Show sample fabric cards" | `.card--demo` | — |
| Note when the print has no clothes yet | `main-print.liquid` `.print-wear__note` (text setting uses `[print]`) | `.print-wear__note` | — |

### 4b. Blouses page (`/collections/blouses`)

Template: **`templates/collection.blouses.json`**. In Shopify Admin → Collections → Blouses, pick **collection.blouses** as the theme template.

| UI part | Where in Liquid | CSS | JS |
|---|---|---|---|
| Empty state "Readymade blouses, coming soon" + "Get yours customised" button (jumps to `#custom-blouses`) | `main-collection.liquid`, section settings under "When the collection is empty" (heading, text, button label, button link; other collections keep "Coming soon" / "Shop all") | `.empty`, `.empty__soon` | — |
| "Your blouse, made to measure": arch-topped cards (Choose our fabric · Or bring your own cloth · Aari work · Readymade blouses with a "Coming soon" badge), "Customise on WhatsApp" (pre-filled message, number from Theme settings → Contact), "Browse our prints" (`/#prints`) and a small note | `sections/service-cards.liquid` (reusable: blocks "Card" = icon, title, text, badge) | `.svc` (`:1253`), `.svc__card`, `.svc__badge`, `.svc__actions` | — |
| Promise strip (Hand block printed · Made to measure · Aari work · Pure cotton) | `usp-bar` in the same template | `.usp` | — |

---

## 5. Product page (`/products/...`)

Template: `templates/product.json` sets the block order. Main section: **`sections/main-product.liquid`**. Each block is a `{% when %}` branch.

| UI part | `main-product.liquid` | CSS | JS |
|---|---|---|---|
| Image gallery (swipe on mobile, grid on desktop, zoom) | top of file, `.gallery` | `.gallery` (`:805`) | `initGallery()` (`:598`), zoom (`:633`) |
| Breadcrumbs | `:61` `breadcrumbs` | `.crumbs` | — |
| Title / price / tax line | `:72` `title`, `:75` `price` → `snippets/price.liquid` | `.product__title`, `.price` (`:578`) | price updates on variant change |
| Stock status ("In stock", "Only 3 left") | `:90` `stock` | `.stock` (`:856`) | `initProduct()` (`:475`) |
| **Size / colour selector** | `:100` `variant_picker` | `.opt` (`:838`), `.pill` (`:844`) | `initProduct()`: finds the variant, updates URL, price, button, image |
| Size guide link + drawer | `:161` `size_guide` + drawer near end of file | `.size-table` (`:897`) | `Drawer` |
| Quantity, **Add to bag**, **Buy it now**, wishlist | `:168` `buy_buttons` | `.qty` (`:217`), `.buy` (`:861`) | submit handler (`:347`) → `Cart.add()` |
| Delivery notes box | `:203` `notes` | `.notes` (`:877`) | — |
| Description / Fabric & care / Shipping tabs | `:212` `collapsible`. "Fabric & care" reads each product's metafield `custom.fabric_care`, with the block's text as fallback | `.acc` (`:882`) | native `<details>` |
| Share | `:248` `share` | `.share` | `[data-share]` in `initProduct()` |
| Sticky "Add to bag" bar (mobile) | bottom of file, `.sticky-atc` | `.sticky-atc` (`:902`) | `initProduct()` |
| Variant data for JS | `<script data-product-json>` at end of file | — | read by `initProduct()` |
| "You may also love" | `sections/product-recommendations.liquid` | Section 12 | `initRecommendations()` (`:653`) |
| Promise strip below | `sections/usp-bar.liquid` | Section 10 | — |

---

## 6. Cart

| UI part | Files | CSS | JS |
|---|---|---|---|
| Slide-out bag | `sections/cart-drawer.liquid` | Section 23 (`:910`) | `Cart` (`:249`) |
| Cart page (`/cart`) | `templates/cart.json` → `sections/main-cart.liquid`, `snippets/cart-discount.liquid` | `.cart-summary` (`:945`), `.totals` (`:935`) | qty buttons (`:378`), qty input (`:385`), order note, `Discount` object (`:402`): applies / removes codes on the Shopify cart via `/cart/update.js` `{ discount }`, reads back `discount_codes[].applicable`, rejects codes Shopify can't use, falls back to the `/discount/<code>` link |
| One cart line (image, size, qty, remove) | `snippets/cart-item.liquid` | `.citem` (`:911`) | `Cart.change()` |
| Discount code box (cart page + bag drawer) | `snippets/cart-discount.liquid` | `.cart-discount`, `.discount-tag`, `.discount-hint` (`:963`) | `Discount` (`:402`) |
| Free-shipping progress bar | `snippets/free-shipping.liquid` | `.ship-bar` (`:927`) | re-rendered with the cart |
| "Pair it with" upsell under the cart page | `sections/featured-collection.liquid` (in `cart.json`) | Section 12 | `initCarousels()` |
| Checkout, payment | **Shopify hosted checkout**, not part of the theme | — | — |

---

## 7. Other pages

| Page (URL) | Template | Section(s) | CSS |
|---|---|---|---|
| About / Our story (`/pages/about-us`) | `templates/page.about.json` | `hero` (intro photo = bundled `about-hero.jpg` via the slide setting "Bundled photo file"), `image-with-text` ("A craft from Rajasthan": picture style "Collage" = six photos set as window panes inside the arch, `.iwt__collage` `:609`), `usp-bar`, `rich-text`, `newsletter` | as on the homepage |
| Contact (`/pages/contact`) | `templates/page.contact.json` | `main-page`, `contact-form` | Section 24 `.info-card` (`:974`), `.field` (`:192`) |
| FAQ (`/pages/faq`) | `templates/page.faq.json` | `faq` (Q&As are blocks in the JSON) | `.faq` (`:980`), `.acc` |
| Track order (`/pages/track-order`) | `templates/page.track-order.json` | `track-order` | `.track` (`:986`), `.timeline` (`:992`) |
| Wishlist (`/pages/wishlist`) | `templates/page.wishlist.json` | `main-wishlist` (+ `wishlist-card` rendered per item) | Section 12 cards |
| Generic page | `templates/page.json` | `main-page` | `.page-head`, `.rte` |
| All collections (`/collections`) | `templates/list-collections.json` | `main-list-collections` | Section 11 arches |
| Search results (`/search`) | `templates/search.json` | `main-search` | Section 12 |
| Blog / article | `templates/blog.json`, `templates/article.json` | `main-blog`, `main-article` | Section 26 (`:1041`) |
| 404 | `templates/404.json` | `main-404` | `.empty` |
| Password (pre-launch) | `templates/password.json` + `layout/password.liquid` | `main-password` | Section 27 |
| Gift card | `templates/gift_card.liquid` (standalone) | — | Section 27 |

**Wishlist logic:** stored in the shopper's browser (`localStorage`). The code is the `Wishlist` object in `theme.js` (`:618`). The heart button is `snippets/wishlist-button.liquid`.

---

## 8. Customer account pages

All live under `templates/customers/*.json`, each pointing to one section.

| Page | Section | Notes |
|---|---|---|
| Log in + forgot password | `sections/main-login.liquid` | |
| Register | `sections/main-register.liquid` | |
| My account (order history, payment and fulfilment status) | `sections/main-account.liquid` | status pills `.status` |
| Order details (items, tracking links, totals, addresses) | `sections/main-order.liquid` | tracking from Shopify fulfilments |
| Addresses | `sections/main-addresses.liquid` + `snippets/address-fields.liquid` | uses Shopify's `shopify_common.js` for country/state |
| Activate account / reset password | `sections/main-activate-account.liquid`, `sections/main-reset-password.liquid` | |

CSS: Section 25 Account (`:1003`). If the store switches to Shopify's *new customer accounts*, Shopify hosts these pages itself and these templates go unused.

---

## 9. Shared snippets (`reeshaya-theme/snippets/`)

| Snippet | What it renders | Used by |
|---|---|---|
| `product-card.liquid` | Product tile: images, hover image, badges (Sale / New / Sold out), wishlist heart, quick-add sizes, price. With no product and a `ph_label`, draws a dashed "Coming soon" box | every product grid and carousel |
| `price.liquid` | Price, compare-at price, "% off" | cards, product page |
| `cart-item.liquid` | One line in the bag | cart drawer, cart page |
| `free-shipping.liquid` | "₹X away from free shipping" bar | cart drawer, cart page |
| `section-head.liquid` | Eyebrow + heading + divider + "View all" | most homepage sections |
| `hero-img.liquid` | Hero image with fallback to the bundled photo | `hero.liquid` |
| `brand-mark.liquid` | Brand logo artwork image (alt text = shop name); size follows the font-size where it is used. `variant: 'light'` uses the cream version for dark backgrounds | header, mobile menu, footer, password page, gift card |
| `icon.liquid` | All line icons (search, bag, heart, truck, WhatsApp…) | everywhere |
| `motif.liquid` | Block-print rosette, divider, buti ornaments | headings, hero, ribbon |
| `wishlist-button.liquid` | Heart button | cards, product page |
| `social-links.liquid` | Instagram / Facebook / WhatsApp circles | footer, mobile menu |
| `pagination.liquid` | Page numbers | collection, search, blog, account |
| `address-fields.liquid` | Address form fields | account → addresses |
| `meta-tags.liquid`, `theme-fonts.liquid`, `css-variables.liquid` | `<head>` content | `layout/theme.liquid` |

---

## 10. Design system quick reference

| Thing | Where to change it |
|---|---|
| Brand colours (ivory, beige, brown, terracotta, olive, sale red) | Theme settings → Colours (`config/settings_schema.json`, output as variables by `snippets/css-variables.liquid`) |
| Section colour schemes (ivory / sand / brown / terracotta / olive) | `.scheme-*` in `base.css:36`; each section has a "Colour scheme" setting |
| Fonts (Cormorant Garamond + Jost, loaded from Google Fonts) | Theme settings → Typography; loader in `snippets/theme-fonts.liquid` |
| Buttons | `.btn` (`base.css:154`), corner style in Theme settings → Layout |
| Section spacing | per-section "Top/Bottom spacing" settings; global scale in `.section` (`base.css:113`) |
| Block-print pattern background / border | `.pattern-bg` (`:123`), `.band` (`:126`) (inline SVG data URIs) |
| Arch / pointed-arch image shapes | `.shape-arch`, `.shape-mehrab` (`:139`) |
| Product card image ratio | Theme settings → Product cards |
| Breakpoints | mobile-first; `750px` tablet, `990px` desktop, `1200px` wide |

### Images bundled in `reeshaya-theme/assets/`

| File | Used in |
|---|---|
| `hero-reeshaya.jpg`, `hero-detail.jpg` | Hero slide 1 (main photo, print close-up) |
| `sale-models.jpg`, `sale-swatch-1/2/3.jpg` | Hero slide 2 (Sale) |
| `story-1.jpg` … `story-6.jpg` | Hero slide 3 (Our Story collage) and the arch collage in the Our story page craft section |
| `craft-kurta.jpg`, `craft-block.jpg` | Homepage craft section ("Every print, pressed by hand"): model in the white block printed kurta in the pointed arch, against a warm plaster wall with jali sunlight; printing block in the square |
| `logo-reeshaya.png`, `logo-reeshaya-light.png` | Brand logo (original colours for light backgrounds; cream + blush for the footer) via `snippets/brand-mark.liquid` |
| `print-ikkat.jpg`, `print-kalamkari.jpg`, `print-bagru.jpg`, `print-dabu.jpg`, `print-vanaspati.jpg` | "Shop by print" round covers (each print block's "Bundled cover file"; choosing a Cover image in the editor replaces it) and the print page intro photo |
| `fabric-<print>-1.jpg` … `-3.jpg` (15 files) | Sample fabric cards on print pages (close-ups cropped from the same photos) |
| `category-kurtas.jpg` | Homepage "Kurtas" arch tile (model in the indigo Dabu kurta set, cut out and placed in the same mirror room as the other tiles) |
| `category-dresses.jpg`, `category-co-ords.jpg`, `category-tops.jpg`, `category-minis.jpg` | Homepage Dresses / Co-ord sets / Tops & shirts / Mini dresses tiles (bundled so the tiles never go blank when a collection has no products or photos) |
| `about-hero.jpg` | Our story page intro photo in the pointed arch (model in the cream floral dress, cropped so she is centred) |
| `favicon-r.png` | Browser-tab icon and Apple touch icon, used when no Favicon is chosen in Theme settings |

Replace them in the theme editor by choosing images on the slide. No code change is needed.

---

## 11. Files outside the theme (project root)

| Path | Purpose |
|---|---|
| `reeshaya-theme.zip` | Upload-ready theme (Admin → Online Store → Themes → Upload zip) |
| `shopify-redirects.csv` | Old WordPress URLs → new Shopify URLs (Admin → Navigation → URL Redirects → Import) |
| `README.md` | Store setup checklist (payments, shipping, collections, pages, migration) |
| `CODE-MAP.md` | This file |
| `local-preview/` | **Dynamic local preview**, not part of the theme and never uploaded. It renders the real theme files on every request with Reeshaya's actual catalogue, so the whole store is clickable without a Shopify store. Run `npm run dev` in the project root, then open http://localhost:4173. See the table below. |
| `package.json` | `npm run dev` starts the local preview; `npm run refresh-products` re-downloads the catalogue from reeshaya.com |

### `local-preview/` files

| File | What it does |
|---|---|
| `server.js` | HTTP server + URL routing that mirrors Shopify: `/products/<handle>`, `/collections/<handle>` (with `?filter.*`, `?sort_by`, `?page`), `/search`, `/pages/<handle>`, `/cart`. Also emulates Shopify's AJAX APIs the theme uses: `/cart/add`, `/cart/change`, `/cart/update`, `/cart.js`, `/discount/<code>` (FIRST5 = 5%), `/search/suggest`, `/recommendations/products`, and the Section Rendering API (`?section_id=` / `sections`). The cart lives in memory and resets when the server restarts. |
| `engine.js` | Liquid engine (liquidjs) with Shopify's filters and tags (`image_url`, `money`, `form`, `paginate`, `section(s)`, `metafield_tag`…). Re-reads theme files on every request, so edits show on refresh. |
| `catalog.js` | Turns `catalog.json` into Shopify-shaped `product` / `collection` objects: variants per size, stock, categories → collections, filters (size, availability, price, print), sorting, search and recommendations. Normalises inconsistent WooCommerce sizes ("s" → "S"). |
| `catalog.json` | The 42 real products scraped from the old WordPress reeshaya.com: titles, prices, photo links, sizes and stock, categories, descriptions. reeshaya.com is now on Shopify, so dead photo links are swapped at load time (see `refresh-images.js`). |
| `fetch-products.js` | Built `catalog.json` from the old WooCommerce reeshaya.com (`npm run refresh-products`). It no longer works now that the domain serves the Shopify store. |
| `refresh-images.js` / `live-images.json` | Saves the live Shopify store's photo links (`node local-preview/refresh-images.js`); `catalog.js` uses them to replace dead WordPress photo links (matched by file name, then by product handle). Products no longer in the store keep broken photos in the preview. |

Only checkout and payments are not emulated: "Checkout" shows a summary page, because on the live store that step is Shopify's hosted checkout.

---

## 12. Common changes and where to make them

| I want to… | Do this |
|---|---|
| Change hero text, photos or slide speed | Theme editor → Hero (or `templates/index.json` → `hero`) |
| Change the sale offer ("Flat 10% off", button link) | Theme editor → Hero → "Sale / offer slide" block |
| Change the logo | Upload a logo image in Theme settings → Logo, or replace `assets/logo-reeshaya.png` / `logo-reeshaya-light.png` (keep transparent backgrounds) |
| Edit the scrolling ribbon or announcement text | Ribbon: Theme editor → Home page → "Scrolling text band" (`templates/index.json` → `ribbon`). Announcement: Theme editor → Header group (`sections/header-group.json`) |
| Add or rename menu items | Shopify Admin → Navigation (not code) |
| Reorder or remove homepage sections | Theme editor (drag), or the `order` array in `templates/index.json` |
| Change colours site-wide | Theme settings → Colours |
| Change the product page layout or tabs | Theme editor → Product template, or `templates/product.json` blocks |
| Change how product cards look | `snippets/product-card.liquid` + `.card` in `base.css` |
| Change add-to-bag / cart behaviour | `Cart` object in `assets/theme.js` |
| Change filters shown on collections | Shopify Search & Discovery app |
| Add a new section type | New file in `sections/` with a `{% schema %}` + `presets`; it then appears in "Add section" |

**Before uploading changes:** run Shopify Theme Check (`shopify theme check` with the Shopify CLI) to catch Liquid or schema errors.
