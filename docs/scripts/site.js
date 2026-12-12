/* DaP project page — behaviour
   smooth scroll · nav, section spy · reveal · videos in view · the film · stages of the long task · equations ·
   success chart · figure lightbox · BibTeX copy · visits
   The page works without the two libraries from the CDN (Lenis for damped scrolling, KaTeX for the equations). */
(() => {
  'use strict';

  const root = document.documentElement;
  window.dapRan = true;   /* index.html waits four seconds for this before it shows the page as one without script */
  const isStatic = root.classList.contains('is-static');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = isStatic || reduce;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };

  /* the title page arrives once the first frame has been laid out */
  if (still) root.classList.add('is-ready');
  else requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));

  /* ---------------------------------------------------------------- smooth scroll */
  let lenis = null;
  const nav = $('.nav');
  const navH = () => (nav ? nav.offsetHeight : 64);
  function initLenis() {
    if (lenis || still || typeof Lenis === 'undefined' || !matchMedia('(pointer: fine)').matches) return;
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
    const tick = t => { lenis.raf(t); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const el = id === 'top' ? document.body : document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const y = id === 'top' ? 0 : el.getBoundingClientRect().top + scrollY - navH() + 1;
    if (lenis) lenis.scrollTo(y, { duration: 1.15, easing: t => 1 - Math.pow(1 - t, 3) });
    else scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
    history.replaceState(null, '', id === 'top' ? location.pathname + location.search : '#' + id);
  });

  /* ---------------------------------------------------------------- nav, section spy */
  const spyLinks = $$('[data-spy-for]');
  const sections = $$('[data-spy-section]');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = scrollY;
    if (nav) nav.classList.toggle('is-scrolled', y > 12);
    const probe = y + navH() + innerHeight * 0.28;
    let cur = '';
    for (const s of sections) if (s.getBoundingClientRect().top + y <= probe) cur = s.id;
    if (y + innerHeight >= document.documentElement.scrollHeight - 4 && sections.length) cur = sections[sections.length - 1].id;
    spyLinks.forEach(l => {
      const on = l.dataset.spyFor === cur;
      l.classList.toggle('is-active', on);
      if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------------------------------------------------------------- reveal */
  const revealEls = $$('[data-reveal]');
  if (still || !('IntersectionObserver' in window)) revealEls.forEach(el => el.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(el => io.observe(el));
  }

  /* ---------------------------------------------------------------- videos
     A clip loads its file when it comes near the viewport, plays while it is in view and stops when it leaves.
     A click, Enter or Space holds it (is-held shows a play mark); the next one releases it. A tile of the title
     page starts at data-start, the moment its poster shows.
     Every clip is silent and plays in the page, so a browser may start it without being asked, also where the visitor
     has asked for reduced motion: a tap holds any clip. Only ?static keeps them still. Where a browser wants a touch
     first all the same (an iPhone in Low Power Mode, some in-app browsers), the clip shows a play mark (is-blocked),
     and the visitor's next tap anywhere releases every clip of the page at once. Inside WeChat the app's own bridge
     starts them without a tap. */
  const vids = $$('video[data-src]');
  const holder = v => v.closest('[data-video]') || v.parentElement;
  const inWeChat = /MicroMessenger/i.test(navigator.userAgent || '');
  vids.forEach(v => {
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    /* in-page playback in older iOS web views and in the Android browsers built on X5 (WeChat, QQ) */
    ['webkit-playsinline', 'x5-playsinline', 'disablepictureinpicture', 'disableremoteplayback'].forEach(a => v.setAttribute(a, ''));
    v.setAttribute('x5-video-player-type', 'h5-page');
    v.setAttribute('x-webkit-airplay', 'deny');
  });
  /* On the title page the large clip comes first: the three small ones fetch their files once it shows a frame,
     or after three seconds, so that on a weak connection four files do not share what one of them needs. */
  const lead = $('.tile--main video[data-src]');
  const held = new Set();
  let leadWait = !!lead && !isStatic;
  const letGo = () => {
    if (!leadWait) return; leadWait = false;
    const list = [...held]; held.clear();
    list.forEach(v => { load(v); if (wanted(v)) play(v); });
  };
  if (leadWait) setTimeout(letGo, 3000);
  /* The poster of a clip is also laid over it as an image of its own and stays until the clip has a frame to show.
     A phone's browser drops the built-in poster once a clip is asked to play or to seek to its starting point; where
     the frames then take their time (a weak connection) or do not come (a phone that wants a touch first), the clip
     would be a black box. has-frame is set once the clip is playing and its frames are being presented, or its
     playback time is seen to advance. */
  if (!isStatic) vids.forEach(v => {   /* with ?static no clip plays and the built-in poster stays */
    const src = v.getAttribute('poster'); if (!src) return;
    const h = holder(v), im = new Image();
    im.className = 'vid__poster'; im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.decoding = 'async'; im.src = src;
    v.after(im);
    const start = parseFloat(v.dataset.start) || 0;
    let t0 = -1, done = false;
    const shown = () => {
      if (done) return; done = true;
      v.removeEventListener('timeupdate', onTime);
      h.classList.add('has-frame');
      setTimeout(() => im.remove(), 600);
      if (v === lead) letGo();
    };
    const onTime = () => {
      if (v.paused || v.seeking || v.readyState < 2) return;
      if (t0 < 0) t0 = v.currentTime; else if (Math.abs(v.currentTime - t0) > 0.2) shown();
    };
    v.addEventListener('timeupdate', onTime);
    if (v.requestVideoFrameCallback) {
      /* two frames in a row while the clip is playing: a single frame can be reported before the picture is on the
         screen, and the frame at 0 may pass before the jump to the starting point */
      let n = 0;
      const wait = () => v.requestVideoFrameCallback((now, meta) => {
        if (done) return;
        const ok = !v.paused && !v.seeking && (!start || !meta || meta.mediaTime >= start - 0.6 || v.currentTime < start - 0.6);
        n = ok ? n + 1 : 0;
        if (n >= 2) shown(); else wait();
      });
      wait();
    }
  });
  const fetchClip = v => {
    const start = parseFloat(v.dataset.start);
    if (start > 0) v.addEventListener('loadedmetadata', () => { try { v.currentTime = Math.min(start, Math.max(0, v.duration - 0.5)); } catch (e) {} }, { once: true });
    v.src = v.dataset.src; v.load();
  };
  const load = v => {
    if (!v.dataset.src || v.getAttribute('src')) return;
    if (leadWait && v !== lead && v.closest('.mosaic')) { held.add(v); return; }
    fetchClip(v);
  };
  const wanted = v => v.dataset.inview === '1' && v.dataset.userPaused !== '1';
  /* a clip that the browser refused: the mark comes after a moment, so that it does not flash where a second way
     (WeChat's bridge) starts the clip right away */
  let needTap = false, bridgeCalls = 0;
  const refused = v => {
    needTap = true;
    setTimeout(() => { if (v.paused && wanted(v)) holder(v).classList.add('is-blocked'); }, 650);
    if (inWeChat && bridgeCalls < 4) viaBridge();
  };
  /* WeChat's in-app browser runs the callbacks of its bridge with the rights of a tap; a few calls at most, so that
     a version without that right is not asked again and again */
  function viaBridge() {
    bridgeCalls++;
    const B = window.WeixinJSBridge;
    if (B && typeof B.invoke === 'function') { try { B.invoke('getNetworkType', {}, () => release(null)); } catch (e) {} }
  }
  function play(v, asked) {
    if (isStatic && !asked) return;
    if (held.has(v)) { if (!asked) return; held.delete(v); fetchClip(v); }   /* the visitor's own tap does not wait */
    v.muted = true;
    let p;
    try { p = v.play(); } catch (e) { return; }
    if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError' && v.paused) refused(v); });
  }
  /* A play() call made inside a tap lifts the browser's restriction for that clip, whether or not its file has been
     loaded. So one tap is passed on to every clip: those in view start, the others are paused again at once. */
  function release(skip) {
    needTap = false;
    vids.forEach(v => {
      if (v === skip || !v.paused) return;
      if (wanted(v)) { load(v); play(v, true); return; }
      if (v.dataset.userPaused === '1') return;
      try { const p = v.play(); if (p && p.catch) p.catch(() => {}); v.pause(); } catch (e) {}
    });
  }
  vids.forEach(v => {
    const h = holder(v);
    if (v.hasAttribute('data-eager')) load(v);
    v.addEventListener('playing', () => h.classList.remove('is-blocked', 'is-held'));
    const toggle = () => { load(v); if (v.paused) { v.dataset.userPaused = ''; play(v, true); } else { v.dataset.userPaused = '1'; v.pause(); h.classList.add('is-held'); } };
    h.addEventListener('click', toggle);
    h.tabIndex = 0; h.setAttribute('role', 'button');
    h.setAttribute('aria-label', 'Play or pause the video. ' + (v.getAttribute('aria-label') || ''));
    h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { load(en.target); near.unobserve(en.target); } }), { rootMargin: '500px 0px' });
    const seen = new IntersectionObserver(es => es.forEach(en => {
      const v = en.target;
      v.dataset.inview = (en.isIntersecting && en.intersectionRatio >= 0.12) ? '1' : '';
      if (wanted(v)) { load(v); if (!document.hidden) play(v); }
      else if (!v.paused) v.pause();
    }), { threshold: [0, 0.12, 0.6] });
    vids.forEach(v => { near.observe(v); seen.observe(v); });
  } else vids.forEach(v => { v.dataset.inview = '1'; load(v); play(v); });
  /* nothing plays in a hidden tab; on return, and when a page comes back from the browser's history, the clips in
     view start again */
  const resume = () => vids.forEach(v => { if (wanted(v) && v.paused) { load(v); play(v); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) vids.forEach(v => { if (!v.paused) v.pause(); });
    else resume();
  });
  addEventListener('pageshow', e => { if (e.persisted) resume(); });
  /* the tap that releases the clips. touchend and click are the events a phone counts as the visitor's own act
     (pointerdown is not one of them). A tap on a clip is left to that clip's own handler. */
  ['touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, e => {
    if (!needTap) return;
    const box = e.target && e.target.closest ? e.target.closest('[data-video]') : null;
    release(box ? $('video', box) : null);
  }, { capture: true, passive: true }));
  /* inside WeChat the clips are released once at the start, before the first of them is refused */
  if (inWeChat) {
    if (window.WeixinJSBridge) viaBridge();
    else document.addEventListener('WeixinJSBridgeReady', viaBridge, { once: true });
  }

  /* ---------------------------------------------------------------- the film
     The video of the paper with its music. Nothing of it is fetched before the visitor starts it: a click on the
     picture, or on a chapter, which starts it there. A wide window gets the 1080p file, a phone (or a browser that
     asks to save data) the 720p one. With a mouse the page draws its own controls on the picture; a touch screen
     keeps the browser's, which also know its full screen. While the film plays, the page around it is dark; it
     comes back when the film is held or ends, or when the visitor scrolls on, which also holds the film. */
  $$('[data-film]').forEach(fig => {
    const stage = $('[data-film-stage]', fig), v = stage && $('video', stage);
    if (!v) return;
    const playBtn = $('[data-film-play]', fig), list = $('[data-film-chapters]', fig);
    const seek = $('[data-film-seek]', fig), track = $('.film__track', fig), fill = $('.film__fill', fig), buf = $('.film__buf', fig), knob = $('.film__knob', fig);
    const timeEl = $('[data-film-time]', fig), toggleBtn = $('[data-film-toggle]', fig), muteBtn = $('[data-film-mute]', fig), fullBtn = $('[data-film-full]', fig);
    const bounds = list ? list.dataset.bounds.split(',').map(Number) : [0, 1];
    const total = bounds[bounds.length - 1];
    const chaps = list ? $$('.chap', list) : [], chapFill = chaps.map(c => $('.chap__bar i', c));
    const touch = matchMedia('(hover: none)').matches;
    const dur = () => (isFinite(v.duration) && v.duration > 0 ? v.duration : total);
    const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    v.controls = false; v.removeAttribute('controls');
    ['webkit-playsinline', 'x5-playsinline'].forEach(a => v.setAttribute(a, ''));
    v.setAttribute('x5-video-player-type', 'h5-page');
    stage.tabIndex = 0; stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', 'Video player');
    if (track) bounds.slice(1, -1).forEach(t => { const b = document.createElement('b'); b.style.left = (t / total * 100).toFixed(3) + '%'; track.appendChild(b); });
    chaps.forEach((c, i) => {
      const name = $('.chap__name', c);
      c.setAttribute('aria-label', (name ? name.textContent : 'Chapter ' + (i + 1)) + ', at ' + fmt(bounds[i]) + '. Play the video from here');
    });

    /* what the film shows of itself: the played part on the line and under the chapters, the time */
    let dragTo = -1;
    const paint = () => {
      const t = dragTo >= 0 ? dragTo : v.currentTime || 0, f = clamp(t / dur(), 0, 1);
      if (fill) fill.style.width = (f * 100).toFixed(3) + '%';
      if (knob) knob.style.left = (f * 100).toFixed(3) + '%';
      if (timeEl) timeEl.textContent = fmt(t);
      if (seek) { seek.setAttribute('aria-valuenow', Math.round(t)); seek.setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(dur())); }
      const begun = fig.classList.contains('is-started') && !fig.classList.contains('is-ended');
      chaps.forEach((c, i) => {
        const a = bounds[i], z = bounds[i + 1], active = begun && t >= a && t < z, done = begun && t >= z;
        c.classList.toggle('is-active', active); c.classList.toggle('is-done', done);
        if (active) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
        if (chapFill[i]) chapFill[i].style.width = (done ? 100 : active ? (t - a) / (z - a) * 100 : 0).toFixed(2) + '%';
      });
    };
    let raf = 0;
    const frame = () => { paint(); raf = (!v.paused && !v.ended) ? requestAnimationFrame(frame) : 0; };
    const loaded = () => {
      if (!buf || !v.buffered || !v.buffered.length) return;
      let end = 0;
      for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + 0.5) end = Math.max(end, v.buffered.end(i));
      buf.style.width = (clamp(end / dur(), 0, 1) * 100).toFixed(2) + '%';
    };

    /* the page goes dark around the film */
    let dim = null, seen = 1;
    const lights = on => {
      if (on && (isStatic || seen < 0.5 || document.fullscreenElement)) return;
      if (on && !dim) {
        dim = document.createElement('div'); dim.className = 'film-dim'; dim.setAttribute('aria-hidden', 'true');
        document.body.appendChild(dim);
        dim.addEventListener('click', () => v.pause());
        void dim.offsetWidth;
      }
      root.classList.toggle('is-film-on', !!on);
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => {
      seen = en.isIntersecting ? en.intersectionRatio : 0;
      if (seen < 0.5) lights(false); else if (!v.paused && !v.ended) lights(true);
      if (seen < 0.06 && !v.paused && !document.fullscreenElement && !document.webkitFullscreenElement) v.pause();
    }), { threshold: [0, 0.06, 0.5] }).observe(stage);
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('is-film-on')) v.pause(); });

    /* start, hold, jump */
    const pick = () => ((innerWidth <= 700 || (navigator.connection && navigator.connection.saveData)) && v.dataset.sd) || v.dataset.hd;
    const start = () => {
      if (!v.getAttribute('src')) { v.src = pick(); v.load(); }
      fig.classList.add('is-started'); fig.classList.remove('is-ended');
      let p;
      try { p = v.play(); } catch (e) { return; }
      /* a browser that does not let the page start it: its own controls take over */
      if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') { v.controls = true; fig.classList.add('is-native', 'has-frame'); } });
    };
    const toggle = () => { if (v.paused || v.ended) start(); else v.pause(); };
    const jump = t => {
      const go = () => { try { v.currentTime = clamp(t, 0, dur() - 0.05); } catch (e) {} paint(); };
      if (v.paused || v.ended) start();
      if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    };
    if (playBtn) playBtn.addEventListener('click', e => { e.stopPropagation(); start(); });
    chaps.forEach((c, i) => c.addEventListener('click', () => jump(bounds[i] + (i ? 0.02 : 0))));

    v.addEventListener('playing', () => {
      fig.classList.add('is-playing', 'has-frame'); fig.classList.remove('is-ended');
      if (playBtn) playBtn.tabIndex = -1;
      if (touch && !fig.classList.contains('is-native')) { v.controls = true; fig.classList.add('is-native'); }
      lights(true); wake();
      if (!raf) raf = requestAnimationFrame(frame);
    });
    v.addEventListener('pause', () => { fig.classList.remove('is-playing', 'is-idle'); lights(false); paint(); });
    v.addEventListener('ended', () => {
      /* back to the opening shot and the play mark */
      fig.classList.remove('is-playing', 'has-frame', 'is-idle'); fig.classList.add('is-ended');
      if (playBtn) playBtn.tabIndex = 0;
      if (fig.classList.contains('is-native')) { v.controls = false; fig.classList.remove('is-native'); }
      if (document.fullscreenElement === stage) document.exitFullscreen();
      lights(false); paint();
    });
    v.addEventListener('timeupdate', () => { if (!raf) paint(); loaded(); });
    v.addEventListener('seeked', paint);
    v.addEventListener('progress', loaded);
    v.addEventListener('loadedmetadata', paint);
    v.addEventListener('volumechange', () => {
      fig.classList.toggle('is-muted', v.muted);
      if (muteBtn) { muteBtn.setAttribute('aria-pressed', String(v.muted)); muteBtn.setAttribute('aria-label', v.muted ? 'Sound on' : 'Mute'); }
    });
    ['play', 'pause'].forEach(ev => v.addEventListener(ev, () => { if (toggleBtn) toggleBtn.setAttribute('aria-label', v.paused ? 'Play' : 'Pause'); }));

    /* the page's own controls (mouse): they come with the pointer and go after a moment of rest */
    let idle = 0;
    function wake() {
      fig.classList.remove('is-idle');
      clearTimeout(idle);
      idle = setTimeout(() => {
        const el = document.activeElement;
        let keys = false;                                         /* someone is on the controls with the keyboard */
        try { keys = !!(el && el.closest('.film__bar') && el.matches(':focus-visible')); } catch (e) {}
        if (!v.paused && dragTo < 0 && !keys) fig.classList.add('is-idle');
      }, 2400);
    }
    const full = () => {
      const cur = document.fullscreenElement || document.webkitFullscreenElement;
      if (cur) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const rq = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (rq) { try { const p = rq.call(stage); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
      else if (v.webkitEnterFullscreen) { try { v.webkitEnterFullscreen(); } catch (e) {} }
    };
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => {
      const on = (document.fullscreenElement || document.webkitFullscreenElement) === stage;
      if (fullBtn) fullBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
      if (on) lights(false); else if (!v.paused && !v.ended) lights(true);
      if (lenis) { if (on) lenis.stop(); else lenis.start(); }
    }));
    stage.addEventListener('pointermove', wake);
    stage.addEventListener('pointerleave', () => { if (!v.paused && dragTo < 0) { clearTimeout(idle); idle = setTimeout(() => fig.classList.add('is-idle'), 500); } });
    stage.addEventListener('click', e => {
      if (fig.classList.contains('is-native') || !fig.classList.contains('has-frame')) return;
      if (e.target.closest('.film__bar')) return;
      toggle(); wake();
    });
    stage.addEventListener('dblclick', e => { if (!fig.classList.contains('is-native') && !e.target.closest('.film__bar')) full(); });
    if (toggleBtn) toggleBtn.addEventListener('click', () => { toggle(); wake(); });
    if (muteBtn) muteBtn.addEventListener('click', () => { v.muted = !v.muted; wake(); });
    if (fullBtn) fullBtn.addEventListener('click', () => { full(); wake(); });
    stage.addEventListener('keydown', e => {
      if (fig.classList.contains('is-native') || !fig.classList.contains('is-started')) return;
      const onBtn = e.target.closest && e.target.closest('button');
      const k = e.key;
      if ((k === ' ' || k === 'Enter') && onBtn) return;          /* the button's own click */
      if (k === ' ' || k === 'k' || k === 'K') { e.preventDefault(); toggle(); }
      else if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); jump(clamp((v.currentTime || 0) + (k === 'ArrowRight' ? 5 : -5), 0, dur() - 0.1)); }
      else if (k === 'm' || k === 'M') v.muted = !v.muted;
      else if (k === 'f' || k === 'F') full();
      else return;
      wake();
    });
    /* the line: press and drag; the picture follows when the pointer is let go, the line at once */
    if (seek) {
      const at = e => { const r = seek.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * dur(); };
      let last = 0;
      const follow = (t, force) => { const now = performance.now(); if (force || now - last > 120) { last = now; try { v.currentTime = clamp(t, 0, dur() - 0.05); } catch (e) {} } };
      seek.addEventListener('pointerdown', e => {
        if (e.button) return;
        e.preventDefault(); seek.setPointerCapture(e.pointerId); seek.classList.add('is-drag');
        dragTo = at(e); follow(dragTo, true); paint();
      });
      seek.addEventListener('pointermove', e => { if (dragTo < 0) return; dragTo = at(e); follow(dragTo); paint(); wake(); });
      const drop = e => { if (dragTo < 0) return; follow(dragTo, true); dragTo = -1; seek.classList.remove('is-drag'); try { seek.releasePointerCapture(e.pointerId); } catch (er) {} paint(); wake(); };
      seek.addEventListener('pointerup', drop);
      seek.addEventListener('pointercancel', drop);
    }
    paint();
  });

  /* ---------------------------------------------------------------- the long task: eight stages in step with the video
     data-bounds holds the stage boundaries in seconds of the recording. The clip is the same take at a constant
     speed, so each boundary is the same fraction of the clip. A click on a stage jumps to its start. */
  $$('[data-stages]').forEach(list => {
    const box = document.getElementById(list.dataset.stages);
    const v = box ? $('video', box) : null;
    if (!v) return;
    const bounds = list.dataset.bounds.split(',').map(Number);
    const total = bounds[bounds.length - 1];
    const cut = bounds.map(t => t / total);
    const stages = $$('.stage', list);
    const fills = stages.map(s => $('.stage__bar i', s));
    const paint = f => {
      stages.forEach((s, i) => {
        const a = cut[i], z = cut[i + 1], active = f >= a && f < z, done = f >= z;
        s.classList.toggle('is-active', active);
        s.classList.toggle('is-done', done);
        if (active) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
        if (fills[i]) fills[i].style.width = (done ? 100 : active ? (f - a) / (z - a) * 100 : 0).toFixed(2) + '%';
      });
    };
    let raf = 0;
    const frame = () => {
      if (v.duration) paint(clamp(v.currentTime / v.duration, 0, 1));
      raf = (!v.paused && !v.ended) ? requestAnimationFrame(frame) : 0;
    };
    v.addEventListener('playing', () => { if (!raf) raf = requestAnimationFrame(frame); });
    v.addEventListener('seeked', () => { if (v.duration) paint(clamp(v.currentTime / v.duration, 0, 1)); });
    stages.forEach((s, i) => {
      const name = $('.stage__name', s);
      s.setAttribute('aria-label', 'Stage ' + (i + 1) + (name ? ', ' + name.textContent : '') + '. Jump to this stage of the video');
      s.addEventListener('click', () => {
        load(v);
        const go = () => {
          v.currentTime = Math.min(Math.max(0, v.duration - 0.05), cut[i] * v.duration + 0.03);
          paint(cut[i] + 1e-6);
          v.dataset.userPaused = '';
          play(v, true);
        };
        if (v.readyState >= 1 && v.duration) go();
        else { v.addEventListener('loadedmetadata', go, { once: true }); v.preload = 'auto'; }
      });
    });
    if (isStatic) paint(cut[3] + 0.4 * (cut[4] - cut[3]));
  });

  /* ---------------------------------------------------------------- equations */
  /* KaTeX (script and style sheet) loads beside the page, so a slow or unreachable CDN holds nothing up: until both
     files are there the page shows the plain forms written in the markup. index.html calls dapMath when one arrives. */
  const mathReady = () => typeof katex !== 'undefined' && root.classList.contains('has-math-css');
  function renderMath() {
    if (!mathReady()) return;
    $$('[data-katex-display]').forEach(el => { try { katex.render(el.dataset.katexDisplay, el, { displayMode: true, throwOnError: false }); } catch (e) {} });
    $$('[data-katex]').forEach(el => { try { katex.render(el.dataset.katex, el, { displayMode: false, throwOnError: false }); } catch (e) {} });
  }

  /* ---------------------------------------------------------------- success rates on the real robot
     Success rate in percent: 10 trials per method and test case, 50 per method in all (Sec. IV of the paper).
     The same numbers stand in the <noscript> table of index.html. */
  const CHARTS = {
    real: {
      aria: 'Grouped bars of the success rate on the real robot for three methods in five test cases and over all 50 trials. DaP reaches 90, 40, 90, 100 and 80 percent, and 80 percent over all trials. RAX reaches 90 percent in pick and place and 0 elsewhere, 18 percent over all trials. pi 0.5 reaches 0 percent in every case.',
      head: 'Success rate (%)',
      groups: ['Bottle 1', 'Bottle 2', 'Bottle 3', 'Pick and place', 'Salt task', 'All 50 trials'],
      methods: [
        { key: 'pi',   name: 'pi 0.5', html: 'π<sub>0.5</sub>', tex: '\\pi_{0.5}', note: 'VLA model', v: [0, 0, 0, 0, 0, 0] },
        { key: 'rax',  name: 'RAX',                             note: 'coding agent, no snippets', v: [0, 0, 0, 90, 0, 18] },
        { key: 'ours', name: 'DaP',                             note: 'ours',                    v: [90, 40, 90, 100, 80, 80] },
      ],
    },
  };
  const tip = $('[data-tip]');
  /* the tooltip stands beside the hovered group (box = its rectangle), so the group's own bars stay visible */
  const showTip = (html, box) => {
    if (!tip) return;
    if (tip.dataset.html !== html) { tip.innerHTML = html; tip.dataset.html = html; }
    tip.classList.add('is-on');
    const r = tip.getBoundingClientRect(), pad = 12;
    let tx = box.right + 10, ty = clamp(box.top + 6, navH() + 8, innerHeight - r.height - pad);
    if (tx + r.width > innerWidth - pad) tx = box.left - r.width - 10;
    if (tx < pad) { tx = clamp(box.left + box.width / 2 - r.width / 2, pad, innerWidth - r.width - pad); ty = Math.max(navH() + 8, box.top - r.height - 10); }
    tip.style.left = tx + 'px'; tip.style.top = ty + 'px';
  };
  const hideTip = () => { if (tip) tip.classList.remove('is-on'); };
  const cvar = k => 'var(--m-' + k + ')', lvar = k => 'var(--m-' + k + '-line)';
  /* pi_0.5 as the paper sets it: by KaTeX where it has loaded, otherwise a span that renderMath() fills in later */
  const label = me => !me.tex ? (me.html || me.name)
    : mathReady() ? katex.renderToString(me.tex, { throwOnError: false })
    : '<span data-katex="' + me.tex + '">' + (me.html || me.name) + '</span>';

  $$('[data-chart]').forEach(fig => {
    const D = CHARTS[fig.dataset.chart]; if (!D) return;
    const last = D.groups.length - 1;
    const plot = $('[data-chart-plot]', fig), legend = $('[data-chart-legend]', fig), tableEl = $('[data-chart-table]', fig);
    const W = 1000, H = 372, m = { l: 44, r: 6, t: 30, b: 42 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b, band = iw / D.groups.length;
    const y = v => m.t + ih - v / 100 * ih;
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': D.aria }, plot);
    /* the summary group on a quiet band */
    svgEl('rect', { x: m.l + band * last + 6, y: m.t - 18, width: band - 6, height: ih + 18, rx: 8, fill: '#F4F4F1' }, svg);
    [0, 25, 50, 75, 100].forEach(t => {
      svgEl('path', { d: 'M' + m.l + ' ' + y(t) + 'H' + (W - m.r), stroke: t === 0 ? '#CFCFC9' : '#E6E6E2', 'stroke-width': 1, 'stroke-dasharray': t === 0 ? '' : '3 4' }, svg);
      const tx = svgEl('text', { x: m.l - 10, y: y(t) + 5, 'text-anchor': 'end', class: 'ax' }, svg); tx.textContent = t;
    });
    const unit = svgEl('text', { x: m.l - 10, y: m.t - 13, 'text-anchor': 'end', class: 'ax' }, svg); unit.textContent = '%';
    const n = D.methods.length, gap = 4, pad = band * 0.17, bw = Math.min(32, (band - 2 * pad - gap * (n - 1)) / n);
    const off = (band - (n * bw + (n - 1) * gap)) / 2;
    const marks = [];
    D.groups.forEach((g, gi) => {
      const gx = m.l + band * gi;
      D.methods.forEach((me, mi) => {
        const x = gx + off + mi * (bw + gap), v = me.v[gi], y0 = y(0), y1 = Math.min(y(v), y0 - 2), r = Math.min(3.5, (y0 - y1) / 2);
        const grow = svgEl('g', { class: 'grow', style: '--bar-delay:' + (gi * 70 + mi * 28) + 'ms' }, svg);
        marks.push(svgEl('path', { class: 'bar', 'data-m': me.key, 'data-g': gi,
          d: 'M' + x + ' ' + y0 + 'V' + (y1 + r) + 'Q' + x + ' ' + y1 + ' ' + (x + r) + ' ' + y1 + 'H' + (x + bw - r) + 'Q' + (x + bw) + ' ' + y1 + ' ' + (x + bw) + ' ' + (y1 + r) + 'V' + y0 + 'Z',
          fill: cvar(me.key), stroke: lvar(me.key), 'stroke-width': 1 }, grow));
        /* every bar carries its value, so a bar of zero reads as zero */
        const t = svgEl('text', { x: x + bw / 2, y: y1 - 8, 'text-anchor': 'middle', class: 'val late' + (me.key === 'ours' ? ' val--ours' : ''), 'data-m': me.key, 'data-g': gi }, svg);
        t.textContent = v;
        marks.push(t);
      });
      const lab = svgEl('text', { x: gx + band / 2, y: H - 12, 'text-anchor': 'middle', class: 'grp' + (gi === last ? ' grp--avg' : '') }, svg); lab.textContent = g;
    });
    /* one hover and focus target per group */
    const hot = pred => { svg.classList.add('is-dim'); marks.forEach(b => b.classList.toggle('is-hot', pred(b))); };
    const cool = () => { svg.classList.remove('is-dim'); marks.forEach(b => b.classList.remove('is-hot')); hideTip(); };
    const cell = (me, gi) => me.v[gi] + '%' + (gi === last ? ', ' + (me.v[gi] / 2) + ' of 50' : ', ' + (me.v[gi] / 10) + ' of 10');
    const groupTip = gi => '<b>' + D.groups[gi] + '</b>' + D.methods.map(me =>
      '<div class="' + (me.key === 'ours' ? 'is-ours' : '') + '" style="--c:' + cvar(me.key) + ';--cl:' + lvar(me.key) + '"><i></i><em>' + label(me) + '</em><span>' + cell(me, gi) + '</span></div>').join('');
    D.groups.forEach((g, gi) => {
      const hit = svgEl('rect', { x: m.l + band * gi, y: m.t - 18, width: band, height: ih + 18 + m.b, fill: 'transparent', tabindex: 0, role: 'button',
        'aria-label': g + '. ' + D.methods.map(me => me.name + ' ' + me.v[gi] + ' percent').join(', ') }, svg);
      hit.style.outline = 'none';
      const bandBox = () => { const r = hit.getBoundingClientRect(), k = r.width / band; return { left: r.left + pad * k * 0.6, right: r.right - pad * k * 0.6, top: r.top, width: r.width - pad * k * 1.2 }; };
      hit.addEventListener('pointerenter', () => { hot(b => +b.dataset.g === gi); showTip(groupTip(gi), bandBox()); });
      hit.addEventListener('pointermove', () => showTip(groupTip(gi), bandBox()));
      hit.addEventListener('pointerleave', cool);
      hit.addEventListener('focus', () => { hot(b => +b.dataset.g === gi); showTip(groupTip(gi), bandBox()); });
      hit.addEventListener('blur', cool);
    });
    addEventListener('scroll', hideTip, { passive: true });
    /* legend: hover a method to follow it across the groups */
    D.methods.forEach(me => {
      const it = document.createElement('span');
      it.className = 'legend__item' + (me.key === 'ours' ? ' legend__item--ours' : '');
      it.style.setProperty('--c', cvar(me.key)); it.style.setProperty('--cl', lvar(me.key));
      it.innerHTML = '<i></i><span>' + label(me) + ' (' + me.note + ')</span>';
      it.addEventListener('pointerenter', () => { hot(b => b.dataset.m === me.key); legend.classList.add('is-dim'); it.classList.add('is-hot'); });
      it.addEventListener('pointerleave', () => { cool(); legend.classList.remove('is-dim'); it.classList.remove('is-hot'); });
      legend.appendChild(it);
    });
    /* a phone gets the same numbers as rows, one test case per row with its three bars under one another, so
       nothing has to be scrolled sideways (the style sheet shows the rows up to 700px and the columns above) */
    const rows = document.createElement('div');
    rows.className = 'chart__rows'; rows.setAttribute('role', 'img'); rows.setAttribute('aria-label', D.aria);
    rows.innerHTML = '<p class="crow__unit">' + D.head + '</p>' + D.groups.map((g, gi) =>
      '<div class="crow' + (gi === last ? ' crow--avg' : '') + '"><span class="crow__name">' + g + '</span><span class="crow__bars">' +
      D.methods.map((me, mi) => '<span class="cbar' + (me.key === 'ours' ? ' cbar--ours' : '') + '" style="--c:' + cvar(me.key) + ';--cl:' + lvar(me.key) +
        ';--w:' + me.v[gi] + ';--bar-delay:' + (gi * 70 + mi * 28) + 'ms"><i></i><b>' + me.v[gi] + '</b></span>').join('') +
      '</span></div>').join('');
    plot.appendChild(rows);
    /* table view of the same numbers: methods as rows, and for a phone the test cases as rows */
    let html = '<table class="tbl tbl--wide"><thead><tr><th scope="col">' + D.head + '</th>' + D.groups.map(g => '<th scope="col">' + g + '</th>').join('') + '</tr></thead><tbody>';
    D.methods.forEach(me => {
      html += '<tr' + (me.key === 'ours' ? ' class="is-ours"' : '') + '><th scope="row"><span class="tbl__sw" style="--c:' + cvar(me.key) + ';--cl:' + lvar(me.key) + '"></span>' + label(me) + '</th>' +
        me.v.map(v => '<td>' + v + '</td>').join('') + '</tr>';
    });
    html += '</tbody></table><table class="tbl tbl--tall"><thead><tr><th scope="col">' + D.head + '</th>' +
      D.methods.map(me => '<th scope="col"><span class="tbl__sw" style="--c:' + cvar(me.key) + ';--cl:' + lvar(me.key) + '"></span>' + label(me) + '</th>').join('') + '</tr></thead><tbody>';
    D.groups.forEach((g, gi) => {
      html += '<tr' + (gi === last ? ' class="is-sum"' : '') + '><th scope="row">' + g + '</th>' +
        D.methods.map(me => '<td' + (me.key === 'ours' ? ' class="is-ours"' : '') + '>' + me.v[gi] + '</td>').join('') + '</tr>';
    });
    tableEl.innerHTML = html + '</tbody></table>';
    $$('[data-chart-view]', fig).forEach(btn => btn.addEventListener('click', () => {
      const tableOn = btn.dataset.chartView === 'table';
      $$('[data-chart-view]', fig).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      plot.hidden = tableOn; legend.hidden = tableOn; tableEl.hidden = !tableOn;
    }));
  });

  /* ---------------------------------------------------------------- wide charts and tables on narrow screens
     The edge that has more to show fades out, so the cut reads as "scroll" and not as the end. */
  $$('.chart__plot, .tbl-wrap, .bib pre').forEach(el => {
    const upd = () => {
      const more = el.scrollWidth - el.clientWidth > 2;
      el.classList.toggle('can-scroll-r', more && el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
      el.classList.toggle('can-scroll-l', more && el.scrollLeft > 2);
    };
    el.addEventListener('scroll', upd, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(upd).observe(el); else addEventListener('resize', upd, { passive: true });
    upd();
  });

  /* ---------------------------------------------------------------- figure lightbox
     On a wide window the figure is shown as large as the window allows. A phone held upright is narrower than the
     figure on the page already is, so there the figure is shown about half the window high and is moved sideways with
     a finger; a tap closes it. */
  const touchOnly = matchMedia('(hover: none)').matches;
  $$('[data-zoom]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const pan = touchOnly || innerWidth <= 700;
    const lb = document.createElement('div');
    lb.className = 'lb' + (pan ? ' lb--pan' : ''); lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Enlarged figure'); lb.tabIndex = -1;
    const img = new Image(); img.src = a.getAttribute('href'); img.alt = ($('img', a) || {}).alt || '';
    const small = $('img', a);
    if (pan && small && small.getAttribute('width')) { img.width = +small.getAttribute('width'); img.height = +small.getAttribute('height'); }   /* the strip has its width before the file arrives */
    const hint = document.createElement('span'); hint.className = 'lb__hint'; hint.textContent = !pan ? 'Esc to close' : touchOnly ? 'Drag sideways. Tap to close.' : 'Scroll sideways. Click to close.';
    if (pan) { const sc = document.createElement('div'); sc.className = 'lb__scroll'; sc.appendChild(img); lb.append(sc, hint); }
    else lb.append(img, hint);
    document.body.appendChild(lb);
    if (pan) root.classList.add('has-lb');   /* the page behind does not scroll while a finger moves the figure */
    if (lenis) lenis.stop();
    requestAnimationFrame(() => lb.classList.add('is-open'));
    lb.focus({ preventScroll: true });
    const close = () => { lb.classList.remove('is-open'); root.classList.remove('has-lb'); removeEventListener('keydown', onKey); if (lenis) lenis.start(); setTimeout(() => lb.remove(), 240); a.focus({ preventScroll: true }); };
    const onKey = ev => { if (ev.key === 'Escape') close(); };
    lb.addEventListener('click', close); addEventListener('keydown', onKey);
  }));

  /* ---------------------------------------------------------------- BibTeX copy */
  $$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    const src = $(btn.dataset.copy); if (!src) return;
    const text = src.textContent.replace(/\n {12}/g, ' ');
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const r = document.createRange(); r.selectNodeContents(src); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (e2) {} s.removeAllRanges(); }
    const old = btn.textContent; btn.textContent = 'Copied'; btn.classList.add('is-copied');
    setTimeout(() => { btn.textContent = old; btn.classList.remove('is-copied'); }, 1600);
  }));

  /* ---------------------------------------------------------------- visits
     A small mark at the foot of the page (hits.sh): visits today and in total. Its picture is asked for when the
     page loads, so a visit counts whether or not it reaches the foot of the page. Only on the live site, and not
     with ?static or ?nocount, so previews and screenshots stay out of the count. */
  $$('img[data-hits]').forEach(im => {
    if (location.hostname !== 'jingliangli.com' || isStatic || /[?&]nocount\b/.test(location.search)) return;
    const box = im.closest('.footer__hits');
    im.addEventListener('load', () => { if (box) box.hidden = false; }, { once: true });
    im.src = im.dataset.hits;
  });

  /* smooth scrolling starts once the page has loaded, as before, also when its script arrives later than that */
  const startLenis = () => { if (document.readyState === 'complete') initLenis(); else addEventListener('load', initLenis, { once: true }); };
  window.dapMath = renderMath;
  window.dapScroll = startLenis;
  renderMath();
  startLenis();
})();
