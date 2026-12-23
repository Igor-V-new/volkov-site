/* Progressive enhancements: share, collapsible product details, mobile CTA, custom cursor. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (err) {
    reduceMotion = false;
  }

  /* Share / copy link */

  function initShare() {
    var btn = document.querySelector('[data-share]');
    if (!btn) return;

    var label = btn.querySelector('[data-share-label]');
    var status = document.querySelector('[data-share-status]');
    var defaultLabel = label ? label.textContent : '';
    var resetTimer = 0;

    function pageUrl() {
      return window.location.href.split('#')[0];
    }

    function announce(statusText, labelText) {
      if (label && labelText) label.textContent = labelText;
      if (status) status.textContent = statusText;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(function () {
        if (label) label.textContent = defaultLabel;
        if (status) status.textContent = '';
      }, 2800);
    }

    function legacyCopy(text) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.left = '-9999px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      var ok = false;
      try {
        area.select();
        area.setSelectionRange(0, area.value.length);
        ok = document.execCommand('copy');
      } catch (err) {
        ok = false;
      }
      document.body.removeChild(area);
      return ok;
    }

    function reportCopied(ok) {
      if (ok) {
        announce('Ссылка скопирована', 'Ссылка скопирована');
      } else {
        announce('Не удалось скопировать. Ссылка: ' + pageUrl(), 'Не удалось скопировать');
      }
    }

    function copyLink() {
      var text = pageUrl();
      if (window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { reportCopied(true); },
          function () { reportCopied(legacyCopy(text)); }
        );
        return;
      }
      reportCopied(legacyCopy(text));
    }

    function useNativeShare() {
      if (!navigator.share) return false;
      try {
        return window.matchMedia('(pointer: coarse)').matches;
      } catch (err) {
        return false;
      }
    }

    btn.hidden = false;

    btn.addEventListener('click', function () {
      if (useNativeShare()) {
        navigator.share({
          title: document.title,
          text: 'Игорь Волков — руководитель проектов в 2ГИС',
          url: pageUrl()
        }).then(
          function () { announce('Ссылка отправлена'); },
          function (err) {
            if (err && err.name === 'AbortError') return;
            copyLink();
          }
        );
        return;
      }
      copyLink();
    });
  }

  /* Product details: collapsed by default on narrow screens, always open on desktop */

  function initProductDetails() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.prod__details'));
    if (!items.length || !window.matchMedia) return;

    var mq = window.matchMedia('(max-width: 720px)');
    var narrow = mq.matches;

    function apply(isNarrow) {
      items.forEach(function (details) {
        details.open = !isNarrow;
      });
    }

    apply(narrow);

    function onChange(event) {
      if (event.matches === narrow) return;
      narrow = event.matches;
      apply(narrow);
    }

    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);

    /* Resize is a synchronous fallback in case a media query change event is delayed. */
    window.addEventListener('resize', function () {
      var now = window.innerWidth <= 720;
      if (now === narrow) return;
      narrow = now;
      apply(narrow);
    }, { passive: true });
  }

  /* Sticky mobile Telegram CTA: hidden over the hero and contacts */

  function initMobileCta() {
    var cta = document.getElementById('mobile-cta');
    var hero = document.querySelector('.hero');
    var contacts = document.getElementById('contacts');
    if (!cta || !hero || !contacts || !('IntersectionObserver' in window)) return;

    var state = { hero: true, contacts: false };

    function update() {
      var show = !state.hero && !state.contacts && !document.hidden;
      cta.classList.toggle('is-visible', show);
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target === hero) state.hero = entry.isIntersecting;
        else if (entry.target === contacts) state.contacts = entry.isIntersecting;
      });
      update();
    });

    observer.observe(hero);
    observer.observe(contacts);
    document.addEventListener('visibilitychange', update);
    update();
  }

  /* Custom cursor: radar ring for fine pointers, off for touch and reduced motion */

  function initCursor() {
    if (reduceMotion || !window.PointerEvent || !document.body) return;

    var fine = false;
    try {
      fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    } catch (err) {
      fine = false;
    }
    if (!fine) return;

    var el = document.createElement('div');
    el.className = 'cursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="cursor__orbit"></span><span class="cursor__ring"></span><span class="cursor__dot"></span>';
    document.body.appendChild(el);

    var HOVER_SELECTOR = 'a, button, summary, label, [role="button"], input, select, textarea';
    var tx = -100, ty = -100, rx = -100, ry = -100;
    var started = false;
    var visible = false;
    var rafId = 0;

    function writeRing() {
      el.style.setProperty('--rx', rx.toFixed(2) + 'px');
      el.style.setProperty('--ry', ry.toFixed(2) + 'px');
    }

    function tick() {
      rafId = 0;
      if (!visible) return;
      var dx = tx - rx;
      var dy = ty - ry;
      if (Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08) {
        rx = tx;
        ry = ty;
        writeRing();
        return;
      }
      rx += dx * 0.2;
      ry += dy * 0.2;
      writeRing();
      rafId = window.requestAnimationFrame(tick);
    }

    function show() {
      visible = true;
      rx = tx;
      ry = ty;
      writeRing();
      el.classList.add('is-visible');
    }

    function hide() {
      if (!visible) return;
      visible = false;
      el.classList.remove('is-visible', 'is-hover', 'is-down');
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') {
        hide();
        return;
      }
      if (!started) {
        started = true;
        root.classList.add('has-custom-cursor');
      }
      tx = e.clientX;
      ty = e.clientY;
      el.style.setProperty('--dx', tx + 'px');
      el.style.setProperty('--dy', ty + 'px');
      if (!visible) show();
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    }, { passive: true });

    document.addEventListener('pointerover', function (e) {
      if (!visible) return;
      var target = e.target;
      var hit = !!(target && target.closest && target.closest(HOVER_SELECTOR));
      el.classList.toggle('is-hover', hit);
    }, { passive: true });

    document.addEventListener('pointerdown', function (e) {
      if (visible && (!e.pointerType || e.pointerType === 'mouse')) el.classList.add('is-down');
    }, { passive: true });

    document.addEventListener('pointerup', function () {
      el.classList.remove('is-down');
    }, { passive: true });

    document.addEventListener('pointercancel', hide, { passive: true });
    root.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
  }

  function init() {
    initShare();
    initProductDetails();
    initMobileCta();
    initCursor();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
