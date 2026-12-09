# Reeshaya — Shopify theme

A custom Shopify Online Store 2.0 theme for **Reeshaya** (hand block printed women's clothing). It replaces the WordPress/WooCommerce site at reeshaya.com.

Design direction: contemporary Indian indie. Warm ivory, muted beige, earthy brown, soft terracotta and olive. Editorial serif typography (Cormorant Garamond + Jost), arch and *mehrab* image frames, and subtle hand-block-print motifs. It is fully responsive, with a mobile-first build.

| Deliverable | Path |
|---|---|
| Theme source | repo root (`assets/`, `config/`, `layout/`, `locales/`, `sections/`, `snippets/`, `templates/`) — synced to Shopify from `main` |
| Upload-ready zip | `reeshaya-theme.zip` |
| WordPress → Shopify URL redirects (65) | `shopify-redirects.csv` |

---

## 1. What's in the theme

**Everything is Shopify-native.** Products, prices, variants, inventory, collections, cart, checkout, payments, orders and customer accounts all come from Shopify. No product data is hardcoded. All homepage and page content can be edited in **Online Store → Themes → Customize**.

### Feature parity with the WordPress site

| WordPress feature | Shopify theme |
|---|---|
| Announcement bar ("5% off on first order") | Rotating announcement bar (up to 6 messages) |
| Category menu with sub-menus | Desktop dropdowns plus a mobile slide-out menu with accordions. Both are driven by **Navigation → Main menu**. |
| Hero slider | Hero section with an editorial arch layout or full-width images, 1–4 slides |
| "Trending Now", "Soft Girl Summer", "Best Seller" carousels | Featured collection sections, as a swipe carousel or a grid |
| "Our collections" tiles | Collection arches, with an optional curved "Signature" badge |
| Handblock Printing story and banners | Image-with-text "craft" section plus image banners |
| Image gallery | Lookbook / Instagram gallery |
| Shop page: sorting, pagination, 12 per page | Collection page with **filters** (size, price, availability, any metafield), sorting, pagination, sub-category chips and a mobile filter drawer |
| Product gallery and lightbox | Swipe gallery on mobile, grid on desktop, click to zoom |
| Size dropdown and size chart popup | Size buttons with sold-out states, plus a size guide drawer. Uses the built-in chart (S/34 – XL/40) or any page you choose. |
| Add to cart / Buy now | AJAX add to bag with a cart drawer, plus Shopify **dynamic checkout** ("Buy it now") |
| Description / Additional info tabs | Collapsible tabs: description, fabric & care, shipping & exchanges |
| Related products | Shopify product recommendations |
| Wishlist | Wishlist with heart buttons on cards and product pages, a header count, and a wishlist page. It is stored in the shopper's browser. |
| My Account (login) | Login, register, password reset, account activation, order history, order details, addresses |
| Contact form (name, phone, email, message) | Contact page with the same fields plus an order number field, and info cards (WhatsApp, phone, email, studio address, hours) |
| Newsletter (footer) | Footer and section sign-ups. Subscribers are saved as Shopify customers tagged `newsletter`. |
| Policies | Footer links to Shopify's native policy pages |

### Signature design sections
- **Editorial hero collage:** an arch photo, a circular close-up of the print, a block-print backdrop, a rotating "hand block printed" badge, a highlights row (100% cotton · 24–48h dispatch · free shipping over ₹2,999) and a vertical हाथ से छपा caption. Reeshaya's own photos ship with the theme (`assets/hero-reeshaya.jpg`, `assets/hero-detail.jpg`), so the homepage looks finished right after upload. You can swap them anytime in the editor.
- **Scrolling text band:** a slow terracotta ticker that pauses on hover and stays still for visitors who prefer reduced motion.
- **Shop by print:** circular swatches for Bagru, Dabu, Vanaspati, Kalamkari and Kantha. Each links to a collection, or to a search for the print name.
- **Editorial collection layout:** a tall arch image with an overlapping copy card next to four products. It's used for "Soft girl summer".
- **Oversized footer wordmark**, olive "New" badges, and arch hover rings on category tiles.

### New features that improve conversion

- **Cart drawer** with a free-shipping progress bar (threshold ₹2,999, configurable), quantity steppers and secure checkout.
- **Quick add**: on desktop, size buttons appear when hovering over a product card.
- **Sticky add-to-bag bar** on mobile product pages.
- **Stock messaging** ("Only 3 left") and **sale badges** that show the discount percentage.
- **Predictive search** in a slide-down panel, with popular-search chips.
- **Order tracking page**, **FAQ page** (with FAQ rich results for Google) and **About page** templates.
- **Discount code field** on the cart page. Codes can also be entered at checkout.
- **WhatsApp** links in the menu, footer, contact page, product share and order tracking.
- SEO: Shopify structured data on product and article pages, Open Graph tags, and a 404 page explaining that the store moved.
- Accessibility: keyboard focus trapping in drawers, a skip link, ARIA labels, and reduced-motion support.

---

## 2. Install the theme

**Option A: upload the zip (easiest)**
1. In Shopify Admin, go to **Online Store → Themes → Add theme → Upload zip file**.
2. Choose `reeshaya-theme.zip`.
3. Click **Customize** to preview. Click **Publish** when you are ready.

**Option B: Shopify CLI (for developers)**
```powershell
npm install -g @shopify/cli
```
```powershell
shopify theme dev --store your-store.myshopify.com
```
```powershell
shopify theme push --unpublished
```

### Check it on localhost

**Dynamic local preview (no Shopify account needed).** This runs the real theme with Reeshaya's actual 42 products: their own photos, prices, sizes, stock, categories and descriptions. Every product card opens that product's page, and every collection, filter, sort option, search, the wishlist and the bag work. Only the payment step stays on Shopify.
Run this from the `Reeshaya website` folder:
```powershell
npm run dev
```
Then open http://localhost:4173. Theme edits show on refresh. To re-download the latest products from reeshaya.com, run `npm run refresh-products`.

**Catalogue clean-up before importing into Shopify.** The preview found these problems in the current WooCommerce data:
- **Lowercase sizes:** 17 products use "s, m, l, xl" instead of "S, M, L, XL". Standardise them, or the size filter shows duplicates.
- **Sizes merged into one option:** **Kantha Fabric** and **Orange Short Kurti** have a single size option, "S, M, L, XL,". Shoppers can't pick a size, so split it into separate sizes.
- **Duplicate names:** 4 products are all called "Cotton 3 piece set", plus 2 "Cotton kurta set" and 2 "Cotton Short kurti". One product is titled just "Reeshaya". Give each a distinct name so shoppers can tell them apart.
- **No sale prices:** none are set at the moment, so the **Sale** collection is empty. Set a compare-at price on products in Shopify for them to show there.
- **Fabric & care:** each product's text now comes from the product metafield `custom.fabric_care`. Create it in **Settings → Custom data → Products** and fill it per product. If it's left empty, the theme shows the default text.

**Real Shopify preview (live cart, checkout, filters, search).** This needs a Shopify store. A free **development store** from partners.shopify.com works.
```powershell
npm install -g @shopify/cli
```
```powershell
shopify theme dev --store your-store.myshopify.com
```
Log in when the browser asks, then open http://127.0.0.1:9292. Edits hot-reload.

---

## 3. Store setup checklist

Work through this list once. After that, the owner manages everything from Shopify Admin.

### 3.1 Basics
- **Settings → Store details:** set currency to **INR (₹)**, timezone to IST, and add the business address.
- **Settings → Taxes and duties:** turn on "All prices include tax" if your prices include GST. The theme then shows "Inclusive of all taxes".

### 3.2 Payments (real payments, no simulation)
Shopify Payments is not available in India, so add an Indian payment provider. Go to **Settings → Payments → Add payment method**. Common choices are **Razorpay**, **PayU**, **Cashfree** and **PhonePe PG**. They give UPI, cards, net banking and wallets.
- Optional: **Cash on Delivery** via *Manual payment methods → Cash on Delivery (COD)*. The current website never mentions COD, so confirm with the business before turning it on.
- The "Buy it now" button and the payment icons in the footer appear automatically once a provider is active.

### 3.3 Shipping
- **Settings → Shipping and delivery → General shipping rates (India):**
  - A **Standard** rate for orders under ₹2,999. The current site doesn't state an amount, so the owner should choose it.
  - A **Free shipping** rate with the condition "Minimum order price ₹2,999".
- The progress bar in the bag reads its threshold from **Theme settings → Cart**. Keep the two values in sync.
- For courier tracking, connect a shipping app such as **Shiprocket**, **Delhivery** or **iThink Logistics**. Fulfilments then send tracking numbers to customers automatically and appear on their order page.

### 3.4 Discounts
- The announcement bar and FAQ mention code **FIRST5**. Create it under **Discounts → Create discount → Amount off order**: 5%, with the *Limit to one use per customer* condition. You can also rename it and edit the announcement text in the theme editor.

### 3.5 Products: migrating from WooCommerce
- **Recommended:** use Shopify's free **Store Importer** app (Admin → Apps). Choose WooCommerce, then upload the WooCommerce product export CSV. The app imports products, images, prices, variants and customers.
- Alternatively, use the Shopify product CSV template (**Products → Import**).
- Per product, check that it has:
  - an option named **Size** with values S, M, L, XL. The theme then shows size buttons, quick-add and the size guide link.
  - **Compare-at price** where it's on sale. Sale badges and "% off" appear automatically.
  - **Track quantity** turned on. Stock messages and sold-out states then work.
  - Tags or product type, used for filters and organisation.
- **Keep the same URL handles** as WordPress (for example `paisley-muse-a-line-fit-dress`) so the redirects file maps correctly.
- Optional: create product metafields for *Fabric* and *Care*, and connect them to the "Fabric & care" tab in the theme editor with dynamic sources.

### 3.6 Collections
Create these collections. The handles matter because the homepage sections point to them. Any section can also be re-pointed in the editor.

| Handle | Used for |
|---|---|
| `kurtis`, `short-kurti`, `long-kurti`, `dupatta-set` | Kurtas and sub-categories |
| `dresses`, `minis` | Dresses |
| `co-ord-sets` | Co-ord sets |
| `tops`, `crop-tops`, `shirts`, `shrug` | Tops |
| `skirts`, `long-skirts`, `palazzos` | Bottoms |
| `trending-now` | Homepage "Trending now" |
| `soft-girl-summer` | Homepage "Soft girl summer" |
| `best-sellers` | Homepage "Best sellers" and the cart page upsell |

Smart collections, for example "Product type = Kurti", update themselves automatically.

### 3.7 Navigation
- **Online Store → Navigation → Main menu:** add the categories. Drag items under a parent to create dropdowns, for example Kurtas → Short kurti / Long kurti / Dupatta set.
- **Footer menu:** Track your order, FAQs, Shipping policy, Returns & exchanges, Contact us, About us.
- Optional: create a "Popular searches" menu and select it in **Header → Popular searches menu**.

### 3.8 Pages (each one needs its template selected)
| Page title | Handle | Template |
|---|---|---|
| About us | `about-us` | `page.about` |
| Contact | `contact` | `page.contact` |
| FAQs | `faq` | `page.faq` |
| Track your order | `track-order` | `page.track-order` |
| Wishlist | `wishlist` | `page.wishlist` |
| Size guide (optional) | any | `page`. Then select it in the product page's Size guide block. |

### 3.9 Policies
Paste the refund, shipping, privacy and terms text from the current website into **Settings → Policies**. Their links then appear in the footer and at checkout.

### 3.10 Redirects (protect Google rankings)
**Online Store → Navigation → URL Redirects → Import** → `shopify-redirects.csv`. It maps all 42 product URLs, the category URLs, the Shop page, account, wishlist and policy URLs.

### 3.11 Theme editor: final touches
- **Theme settings → Logo:** upload the Reeshaya logo. Without one, the theme shows a lowercase serif wordmark.
- Add real photography to the hero, the craft section, image banners and the lookbook. Recommended ratios are 4:5 for hero and arch images and 3:4 for product images.
- **Theme settings → Store contact / Social media:** the details are pre-filled from the current site.

---

## 4. Owner's daily workflows (all native Shopify Admin)

| Task | Where |
|---|---|
| View all orders / order details | **Orders**. Open an order for items, customer, address and timeline. |
| Payment status (paid, pending, failed, refunded) | **Orders**, "Payment status" column. Filter by status. |
| Fulfil and ship | Order → **Fulfil items** → add tracking. The customer is notified automatically. |
| Cancel / refund | Order → **More actions → Cancel order**, or **Refund**. Money returns through the payment provider. |
| Products, prices, discounts, inventory | **Products**, **Discounts**, **Products → Inventory** |
| Customers and order history | **Customers** |
| Sales reports and analytics | **Analytics → Reports** |
| Filters on collection pages | **Search & Discovery** app → Filters |

Customers see payment status, fulfilment status and courier tracking links on their **Account → Order** page.

> **Customer accounts note:** the theme includes the classic account templates. If the store uses Shopify's *new customer accounts* (Settings → Customer accounts), Shopify hosts those pages itself, and the theme's header and account links still work.

---

## 5. Content to confirm with the business

These came up while auditing the current website:

1. **About-page copy names another brand ("Krutico").** The new theme uses rewritten Reeshaya copy. Please review it.
2. **Damage-report window:** the shipping policy says 24 hours, but the returns policy says 48 hours. The FAQ uses 24h for damaged parcels and 48h for returns and exchanges. Please confirm.
3. **"Short Skirts"** in the current menu links to the Short Kurti category. Fix this when you build the new menu.
4. The **terms** name Delhi jurisdiction, but the business address is in Navi Mumbai. Worth checking.
5. **COD** availability and the **standard shipping charge** below ₹2,999 aren't stated anywhere.
6. The fabric and care text ("first wash dry clean…") is a default for all products. Customise it per product if it differs.
7. A "Customer love" (testimonials) section is available but **left off the homepage on purpose**, because the current site has no reviews yet. Add it only with genuine reviews, or install a reviews app such as Judge.me.

---

## 6. Theme structure (for developers)

```
reeshaya-theme/
  layout/      theme.liquid, password.liquid
  config/      settings_schema.json (colours, fonts, cart, wishlist, contact, social)
  assets/      base.css (design system), theme.js (cart, drawers, variants, filters, wishlist, search)
  sections/    39 sections + header/footer groups
  snippets/    product-card, price, cart-item, icon, motif, …
  templates/   JSON templates incl. page.about / contact / faq / track-order / wishlist, customers/*
```

- No build step and no dependencies. Plain Liquid, CSS and vanilla JS.
- The colour scheme of every section is selectable: ivory, beige, deep brown, terracotta or olive.
- Fonts load from Google Fonts; Shopify's font library was skipped because the editorial serifs needed for this design aren't available there. Theme Check flags this with 3 warnings, which are expected.
- Validation: **Shopify Theme Check** passes with no errors. All template values were also checked against their section schemas.
