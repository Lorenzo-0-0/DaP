/* DaP project page — behaviour
   smooth scroll · nav, section spy · reveal · videos in view · stages of the long task · equations ·
   success chart · figure lightbox · BibTeX copy
   The page works without the two libraries from the CDN (Lenis for damped scrolling, KaTeX for the equations). */
(() => {
  'use strict';

  const root = document.documentElement;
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
    if (still || typeof Lenis === 'undefined' || !matchMedia('(pointer: fine)').matches) return;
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
    for (const s of sections) if (s.offsetTop <= probe) cur = s.id;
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
     page starts at data-start, the moment its poster shows. */
  const vids = $$('video[data-src]');
  const holder = v => v.closest('[data-video]') || v.parentElement;
  const load = v => {
    if (!v.dataset.src || v.getAttribute('src')) return;
    const start = parseFloat(v.dataset.start);
    if (start > 0) v.addEventListener('loadedmetadata', () => { try { v.currentTime = Math.min(start, Math.max(0, v.duration - 0.5)); } catch (e) {} }, { once: true });
    v.src = v.dataset.src; v.load();
  };
  /* is-blocked shows a play mark; it is set only when the browser refuses to start a clip by itself */
  function play(v, asked) {
    if (still && !asked) return;          /* with reduced motion a clip starts only when the visitor asks */
    const p = v.play();
    if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError' && v.paused) holder(v).classList.add('is-blocked'); });
  }
  const wanted = v => v.dataset.inview === '1' && v.dataset.userPaused !== '1';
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
  /* nothing plays in a hidden tab; on return, and at the visitor's first touch or key, the clips in view start */
  const resume = () => vids.forEach(v => { if (wanted(v) && v.paused) { load(v); play(v); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) vids.forEach(v => { if (!v.paused) v.pause(); });
    else resume();
  });
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, e => { if (!(e.target.closest && e.target.closest('[data-video]'))) resume(); }, { once: true, passive: true }));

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
  function renderMath() {
    if (typeof katex === 'undefined') return;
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
  /* pi_0.5 as the paper sets it, where KaTeX has loaded */
  const label = me => (me.tex && typeof katex !== 'undefined') ? katex.renderToString(me.tex, { throwOnError: false }) : (me.html || me.name);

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
    /* table view of the same numbers */
    let html = '<table class="tbl"><thead><tr><th scope="col">' + D.head + '</th>' + D.groups.map(g => '<th scope="col">' + g + '</th>').join('') + '</tr></thead><tbody>';
    D.methods.forEach(me => {
      html += '<tr' + (me.key === 'ours' ? ' class="is-ours"' : '') + '><th scope="row"><span class="tbl__sw" style="--c:' + cvar(me.key) + ';--cl:' + lvar(me.key) + '"></span>' + label(me) + '</th>' +
        me.v.map(v => '<td>' + v + '</td>').join('') + '</tr>';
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
  $$('.chart__plot, .tbl-wrap').forEach(el => {
    const upd = () => {
      const more = el.scrollWidth - el.clientWidth > 2;
      el.classList.toggle('can-scroll-r', more && el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
      el.classList.toggle('can-scroll-l', more && el.scrollLeft > 2);
    };
    el.addEventListener('scroll', upd, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(upd).observe(el); else addEventListener('resize', upd, { passive: true });
    upd();
  });

  /* ---------------------------------------------------------------- figure lightbox */
  $$('[data-zoom]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const lb = document.createElement('div');
    lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Enlarged figure'); lb.tabIndex = -1;
    const img = new Image(); img.src = a.getAttribute('href'); img.alt = ($('img', a) || {}).alt || '';
    const hint = document.createElement('span'); hint.className = 'lb__hint'; hint.textContent = 'Esc to close';
    lb.append(img, hint); document.body.appendChild(lb);
    if (lenis) lenis.stop();
    requestAnimationFrame(() => lb.classList.add('is-open'));
    lb.focus();
    const close = () => { lb.classList.remove('is-open'); removeEventListener('keydown', onKey); if (lenis) lenis.start(); setTimeout(() => lb.remove(), 240); a.focus({ preventScroll: true }); };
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

  renderMath();
  if (document.readyState === 'complete') initLenis(); else addEventListener('load', initLenis);
})();
