/* ==========================================================================
   Reeshaya — theme.js
   Vanilla JS, no dependencies. Every feature is scoped to a root so it can be
   re-initialised when sections reload in the theme editor.
   ========================================================================== */
(function () {
  'use strict';

  var T = window.theme || { routes: {}, strings: {} };
  var R = T.routes;
  var S = T.strings;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var root = (R.root || '/').replace(/\/$/, '');
  var mqDesktop = window.matchMedia('(min-width: 990px)');

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  function toast(msg) {
    var el = $('[data-toast]');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.hidden = true; }, 3200);
  }

  /* ---------------------------------------------------------------------
     Drawers (menu, search, cart, filters, size guide)
     --------------------------------------------------------------------- */
  var Drawer = {
    open: function (id, trigger) {
      var d = document.getElementById(id);
      if (!d) return false;
      d.classList.add('is-open');
      d.setAttribute('aria-hidden', 'false');
      document.body.classList.add('no-scroll');
      d._trigger = trigger || document.activeElement;
      var f = d.querySelector('[data-autofocus]') || d.querySelector('.drawer__panel button, .drawer__panel [href], .drawer__panel input');
      setTimeout(function () { if (f) f.focus({ preventScroll: true }); }, 60);
      return true;
    },
    close: function (d) {
      if (!d) return;
      d.classList.remove('is-open');
      d.setAttribute('aria-hidden', 'true');
      if (!$('.drawer.is-open')) document.body.classList.remove('no-scroll');
      if (d._trigger && d._trigger.focus) d._trigger.focus({ preventScroll: true });
    }
  };
  window.ReeshayaDrawer = Drawer;

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-open]');
    if (opener) {
      // Desktop filters are inline, not a drawer
      if (opener.dataset.open === 'FacetDrawer' && mqDesktop.matches) return;
      if (Drawer.open(opener.dataset.open, opener)) e.preventDefault();
      return;
    }
    var closer = e.target.closest('[data-close]');
    if (closer) {
      e.preventDefault();
      Drawer.close(closer.closest('.drawer'));
    }
  });

  document.addEventListener('keydown', function (e) {
    var open = $$('.drawer.is-open');
    if (!open.length) return;
    var d = open[open.length - 1];
    if (e.key === 'Escape') { Drawer.close(d); return; }
    if (e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', d.querySelector('.drawer__panel'))
      .filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------------------------------------------------------------------
     Header: sticky shadow + measured height
     --------------------------------------------------------------------- */
  function initHeader() {
    var header = $('[data-header]');
    if (!header) return;
    var setH = function () {
      document.documentElement.style.setProperty('--header-h', header.getBoundingClientRect().height + 'px');
    };
    setH();
    if ('ResizeObserver' in window) new ResizeObserver(setH).observe(header);
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------------------------------------------------------------
     Announcement bar
     --------------------------------------------------------------------- */
  function initAnnouncement(scope) {
    $$('[data-announcement]', scope).forEach(function (bar) {
      var msgs = $$('.announcement__msg', bar);
      if (msgs.length < 2) return;
      var i = 0, timer;
      var show = function (n) {
        msgs[i].classList.remove('is-active');
        msgs[i].setAttribute('aria-hidden', 'true');
        i = (n + msgs.length) % msgs.length;
        msgs[i].classList.add('is-active');
        msgs[i].removeAttribute('aria-hidden');
      };
      var start = function () { stop(); timer = setInterval(function () { show(i + 1); }, 5000); };
      var stop = function () { clearInterval(timer); };
      bar.addEventListener('mouseenter', stop);
      bar.addEventListener('mouseleave', start);
      var prev = $('[data-ann-prev]', bar), next = $('[data-ann-next]', bar);
      if (prev) prev.addEventListener('click', function () { show(i - 1); start(); });
      if (next) next.addEventListener('click', function () { show(i + 1); start(); });
      start();
    });
  }

  /* ---------------------------------------------------------------------
     Hero slideshow
     --------------------------------------------------------------------- */
  function initHero(scope) {
    $$('[data-hero]', scope).forEach(function (hero) {
      var slides = $$('.hero__slide', hero);
      var dots = $$('[data-hero-dot]', hero);
      if (slides.length < 2) return;
      var i = 0, timer;
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var go = function (n) {
        slides[i].classList.remove('is-active');
        slides[i].setAttribute('aria-hidden', 'true');
        if (dots[i]) { dots[i].classList.remove('is-active'); dots[i].setAttribute('aria-current', 'false'); }
        i = (n + slides.length) % slides.length;
        slides[i].classList.add('is-active');
        slides[i].removeAttribute('aria-hidden');
        if (dots[i]) { dots[i].classList.add('is-active'); dots[i].setAttribute('aria-current', 'true'); }
      };
      var speed = Math.max(2, parseInt(hero.dataset.speed || '6', 10)) * 1000;
      var stop = function () { clearInterval(timer); timer = null; };
      var restart = function () {
        stop();
        if (hero.dataset.autoplay === 'true' && !reduceMotion && !hero._paused) {
          timer = setInterval(function () { go(i + 1); }, speed);
        }
      };
      dots.forEach(function (d, n) { d.addEventListener('click', function () { go(n); restart(); }); });
      // Pause while keyboard focus is inside the hero, resume when it leaves
      hero.addEventListener('focusin', stop);
      hero.addEventListener('focusout', function (e) { if (!hero.contains(e.relatedTarget)) restart(); });
      // Don't rotate in a background tab
      document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else restart(); });
      hero._goTo = function (n) { hero._paused = true; stop(); go(n); };
      restart();
    });
  }

  /* ---------------------------------------------------------------------
     Carousels (product rows)
     --------------------------------------------------------------------- */
  function initCarousels(scope) {
    $$('[data-carousel]', scope).forEach(function (c) {
      var track = $('[data-carousel-track]', c);
      var prev = $('[data-carousel-prev]', c), next = $('[data-carousel-next]', c);
      if (!track) return;
      var update = function () {
        if (prev) prev.disabled = track.scrollLeft <= 4;
        if (next) next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      };
      var step = function (dir) {
        var item = track.firstElementChild;
        var w = item ? item.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
        track.scrollBy({ left: dir * w * Math.max(1, Math.floor(track.clientWidth / w)), behavior: 'smooth' });
      };
      if (prev) prev.addEventListener('click', function () { step(-1); });
      if (next) next.addEventListener('click', function () { step(1); });
      track.addEventListener('scroll', debounce(update, 60), { passive: true });
      update();
    });
  }

  /* ---------------------------------------------------------------------
     Cart (AJAX + Section Rendering API)
     --------------------------------------------------------------------- */
  var Cart = {
    sectionIds: function () {
      var ids = [];
      if ($('[data-cart-drawer-inner]')) ids.push('cart-drawer');
      var main = $('[data-main-cart]');
      if (main && main.dataset.sectionId) ids.push(main.dataset.sectionId);
      return ids;
    },

    add: function (formData) {
      var ids = this.sectionIds();
      if (ids.length) {
        formData.append('sections', ids.join(','));
        formData.append('sections_url', window.location.pathname);
      }
      return fetch(R.cartAdd, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: formData
      })
        .then(function (r) {
          // Never show raw parse errors to shoppers if the store replies with a page instead of JSON
          return r.json().catch(function () { throw new Error(S.error); });
        })
        .then(function (data) {
          if (data.status) throw new Error(data.description || data.message || S.error);
          Cart.render(data.sections);
          document.dispatchEvent(new CustomEvent('cart:added', { detail: data }));
          if (T.cartType === 'page' || !$('#CartDrawer')) {
            window.location.href = R.cart;
          } else {
            Drawer.open('CartDrawer');
          }
          return data;
        });
    },

    change: function (line, quantity, scopeEl) {
      var ids = this.sectionIds();
      if (scopeEl) scopeEl.classList.add('is-updating');
      return fetch(R.cartChange, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ line: line, quantity: quantity, sections: ids, sections_url: window.location.pathname })
      })
        .then(function (r) { return r.json().catch(function () { return { status: r.status || 500 }; }).then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok || res.data.status) {
            if (scopeEl) {
              scopeEl.classList.remove('is-updating');
              var err = $('[data-line-error]', scopeEl.closest('[data-line-item]') || scopeEl);
              if (err) { err.textContent = res.data.description || res.data.message || S.error; err.hidden = false; }
            }
            return;
          }
          Cart.render(res.data.sections);
        })
        .catch(function () {
          if (scopeEl) scopeEl.classList.remove('is-updating');
          toast(S.error);
        });
    },

    render: function (sections) {
      if (!sections) return Cart.refreshCount();
      var parser = new DOMParser();
      var count = null;
      Object.keys(sections).forEach(function (id) {
        var html = sections[id];
        if (!html) return;
        var doc = parser.parseFromString(html, 'text/html');
        if (id === 'cart-drawer') {
          var fresh = $('[data-cart-drawer-inner]', doc), cur = $('[data-cart-drawer-inner]');
          if (fresh && cur) { cur.replaceWith(fresh); count = fresh.dataset.cartCount; }
        } else {
          var freshMain = $('[data-main-cart]', doc), curMain = $('[data-main-cart]');
          if (freshMain && curMain) { curMain.replaceWith(freshMain); count = freshMain.dataset.cartCount; }
        }
      });
      if (count !== null) Cart.setCount(parseInt(count, 10));
      else Cart.refreshCount();
    },

    refreshCount: function () {
      fetch(R.cart + '.js', { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (c) { Cart.setCount(c.item_count); })
        .catch(function () {});
    },

    setCount: function (n) {
      $$('[data-cart-bubble]').forEach(function (b) { b.textContent = n; b.hidden = !n; });
    }
  };
  window.ReeshayaCart = Cart;

  // Product forms (product page, featured product)
  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-product-form]');
    if (!form) return;
    e.preventDefault();
    var btn = $('[data-atc]', form) || $('[type="submit"]', form);
    var err = $('[data-form-error]', form);
    if (err) err.hidden = true;
    if (btn) btn.classList.add('is-loading');
    Cart.add(new FormData(form))
      .catch(function (er) {
        if (err) { err.textContent = er.message; err.hidden = false; }
        else toast(er.message);
      })
      .finally(function () { if (btn) btn.classList.remove('is-loading'); });
  });

  // Quick add from cards
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-quick-add]');
    if (!btn) return;
    e.preventDefault();
    var fd = new FormData();
    fd.append('id', btn.dataset.quickAdd);
    fd.append('quantity', '1');
    btn.classList.add('is-loading');
    Cart.add(fd)
      .catch(function (er) { toast(er.message); })
      .finally(function () { btn.classList.remove('is-loading'); });
  });

  // Cart quantity buttons / inputs / note / discount
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cart-qty]');
    if (!b) return;
    e.preventDefault();
    var qty = Math.max(0, parseInt(b.dataset.qty, 10) || 0);
    Cart.change(parseInt(b.dataset.line, 10), qty, b.closest('[data-line-item]'));
  });
  document.addEventListener('change', function (e) {
    var input = e.target.closest('[data-cart-input]');
    if (input) {
      var q = Math.max(0, parseInt(input.value, 10) || 0);
      Cart.change(parseInt(input.dataset.line, 10), q, input.closest('[data-line-item]'));
      return;
    }
    var note = e.target.closest('[data-cart-note]');
    if (note) {
      fetch(R.cartUpdate + '.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ note: note.value })
      });
    }
  });
  document.addEventListener('submit', function (e) {
    var form = e.target.closest('form[data-discount-form]');
    if (!form) return;
    e.preventDefault();
    var code = ($('input', form).value || '').trim();
    if (!code) return;
    window.location.href = root + '/discount/' + encodeURIComponent(code) + '?redirect=' + encodeURIComponent(R.cart);
  });

  /* ---------------------------------------------------------------------
     Product page: variants, gallery, sticky bar
     --------------------------------------------------------------------- */
  function initProduct(scope) {
    $$('[data-product]', scope).forEach(function (el) {
      var jsonEl = $('[data-product-json]', el);
      if (!jsonEl) return;
      var data;
      try { data = JSON.parse(jsonEl.textContent); } catch (err) { return; }
      var form = $('form[data-product-form]', el);
      var idInput = form ? $('input[name="id"]', form) : null;
      var pickers = $$('[data-option-index]', el);
      var priceEls = $$('[data-product-price]', el);
      var stockEl = $('[data-stock]', el);
      var atcBtns = $$('[data-atc]', el).concat($$('[data-sticky-atc]', el));
      var gallery = $('[data-gallery]', el);
      var updateUrl = el.dataset.updateUrl === 'true';

      var selected = function () {
        return pickers.map(function (fs) {
          var c = $('input:checked', fs);
          return c ? c.value : null;
        });
      };
      var findVariant = function (opts) {
        return data.variants.filter(function (v) {
          return v.options.every(function (o, i) { return o === opts[i]; });
        })[0];
      };

      var markAvailability = function (opts) {
        pickers.forEach(function (fs, i) {
          $$('input', fs).forEach(function (inp) {
            var test = opts.slice();
            test[i] = inp.value;
            var v = findVariant(test);
            inp.closest('.pill').classList.toggle('is-unavailable', !v || !v.available);
          });
          var lbl = $('[data-selected-value]', fs);
          if (lbl) lbl.textContent = opts[i] || '';
        });
      };

      var priceHTML = function (v) {
        var h = '<span class="price__now">' + v.price + '</span>';
        if (v.compare) h += '<s class="price__was"><span class="visually-hidden">Regular price</span>' + v.compare + '</s><span class="price__save">' + v.save + '% ' + S.off + '</span>';
        return h;
      };

      var update = function (initial) {
        var opts = selected();
        markAvailability(opts);
        var v = pickers.length ? findVariant(opts) : data.variants[0];

        atcBtns.forEach(function (b) {
          var label = $('[data-atc-label]', b) || b;
          if (!v) { b.disabled = true; label.textContent = S.unavailable; return; }
          b.disabled = !v.available;
          label.textContent = v.available ? S.addToCart : S.soldOut;
        });
        if (!v) return;

        if (idInput) idInput.value = v.id;
        priceEls.forEach(function (p) {
          var box = $('.price', p);
          if (!box) return;
          box.innerHTML = priceHTML(v);
          box.classList.toggle('price--sale', !!v.compare);
        });

        if (stockEl) {
          stockEl.classList.remove('is-low', 'is-out');
          if (!v.available) { stockEl.textContent = S.outOfStock; stockEl.classList.add('is-out'); }
          else if (v.qty !== null && v.qty > 0 && v.qty <= parseInt(stockEl.dataset.threshold || '5', 10)) {
            stockEl.textContent = S.lowStock.replace('[count]', v.qty); stockEl.classList.add('is-low');
          } else stockEl.textContent = S.inStock;
        }

        if (!initial) {
          if (v.media && gallery && gallery._goTo) gallery._goTo(v.media);
          if (updateUrl) window.history.replaceState({}, '', window.location.pathname + '?variant=' + v.id);
          el.dispatchEvent(new CustomEvent('variant:change', { detail: v, bubbles: true }));
        }
      };

      pickers.forEach(function (fs) { fs.addEventListener('change', function () { update(false); }); });
      update(true);

      // Quantity stepper (product form)
      $$('[data-qty-step]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var input = $('input', b.closest('.qty'));
          var n = (parseInt(input.value, 10) || 1) + parseInt(b.dataset.qtyStep, 10);
          input.value = Math.max(1, n);
        });
      });

      // Sticky add-to-bag (mobile)
      var sticky = $('[data-sticky-bar]', el);
      var mainBtn = $('[data-atc]', el);
      if (sticky && mainBtn && form && 'IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            var past = !en.isIntersecting && en.boundingClientRect.top < 0;
            sticky.classList.toggle('is-visible', past);
          });
        });
        io.observe(mainBtn);
        $('[data-sticky-atc]', sticky).addEventListener('click', function () {
          if (form.requestSubmit) form.requestSubmit(); else form.submit();
        });
      }

      // Native share
      $$('[data-share]', el).forEach(function (b) {
        b.addEventListener('click', function () {
          var url = window.location.href;
          if (navigator.share) navigator.share({ title: document.title, url: url }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('Link copied'); });
        });
      });
    });

    $$('[data-gallery]', scope).forEach(initGallery);
  }

  function initGallery(g) {
    var track = $('[data-gallery-track]', g);
    if (!track) return;
    var items = Array.prototype.slice.call(track.children);
    var dots = $$('[data-gallery-dot]', g);
    var counter = $('[data-gallery-current]', g);
    var setActive = function (i) {
      dots.forEach(function (d, j) { d.classList.toggle('is-active', i === j); });
      if (counter) counter.textContent = i + 1;
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && !mqDesktop.matches) setActive(items.indexOf(en.target));
        });
      }, { root: track, threshold: 0.6 });
      items.forEach(function (it) { io.observe(it); });
    }
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { track.scrollTo({ left: items[i].offsetLeft, behavior: 'smooth' }); });
    });
    g._goTo = function (mediaId) {
      var target = items.filter(function (x) { return x.dataset.mediaId === String(mediaId); })[0];
      if (!target) return;
      if (mqDesktop.matches) {
        track.prepend(target);
        items = Array.prototype.slice.call(track.children);
      } else {
        track.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
      }
    };
  }

  // Lightbox
  document.addEventListener('click', function (e) {
    var z = e.target.closest('[data-zoom]');
    var box = $('#Lightbox');
    if (z && box && box.showModal) {
      e.preventDefault();
      $('[data-lightbox-img]', box).src = z.dataset.zoom;
      box.showModal();
      document.body.classList.add('no-scroll');
      return;
    }
    if (box && box.open && (e.target.closest('[data-lightbox-close]') || e.target.closest('[data-lightbox-img]') || e.target === box)) {
      box.close();
    }
  });
  document.addEventListener('close', function (e) {
    if (e.target && e.target.id === 'Lightbox' && !$('.drawer.is-open')) document.body.classList.remove('no-scroll');
  }, true);

  /* ---------------------------------------------------------------------
     Product recommendations
     --------------------------------------------------------------------- */
  function initRecommendations(scope) {
    $$('[data-recommendations]', scope).forEach(function (el) {
      if (el.dataset.loaded) return;
      var url = el.dataset.url;
      if (!url) return;
      fetch(url)
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var fresh = $('[data-recommendations]', doc);
          if (fresh && fresh.innerHTML.trim().length) {
            el.innerHTML = fresh.innerHTML;
            el.dataset.loaded = 'true';
            el.dispatchEvent(new Event('scroll'));
            Wishlist.sync();
            initReveal(el);
          } else {
            var sec = el.closest('.shopify-section');
            if (sec) sec.hidden = true;
          }
        })
        .catch(function () {});
    });
  }

  /* ---------------------------------------------------------------------
     Predictive search
     --------------------------------------------------------------------- */
  function initSearch() {
    var input = $('[data-predictive-input]');
    var out = $('[data-predictive-results]');
    if (!input || !out || !R.predictiveSearch) return;
    var ctrl;
    var run = debounce(function () {
      var q = input.value.trim();
      if (q.length < 2) { out.innerHTML = ''; out.hidden = true; return; }
      if (ctrl) ctrl.abort();
      ctrl = 'AbortController' in window ? new AbortController() : null;
      var url = R.predictiveSearch + '?q=' + encodeURIComponent(q) +
        '&section_id=predictive-search&resources[type]=product,collection,page&resources[limit]=6&resources[options][unavailable_products]=last';
      fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var res = $('[data-predictive]', doc);
          out.innerHTML = res ? res.outerHTML : '';
          out.hidden = !res;
        })
        .catch(function () {});
    }, 250);
    input.addEventListener('input', run);
  }

  /* ---------------------------------------------------------------------
     Collection filters & sorting (Shopify storefront filtering)
     --------------------------------------------------------------------- */
  function initFacets(scope) {
    $$('form[data-facet-form]', scope).forEach(function (form) {
      var go = function () {
        var fd = new FormData(form);
        var params = new URLSearchParams();
        fd.forEach(function (val, key) { if (String(val).trim() !== '') params.append(key, val); });
        document.body.classList.add('is-loading');
        window.location.href = form.getAttribute('action') + (params.toString() ? '?' + params.toString() : '');
      };
      var goSoon = debounce(go, 700);
      form.addEventListener('submit', function (e) { e.preventDefault(); go(); });
      form.addEventListener('change', function (e) {
        if (e.target.matches('[data-price-input]')) goSoon();
        else go();
      });
      // Sort select lives outside the form (form="..." attribute)
      $$('[form="' + form.id + '"]').forEach(function (el) {
        el.addEventListener('change', go);
      });
    });
  }

  /* ---------------------------------------------------------------------
     Wishlist (browser storage, rendered via Section Rendering API)
     --------------------------------------------------------------------- */
  var Wishlist = {
    key: 'reeshaya:wishlist',
    get: function () {
      try { return JSON.parse(localStorage.getItem(this.key)) || []; } catch (e) { return []; }
    },
    set: function (list) {
      try { localStorage.setItem(this.key, JSON.stringify(list)); } catch (e) {}
      this.sync();
    },
    toggle: function (handle) {
      var l = this.get(), i = l.indexOf(handle), added = i === -1;
      if (added) l.unshift(handle); else l.splice(i, 1);
      this.set(l.slice(0, 60));
      return added;
    },
    sync: function () {
      var l = this.get();
      $$('[data-wishlist-toggle]').forEach(function (b) {
        b.setAttribute('aria-pressed', l.indexOf(b.dataset.wishlistToggle) > -1 ? 'true' : 'false');
      });
      $$('[data-wishlist-count]').forEach(function (c) { c.textContent = l.length; c.hidden = !l.length; });
    },
    renderPage: function () {
      var grid = $('[data-wishlist-grid]');
      if (!grid) return;
      var empty = $('[data-wishlist-empty]');
      var handles = this.get();
      grid.innerHTML = '';
      if (!handles.length) { if (empty) empty.hidden = false; return; }
      if (empty) empty.hidden = true;
      var self = this;
      Promise.all(handles.map(function (h) {
        return fetch(root + '/products/' + encodeURIComponent(h) + '?section_id=wishlist-card')
          .then(function (r) {
            if (!r.ok) { self.set(self.get().filter(function (x) { return x !== h; })); return ''; }
            return r.text();
          })
          .catch(function () { return ''; });
      })).then(function (parts) {
        var doc = new DOMParser().parseFromString(parts.join(''), 'text/html');
        $$('[data-card]', doc).forEach(function (card) { grid.appendChild(card); });
        if (!grid.children.length && empty) empty.hidden = false;
        self.sync();
      });
    }
  };
  window.ReeshayaWishlist = Wishlist;

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-wishlist-toggle]');
    if (!b) return;
    e.preventDefault();
    var added = Wishlist.toggle(b.dataset.wishlistToggle);
    b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop');
    toast(added ? 'Saved to your wishlist' : 'Removed from wishlist');
    if (!added && $('[data-wishlist-grid]')) {
      var card = b.closest('[data-card]');
      if (card) card.remove();
      if (!Wishlist.get().length) { var em = $('[data-wishlist-empty]'); if (em) em.hidden = false; }
    }
  });

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */
  function initReveal(scope) {
    var els = $$('.reveal:not(.is-in)', scope);
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || !document.documentElement.classList.contains('has-reveal')) {
      els.forEach(function (x) { x.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (x) { io.observe(x); });
  }

  /* ---------------------------------------------------------------------
     Boot + theme editor hooks
     --------------------------------------------------------------------- */
  function initScope(scope) {
    initAnnouncement(scope);
    initHero(scope);
    initCarousels(scope);
    initProduct(scope);
    initRecommendations(scope);
    initFacets(scope);
    initReveal(scope);
  }

  function boot() {
    initHeader();
    initSearch();
    initScope(document);
    Wishlist.sync();
    Wishlist.renderPage();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.addEventListener('pageshow', function (e) { if (e.persisted) { Cart.refreshCount(); document.body.classList.remove('is-loading'); } });

  document.addEventListener('shopify:section:load', function (e) {
    initScope(e.target);
    if ($('[data-header]', e.target)) { initHeader(); initSearch(); }
    Wishlist.sync();
  });
  document.addEventListener('shopify:block:select', function (e) {
    var slide = e.target.closest('.hero__slide');
    if (slide) {
      var hero = slide.closest('[data-hero]');
      var idx = $$('.hero__slide', hero).indexOf(slide);
      if (hero._goTo) hero._goTo(idx);
      else $$('.hero__slide', hero).forEach(function (s) { s.classList.toggle('is-active', s === slide); });
    }
  });
})();
