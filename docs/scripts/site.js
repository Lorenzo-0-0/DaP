/* Dataset as Policy (DaP), project page.
   The page works without any library. If Lenis (damped scrolling, loaded from a CDN) is present, it is used.
   Parts: entrance, statement, wall of the first screen, closing screen, scroll state, reveal, counted
   numbers, video tiles, stage bar, figure lightbox, BibTeX copy, damped scrolling. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var isStatic = doc.classList.contains('is-static');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var hasIO = 'IntersectionObserver' in window;
  var lenis = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* Start a video and report when the browser refuses to (autoplay switched off, low power mode). */
  function tryPlay(video, onBlocked) {
    var p;
    try { p = video.play(); } catch (e) { p = null; }
    if (p && typeof p.catch === 'function') {
      p.catch(function (err) { if (err && err.name === 'NotAllowedError' && onBlocked) onBlocked(); });
    }
  }

  /* ------------------------------------------------------------------------ entrance */
  /* The first screen comes in once the display font is there, so the title does not change shape on the way. */
  (function () {
    var done = false;
    var go = function () { if (!done) { done = true; doc.classList.add('is-ready'); } };
    if (isStatic || !document.fonts || !document.fonts.ready) { go(); return; }
    document.fonts.ready.then(go, go);
    window.setTimeout(go, 900);
  })();

  /* ----------------------------------------------------------------------- statement */
  /* The words of the statement turn from grey to ink as the reader scrolls through it. */
  var scrub = $('[data-scrub]');
  var words = [];
  var lit = 0;
  if (scrub && !isStatic && !reduce) {
    var walker = document.createTreeWalker(scrub, NodeFilter.SHOW_TEXT, null);
    var textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        var w = document.createElement('span');
        w.className = 'w';
        w.textContent = part;
        frag.appendChild(w);
        words.push(w);
      });
      node.parentNode.replaceChild(frag, node);
    });
    scrub.classList.add('scrub-on');
  }
  function paintStatement() {
    if (!words.length) return;
    var r = scrub.getBoundingClientRect();
    var vh = window.innerHeight;
    var from = vh * 0.84;                  /* the first word turns when the top of the block is here */
    var to = vh * 0.46;                    /* the last one when its bottom is here */
    var p = clamp((from - r.top) / (r.height + from - to), 0, 1);
    var n = Math.round(p * words.length);
    if (n === lit) return;
    for (var i = Math.min(n, lit); i < Math.max(n, lit); i++) words[i].classList.toggle('is-lit', i < n);
    lit = n;
  }

  /* ------------------------------------------------------ wall of the first screen */
  /* The wall plays while it can be seen and rests once the sheet has covered it. Each clip starts at the
     moment of its poster picture, so the poster turns into the moving picture without a jump. */
  var hero = $('.hero');
  var frame = $('.hero__frame');
  var wallVideos = $$('[data-wall] video');
  var wallCovered = false;
  function syncWall() {
    var want = !wallCovered && !document.hidden && !reduce;
    wallVideos.forEach(function (v) {
      if (!v.offsetParent) return;                         /* a tile that this width does not show */
      if (want) {
        if (!v.getAttribute('src')) {
          var start = parseFloat(v.getAttribute('data-start')) || 0;
          if (start) {
            v.addEventListener('loadedmetadata', function () {
              try { v.currentTime = Math.min(start, Math.max(0, v.duration - 1)); } catch (e) { /* stays at 0 */ }
            }, { once: true });
          }
          v.preload = 'auto';
          v.src = v.getAttribute('data-src');
        }
        tryPlay(v);
      } else if (!v.paused) {
        v.pause();
      }
    });
  }

  /* ------------------------------------------------------------------ closing screen */
  /* The closing screen is pinned under the sheet only when the whole of it fits in the window; otherwise it
     simply follows the sheet. Its title is set to the full width of the text column. */
  var sheet = $('[data-sheet]');
  var outro = $('[data-outro]');
  var outroFrame = outro ? $('.outro__frame', outro) : null;
  function fitOutro() {
    if (!outro) return;
    var title = $('.outro__title', outro);
    var inner = title ? $('.mask__in', title) : null;
    if (inner) {
      title.style.fontSize = '';
      var room = title.clientWidth;
      var size = parseFloat(window.getComputedStyle(title).fontSize) || 0;
      var width = inner.offsetWidth;
      if (room && size && width) {
        /* the last letter carries its negative spacing, so the words may be this much wider than measured */
        var fitted = size * room / (width + 0.03 * size);
        title.style.fontSize = clamp(fitted, 30, 260).toFixed(2) + 'px';
      }
    }
    doc.classList.toggle('has-reveal', !isStatic && outro.offsetHeight <= window.innerHeight - 16);
  }
  if (outro) {
    outro.addEventListener('focusin', function (e) {
      /* a control reached with the keyboard must not stay behind the sheet */
      var t = e.target;
      if (!doc.classList.contains('has-reveal') || !t.matches || !t.matches(':focus-visible')) return;
      var end = doc.scrollHeight - window.innerHeight;
      if ((window.scrollY || 0) < end - 2) { if (lenis) lenis.scrollTo(end, { immediate: true }); else window.scrollTo(0, end); }
    });
    if (isStatic) outro.classList.add('is-in');
  }

  /* ------------------------------------------------- scroll: progress, nav, section mark */
  var progress = $('[data-progress]');
  var nav = $('[data-nav]');
  var darkScreens = $$('.cinema');           /* the bar turns to dark glass while it lies over one of these */
  var spyLinks = $$('[data-spy]');
  var spySections = spyLinks.map(function (a) { return document.getElementById(a.getAttribute('data-spy')); });
  var scrollQueued = false;

  function onScroll() {
    scrollQueued = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight;
    var max = doc.scrollHeight - vh;
    if (progress) progress.style.width = (max > 0 ? Math.min(1, y / max) * 100 : 0).toFixed(2) + '%';

    var heroH = hero ? hero.offsetHeight : 0;
    if (frame && heroH && !reduce) frame.style.setProperty('--hp', clamp(y / heroH, 0, 1).toFixed(3));
    var covered = heroH > 0 && y >= heroH - 1;
    if (covered !== wallCovered) { wallCovered = covered; syncWall(); }

    var box = sheet ? sheet.getBoundingClientRect() : null;
    if (nav && box) {
      var stuck = box.top <= 0.5;
      var mid = nav.offsetHeight / 2;
      var overDark = false;
      for (var d = 0; stuck && d < darkScreens.length; d++) {
        var dr = darkScreens[d].getBoundingClientRect();
        if (dr.top <= mid && dr.bottom >= mid) overDark = true;
      }
      nav.classList.toggle('is-stuck', stuck);
      nav.classList.toggle('is-dark', overDark);
    }
    if (outro && box) {
      var shown = clamp((vh - box.bottom) / (outro.offsetHeight || 1), 0, 1);    /* part of the closing screen in view */
      if (outroFrame && !reduce) outroFrame.style.setProperty('--fp', shown.toFixed(3));
      if (shown > 0.42) outro.classList.add('is-in');
    }

    var line = vh * 0.38;
    var current = -1;
    for (var i = 0; i < spySections.length; i++) {
      if (spySections[i] && spySections[i].getBoundingClientRect().top <= line) current = i;
    }
    if (max > 0 && y >= max - 2) current = spySections.length - 1;
    spyLinks.forEach(function (a, k) {
      var on = k === current;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });

    paintStatement();
  }
  function queueScroll() { if (!scrollQueued) { scrollQueued = true; window.requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', function () { fitOutro(); queueScroll(); syncWall(); });
  window.addEventListener('load', function () { fitOutro(); queueScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitOutro(); queueScroll(); });
  fitOutro();
  onScroll();
  syncWall();

  /* -------------------------------------------------------------------------- reveal */
  var revealEls = $$('[data-reveal]');
  if (isStatic || reduce || !hasIO) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); revealer.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { revealer.observe(el); });
  }

  /* ----------------------------------------------------------------- counted numbers */
  /* A number of the figures row runs up to its value when it comes into view. The value in the page is the
     final one, so nothing depends on the script. */
  var counters = $$('[data-count]');
  if (counters.length && hasIO && !isStatic && !reduce) {
    var runCount = function (el) {
      var last = el.textContent;
      var target = parseFloat(el.getAttribute('data-count'));
      if (!isFinite(target)) return;
      var grouped = last.indexOf(',') >= 0;
      var span = 1100 + Math.min(900, String(Math.round(target)).length * 150);
      var t0 = 0;
      var step = function (t) {
        if (!t0) t0 = t;
        var k = Math.min(1, (t - t0) / span);
        var v = Math.round(target * (1 - Math.pow(1 - k, 4)));
        el.textContent = k < 1 ? (grouped ? v.toLocaleString('en-US') : String(v)) : last;
        if (k < 1) window.requestAnimationFrame(step);
      };
      el.textContent = '0';
      window.requestAnimationFrame(step);
    };
    var counter = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { counter.unobserve(e.target); runCount(e.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.5 });
    counters.forEach(function (el) { counter.observe(el); });
  }

  /* --------------------------------------------------------------------- video tiles */
  /* A tile loads its file when it comes near the viewport, plays while it is on screen and stops when it
     leaves. A click (or Enter / Space) holds it; the next click releases it. */
  var clips = $$('[data-clip]').map(function (media) {
    return {
      media: media,
      video: $('video', media),
      bar: $('.clip__bar i', media),
      loaded: false,
      inView: false,
      held: reduce,          /* with reduced motion nothing starts by itself */
      onTime: null
    };
  });
  var clipOf = function (media) { for (var i = 0; i < clips.length; i++) if (clips[i].media === media) return clips[i]; return null; };

  function loadClip(c) {
    if (c.loaded || !c.video) return;
    c.loaded = true;
    c.video.preload = 'metadata';
    c.video.src = c.video.getAttribute('data-src');
  }
  function syncClip(c) {
    if (!c.video) return;
    var want = c.inView && !c.held && !document.hidden;
    if (want) {
      loadClip(c);
      tryPlay(c.video, function () { c.held = true; c.media.classList.add('is-paused'); });
    } else if (!c.video.paused) {
      c.video.pause();
    }
    c.media.classList.toggle('is-paused', c.held);
  }
  function paintClip(c) {
    var v = c.video;
    if (!v || !v.duration) return;
    var f = Math.min(1, v.currentTime / v.duration);
    if (c.bar) c.bar.style.width = (f * 100).toFixed(2) + '%';
    if (c.onTime) c.onTime(f);
  }

  var rafId = 0;
  function tick() {
    var running = false;
    for (var i = 0; i < clips.length; i++) {
      var v = clips[i].video;
      if (v && !v.paused && !v.ended) { running = true; paintClip(clips[i]); }
    }
    rafId = running ? window.requestAnimationFrame(tick) : 0;
  }
  function kick() { if (!rafId) rafId = window.requestAnimationFrame(tick); }

  clips.forEach(function (c) {
    if (!c.video) return;
    c.video.addEventListener('playing', kick);
    c.video.addEventListener('seeked', function () { paintClip(c); });
    c.media.addEventListener('click', function () {
      c.held = !c.held;
      if (!c.held) c.inView = true;
      syncClip(c);
    });
    c.media.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); c.media.click(); }
    });
    c.media.classList.toggle('is-paused', c.held);
  });

  if (hasIO) {
    var nearIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var c = clipOf(e.target);
        if (c) loadClip(c);
        nearIO.unobserve(e.target);
      });
    }, { rootMargin: '700px 0px' });
    var seenIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var c = clipOf(e.target);
        if (!c) return;
        c.inView = e.isIntersecting && e.intersectionRatio >= 0.3;
        syncClip(c);
      });
    }, { threshold: [0, 0.3, 0.6] });
    clips.forEach(function (c) { nearIO.observe(c.media); seenIO.observe(c.media); });
  } else {
    clips.forEach(function (c) { c.held = true; c.media.classList.add('is-paused'); });
  }

  document.addEventListener('visibilitychange', function () {
    clips.forEach(syncClip);
    syncWall();
  });

  /* ----------------------------------------------------------------------- stage bar */
  /* data-bounds holds the stage boundaries in seconds of the recording; the clip is the same take at a
     constant speed, so each boundary is the same fraction of the clip. */
  $$('[data-stages]').forEach(function (barEl) {
    var c = clipOf(document.getElementById(barEl.getAttribute('data-stages')));
    if (!c) return;
    var bounds = barEl.getAttribute('data-bounds').split(',').map(Number);
    var total = bounds[bounds.length - 1];
    var cut = bounds.map(function (t) { return t / total; });
    var stages = $$('.stage', barEl);
    var fills = stages.map(function (s) { return $('.stage__fill', s); });

    function paint(f) {
      for (var i = 0; i < stages.length; i++) {
        var a = cut[i], z = cut[i + 1];
        var active = f >= a && f < z;
        var done = f >= z;
        stages[i].classList.toggle('is-active', active);
        stages[i].classList.toggle('is-done', done);
        if (active) stages[i].setAttribute('aria-current', 'step'); else stages[i].removeAttribute('aria-current');
        if (fills[i]) fills[i].style.width = (done ? 100 : active ? (f - a) / (z - a) * 100 : 0).toFixed(2) + '%';
      }
    }
    c.onTime = paint;

    stages.forEach(function (s, i) {
      var name = $('.stage__name', s);
      s.setAttribute('aria-label', 'Stage ' + (i + 1) + (name ? ', ' + name.textContent : '') + '. Jump to this stage of the video');
      s.addEventListener('click', function () {
        var v = c.video;
        loadClip(c);
        var go = function () {
          v.currentTime = Math.min(Math.max(0, v.duration - 0.05), cut[i] * v.duration + 0.03);
          paint(cut[i] + 1e-6);
          c.held = false; c.inView = true;
          syncClip(c);
        };
        if (v.readyState >= 1 && v.duration) go();
        else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'auto'; v.load(); }
      });
    });
  });

  /* ------------------------------------------------------------------ figure lightbox */
  var box = $('[data-lightbox]');
  if (box) {
    var boxImg = null;                 // made on the first opening: an img without a source is not valid markup
    var opener = null;
    var closeBox = function () {
      if (!box.classList.contains('is-open')) return;
      box.classList.remove('is-open');
      box.setAttribute('aria-hidden', 'true');
      doc.style.overflow = '';
      document.body.style.paddingRight = '';
      if (lenis) lenis.start();
      if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) { opener.focus(); } }
      opener = null;
    };
    var openBox = function (src, alt, from) {
      opener = from || null;
      if (!boxImg) { boxImg = document.createElement('img'); box.appendChild(boxImg); }
      boxImg.alt = alt || '';
      boxImg.src = src;
      var bar = window.innerWidth - doc.clientWidth;
      if (bar > 0) document.body.style.paddingRight = bar + 'px';
      doc.style.overflow = 'hidden';
      if (lenis) lenis.stop();
      box.classList.add('is-open');
      box.setAttribute('aria-hidden', 'false');
      box.scrollLeft = 0; box.scrollTop = 0;
      try { box.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
    };
    box.setAttribute('tabindex', '-1');
    box.setAttribute('data-lenis-prevent', '');
    $$('[data-zoom]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var img = $('img', btn.parentNode);
        openBox(btn.getAttribute('data-zoom'), img ? img.alt : '', btn);
      });
    });
    box.addEventListener('click', closeBox);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Esc') closeBox(); });
  }

  /* --------------------------------------------------------------------- BibTeX copy */
  $$('[data-copy]').forEach(function (btn) {
    var label = btn.textContent;
    var timer = 0;
    btn.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', function () {
      var src = $(btn.getAttribute('data-copy'));
      if (!src) return;
      var text = src.textContent.replace(/\s+$/, '') + '\n';
      var done = function () {
        btn.textContent = 'Copied';
        btn.classList.add('is-done');
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { btn.textContent = label; btn.classList.remove('is-done'); }, 1600);
      };
      var byHand = function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        if (ok) done();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, byHand);
      else byHand();
    });
  });

  /* ----------------------------------------------------------------- damped scrolling */
  /* Only with a mouse or trackpad: touch screens keep the scrolling of their system. */
  function initLenis() {
    if (reduce || isStatic || typeof window.Lenis === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    try { lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true }); } catch (e) { lenis = null; return; }
    var step = function (t) { lenis.raf(t); window.requestAnimationFrame(step); };
    window.requestAnimationFrame(step);
    $$('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      if (!id) return;
      a.addEventListener('click', function (e) {
        var el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        var top = id === 'top';
        var dock = id === 'idea';             /* the sheet itself: it docks at the top of the window */
        lenis.scrollTo(top ? 0 : el, {
          offset: top || dock ? 0 : -((nav ? nav.offsetHeight : 0) + 16),
          duration: 1.25,
          easing: function (t) { return 1 - Math.pow(1 - t, 3); }
        });
        try { window.history.replaceState(null, '', '#' + id); } catch (err) { /* file: pages */ }
      });
    });
  }
  if (document.readyState === 'complete') initLenis(); else window.addEventListener('load', initLenis);
})();
