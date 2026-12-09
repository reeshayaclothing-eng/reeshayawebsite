// Liquid engine with Shopify's filters/tags, rendering sections and templates from ../reeshaya-theme.
// Every render re-reads the theme files, so edits show up on the next refresh.
const fs = require('fs');
const path = require('path');
const { Liquid, Hash } = require('liquidjs');

const THEME = path.join(__dirname, '..', 'reeshaya-theme');
const read = (p) => fs.readFileSync(path.join(THEME, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(THEME, p));
const schemaOf = (src) => { const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/); return m ? JSON.parse(m[1]) : { settings: [] }; };

function loadSettings() {
  const s = {};
  JSON.parse(read('config/settings_schema.json')).forEach((g) => (g.settings || []).forEach((x) => { if (x.id) s[x.id] = x.default; }));
  const sd = JSON.parse(read('config/settings_data.json'));
  return Object.assign(s, sd.presets[sd.current]);
}

const fmt = (c) => (Number(c || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function makeEngine(globals, ctxHelpers) {
  const engine = new Liquid({ root: [path.join(THEME, 'snippets'), path.join(THEME, 'sections')], extname: '.liquid', globals, jsTruthy: false, strictFilters: false, strictVariables: false, cache: false });
  const named = (args) => Object.fromEntries(args.filter((a) => Array.isArray(a) && a.length === 2).map((a) => [a[0], a[1]]));

  engine.registerFilter('asset_url', (v) => '/assets/' + v);
  engine.registerFilter('stylesheet_tag', (u) => `<link rel="stylesheet" href="${u}">`);
  engine.registerFilter('script_tag', (u) => `<script src="${u}"></script>`);
  engine.registerFilter('shopify_asset_url', (v) => '/assets/' + v);
  engine.registerFilter('image_url', (i) => (i && typeof i === 'object' ? (i.src || (i.preview_image && i.preview_image.src)) : i) || '');
  engine.registerFilter('image_tag', (u, ...args) => {
    const n = named(args);
    const attrs = ['class', 'loading', 'style', 'sizes', 'alt', 'fetchpriority'].filter((k) => n[k] !== undefined).map((k) => `${k}="${esc(n[k])}"`).join(' ');
    return `<img src="${u}" ${attrs} width="1200" height="1500"${n.alt === undefined ? ' alt=""' : ''}>`;
  });
  engine.registerFilter('placeholder_svg_tag', (name, cls) => `<svg class="${cls || ''}" viewBox="0 0 525 525" xmlns="http://www.w3.org/2000/svg"><rect width="525" height="525" fill="#E7DCCB"/><circle cx="262" cy="230" r="60" fill="#D6C6AF"/><rect x="150" y="320" width="225" height="18" fill="#D6C6AF"/></svg>`);
  engine.registerFilter('money', (c) => '₹' + fmt(c));
  engine.registerFilter('money_with_currency', (c) => '₹' + fmt(c) + ' INR');
  engine.registerFilter('money_without_currency', (c) => fmt(c));
  engine.registerFilter('money_without_trailing_zeros', (c) => '₹' + fmt(c).replace(/\.00$/, ''));
  engine.registerFilter('color_modify', (c, k, a) => { const h = c.replace('#', ''); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); return `rgba(${r}, ${g}, ${b}, ${a})`; });
  engine.registerFilter('color_darken', (c, p) => { const h = c.replace('#', ''); const f = 1 - p / 100; return '#' + [0, 2, 4].map((i) => Math.round(parseInt(h.substr(i, 2), 16) * f).toString(16).padStart(2, '0')).join(''); });
  engine.registerFilter('payment_type_svg_tag', (t) => `<svg viewBox="0 0 38 24" width="38" height="24"><rect width="38" height="24" rx="3" fill="#F3E9DA"/><text x="19" y="15" font-size="7" text-anchor="middle" fill="#3E2519" font-family="sans-serif">${String(t).toUpperCase()}</text></svg>`);
  engine.registerFilter('structured_data', () => '{}');
  engine.registerFilter('metafield_tag', (mf) => (mf && typeof mf === 'object' ? mf.value : mf) || '');
  engine.registerFilter('default_errors', () => '');
  engine.registerFilter('format_address', () => '');
  engine.registerFilter('payment_button', () => '<div class="shopify-payment-button"><button type="button" class="shopify-payment-button__button shopify-payment-button__button--unbranded" style="width:100%;border:0;cursor:pointer;padding:0 1rem" onclick="this.closest(\'form\').requestSubmit()">Buy it now</button></div>');
  engine.registerFilter('handle', (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  engine.registerFilter('pluralize', (n, a, b) => (Number(n) === 1 ? a : b));
  engine.registerFilter('t', (k) => k);
  engine.registerFilter('format_code', (c) => c);
  engine.registerFilter('external_video_tag', () => '');
  engine.registerFilter('video_tag', () => '');
  engine.registerFilter('model_viewer_tag', () => '');

  engine.registerTag('schema', { parse(tok, remain) { let t; while ((t = remain.shift())) if (t.name === 'endschema') return; }, render() { return ''; } });
  engine.registerTag('layout', { parse() {}, render() { return ''; } });

  engine.registerTag('form', {
    parse(tok, remain) {
      this.raw = tok.args; this.tpls = [];
      const stream = this.liquid.parser.parseStream(remain)
        .on('tag:endform', () => stream.stop())
        .on('template', (tpl) => this.tpls.push(tpl))
        .on('end', () => { throw new Error('tag form not closed'); });
      stream.start();
    },
    * render(ctx, emitter) {
      const m = this.raw.match(/^\s*'([^']+)'\s*(.*)$/s);
      const type = m[1];
      let rest = m[2].replace(/^,\s*/, '');
      const firstSeg = rest.split(',')[0];
      if (firstSeg && !firstSeg.includes(':')) rest = rest.slice(firstSeg.length).replace(/^,\s*/, '');
      const hash = yield new Hash(rest, this.liquid.options.keyValueSeparator).render(ctx);
      const actions = { product: '/cart/add', customer: '/contact#newsletter', contact: '/contact', customer_login: '/account/login', create_customer: '/account', customer_address: '/account/addresses', recover_customer_password: '/account/recover', storefront_password: '/password', guest_login: '/account/login', activate_customer_password: '/account/activate', reset_customer_password: '/account/reset' };
      const attrs = Object.entries(hash).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
      emitter.write(`<form method="post" action="${actions[type] || '#'}" accept-charset="UTF-8" ${attrs}><input type="hidden" name="form_type" value="${type}">`);
      ctx.push({ form: { errors: null, 'posted_successfully?': !!ctxHelpers.posted, password_needed: true } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
      emitter.write('</form>');
    }
  });

  // {% paginate collection.products by 24 %} — slices the real list for the current ?page=
  engine.registerTag('paginate', {
    parse(tok, remain) {
      const m = tok.args.match(/^\s*([\w.]+)\s+by\s+([\w.]+)/);
      this.expr = m[1]; this.by = m[2]; this.tpls = [];
      const stream = this.liquid.parser.parseStream(remain)
        .on('tag:endpaginate', () => stream.stop())
        .on('template', (tpl) => this.tpls.push(tpl))
        .on('end', () => { throw new Error('tag paginate not closed'); });
      stream.start();
    },
    * render(ctx, emitter) {
      const list = this.liquid.evalValueSync(this.expr, ctx) || [];
      const per = Number(/^\d+$/.test(this.by) ? this.by : this.liquid.evalValueSync(this.by, ctx)) || 24;
      const page = Math.max(1, ctxHelpers.page || 1);
      const pages = Math.max(1, Math.ceil(list.length / per));
      const current = Math.min(page, pages);
      const slice = list.slice((current - 1) * per, current * per);
      const url = (n) => ctxHelpers.pageUrl(n);
      const parts = [];
      for (let n = 1; n <= pages; n++) {
        if (pages > 7 && n > 1 && n < pages && Math.abs(n - current) > 1) { if (parts[parts.length - 1].title !== '…') parts.push({ title: '…', is_link: false }); continue; }
        parts.push({ title: n, is_link: n !== current, url: url(n) });
      }
      const [baseName, ...props] = this.expr.split('.');
      const base = this.liquid.evalValueSync(baseName, ctx) || {};
      const clone = { ...base };
      let cur = clone;
      props.slice(0, -1).forEach((k) => { cur[k] = { ...cur[k] }; cur = cur[k]; });
      cur[props[props.length - 1]] = slice;
      ctx.push({ [baseName]: clone, paginate: { pages, current_page: current, page_size: per, items: list.length, current_offset: (current - 1) * per,
        previous: current > 1 ? { title: '« Previous', url: url(current - 1), is_link: true } : null,
        next: current < pages ? { title: 'Next »', url: url(current + 1), is_link: true } : null, parts } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
    }
  });

  engine.registerTag('section', {
    parse(tok) { this.name = tok.args.replace(/['"\s]/g, ''); },
    * render(ctx, emitter) { emitter.write(yield renderSection(engine, this.name, this.name, {}, '', ctxHelpers)); }
  });
  engine.registerTag('sections', {
    parse(tok) { this.name = tok.args.replace(/['"\s]/g, ''); },
    * render(ctx, emitter) {
      const g = JSON.parse(read(`sections/${this.name}.json`));
      for (const id of g.order) emitter.write(yield renderSection(engine, g.sections[id].type, `sections--${id}`, g.sections[id], `shopify-section-group-${this.name}`, ctxHelpers));
    }
  });
  return engine;
}

async function renderSection(engine, type, id, data, groupClass, helpers) {
  const src = read(`sections/${type}.liquid`);
  const schema = schemaOf(src);
  const resolve = helpers.resolveSetting;
  const settings = {};
  (schema.settings || []).forEach((s) => { if (s.id) settings[s.id] = resolve(s, (data.settings || {})[s.id] !== undefined ? data.settings[s.id] : s.default); });
  const blocks = (data.block_order || Object.keys(data.blocks || {})).map((bid) => {
    const b = data.blocks[bid];
    const bs = (schema.blocks || []).find((x) => x.type === b.type) || { settings: [] };
    const st = {};
    (bs.settings || []).forEach((s) => { if (s.id) st[s.id] = resolve(s, (b.settings || {})[s.id] !== undefined ? b.settings[s.id] : s.default); });
    return { id: bid, type: b.type, settings: st, shopify_attributes: '' };
  });
  const html = await engine.parseAndRender(src, { section: { id, settings, blocks } });
  return `<div id="shopify-section-${id}" class="shopify-section ${groupClass || ''} ${schema.class || ''}">${html}</div>`;
}

module.exports = { THEME, read, exists, schemaOf, loadSettings, makeEngine, renderSection };
