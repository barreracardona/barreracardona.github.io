/* ==========================================================================
   Tufte Monograph Engine: Unified Margin Layout & Theme Control
   ========================================================================== */

/* Apply the saved theme as early as possible. Load this script from <head>
   (with `defer` removed) or use the inline snippet in head-snippet.html to
   avoid a flash of the wrong theme. */
(function applyStoredTheme() {
  try {
    const t = localStorage.getItem('tufte-theme');
    if (t === 'light' || t === 'sepia' || t === 'dark') {
      document.documentElement.setAttribute('data-theme', t);
    }
  } catch (e) { /* storage blocked: stay on "auto" */ }
})();

(function () {
  'use strict';

  const CONFIG = {
    marginGap: 16,        // Vertical gap between margin items and figures (px)
    alignToAnchor: true,  // Align each sidenote with the line holding its number
    anchorOffset: -3      // Fine-tune (px) of that alignment; negative = higher
  };

  const MARGIN_SELECTOR =
    '.sidenote, .marginnote, .entry-metadata, .entry-toc, ' +
    'div.epigraph.epigraph-margin > blockquote, figure.figure-margin, ' +
    'figure.figure-full figcaption.caption-margin';

  const OBSTACLE_SELECTOR =
    'figure.figure-main-margin, figure.figure-full, ' +
    '.table-container.table-full, .entry-abbreviations, ' +
    '.entry-bibliography, .site-footer';

  function getProseContainer() {
    return document.querySelector('.text-container') ||
           document.querySelector('main') ||
           document.querySelector('article') ||
           document.body;
  }

  // ------------------------------------------------------------------------
  // 1. Margin Track Solver
  //
  //    Each note has an "ideal" top (where its anchor is). Notes keep their
  //    source order and may not overlap. Within each stretch of the margin
  //    (between full-width obstacles) we choose the tops that minimise the sum
  //    of squared distances to the ideals. Result: a cluster of crowded notes
  //    spreads both up and down around its anchors, so free space above is
  //    used instead of everything hanging below.
  //    Solved exactly with isotonic regression (pool-adjacent-violators).
  // ------------------------------------------------------------------------

  // Returns the anchor's top (relative to container) for a sidenote, or null.
  function getAnchorTop(item, containerTop) {
    if (!CONFIG.alignToAnchor || !item.classList.contains('sidenote')) return null;
    let n = item.previousElementSibling;
    while (n) {
      if (n.classList && n.classList.contains('sidenote-number')) {
        const r = n.getBoundingClientRect();
        return r.height > 0 ? r.top - containerTop + CONFIG.anchorOffset : null;
      }
      n = n.previousElementSibling;
    }
    return null;
  }

  // seg: items in source order with {ideal, height}. lo/hi: allowed vertical
  // range for the whole stack. Returns final tops and any overflow (px) that
  // does not fit between lo and hi.
  function solveSegment(seg, lo, hi) {
    const n = seg.length;
    if (!n) return { tops: [], overflow: 0 };

    // offs[i] = minimum distance from the stack's start to note i's top.
    const offs = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      offs.push(s);
      s += seg[i].height + CONFIG.marginGap;
    }

    // With z_i = top_i - offs[i], "no overlap" becomes "z non-decreasing".
    const blocks = [];
    for (let i = 0; i < n; i++) {
      blocks.push({ sum: seg[i].ideal - offs[i], w: 1, from: i, to: i });
      while (blocks.length > 1) {
        const b = blocks[blocks.length - 1];
        const a = blocks[blocks.length - 2];
        if (a.sum / a.w <= b.sum / b.w) break;
        a.sum += b.sum;
        a.w += b.w;
        a.to = b.to;
        blocks.pop();
      }
    }

    const last = n - 1;
    const maxZ = hi - seg[last].height - offs[last];
    const overflow = Math.max(0, lo - maxZ);
    const zMax = Math.max(lo, maxZ);

    const tops = new Array(n);
    for (const b of blocks) {
      const z = Math.min(Math.max(b.sum / b.w, lo), zMax);
      for (let i = b.from; i <= b.to; i++) tops[i] = z + offs[i];
    }
    return { tops, overflow };
  }

  // Removes every inline adjustment this script makes.
  function clearLayout() {
    document.querySelectorAll(MARGIN_SELECTOR).forEach(el => { el.style.transform = ''; });
    document.querySelectorAll(OBSTACLE_SELECTOR).forEach(el => { el.style.marginTop = ''; });
  }

  // ------------------------------------------------------------------------
  // 1b. Print: find what is too wide for the printed text column
  //
  //    CSS can't tell whether a formula, a table or a line of code will fit,
  //    so it is measured here, on screen. What doesn't fit gets .print-wide
  //    (text column + margin); what doesn't fit even there is also reduced
  //    through --print-fit. Only the print CSS (section 17) reads them.
  //    Limits are in rem, because print keeps the rem proportions; they are
  //    those of A4, slightly narrower than Letter.
  // ------------------------------------------------------------------------
  const PRINT_COLUMN = 30;      // rem
  const PRINT_PAGE = 50;        // rem
  const PRINT_CODE_CHARS = 66;  // characters of code that fit in the column

  function markPrintWide() {
    if (window.matchMedia && window.matchMedia('print').matches) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

    function mark(el, width) {
      el.classList.toggle('print-wide', width > PRINT_COLUMN);
      if (width > PRINT_PAGE) el.style.setProperty('--print-fit', (PRINT_PAGE / width).toFixed(3));
      else el.style.removeProperty('--print-fit');
    }

    // KaTeX can break a formula between .base boxes, never inside one.
    document.querySelectorAll('.katex-display').forEach(el => {
      const widths = Array.from(el.querySelectorAll('.base'), b => b.getBoundingClientRect().width);
      mark(el, Math.max(0, ...widths) / rem);
    });

    // An inline formula longer than a line may break; the rest stay whole.
    document.querySelectorAll('span.katex').forEach(el => {
      if (el.closest('.katex-display')) return;
      let width = 0;
      el.querySelectorAll('.base').forEach(b => { width += b.getBoundingClientRect().width; });
      el.classList.toggle('print-break', width / rem > PRINT_COLUMN);
    });

    document.querySelectorAll('.table-container').forEach(el => {
      const table = el.querySelector('table');
      if (table && !el.classList.contains('table-full')) mark(el, table.offsetWidth / rem);
    });

    document.querySelectorAll('pre').forEach(el => {
      const lines = el.textContent.replace(/\t/g, '        ').split('\n');
      el.classList.toggle('print-wide', lines.some(l => l.trimEnd().length > PRINT_CODE_CHARS));
    });
  }

  function resolveMarginTrack() {
    markPrintWide();
    const container = getProseContainer();
    if (!container) return;

    clearLayout();

    const marginItems = Array.from(document.querySelectorAll(MARGIN_SELECTOR));
    const obstacles = Array.from(document.querySelectorAll(OBSTACLE_SELECTOR));

    // The CSS decides when notes live in the margin (absolute positioning),
    // so ask the browser instead of duplicating the breakpoint here.
    // On tablet, mobile and print the notes are static, and we stop.
    if (!marginItems.length ||
        getComputedStyle(marginItems[0]).position !== 'absolute') return;

    const gap = CONFIG.marginGap;
    const containerRect = container.getBoundingClientRect();

    // Measure everything first (before touching any margin).
    const items = marginItems.map(el => {
      const rect = el.getBoundingClientRect();
      const natural = rect.top - containerRect.top;
      const anchorTop = getAnchorTop(el, containerRect.top);
      return {
        el: el,
        height: rect.height,
        natural: natural,                                // where it sits now
        ideal: anchorTop !== null ? anchorTop : natural, // where we'd like it
        base: natural,                                   // natural + obstacle shifts
        finalTop: natural
      };
    });

    const obsList = obstacles.map(obs => {
      // A figure-main-margin only occupies the margin column with its caption
      // (the image sits in the text column), so only the caption blocks notes.
      // The figure itself is still what gets pushed down on overflow.
      const blocker = obs.matches('figure.figure-main-margin')
        ? (obs.querySelector('figcaption') || obs)
        : obs;
      const rect = blocker.getBoundingClientRect();
      return {
        el: obs,
        top: rect.top - containerRect.top,
        bottom: rect.bottom - containerRect.top
      };
    }).sort((a, b) => a.top - b.top);

    // Walk the margin from top to bottom, one stretch at a time. Each stretch
    // ends at an obstacle. If its notes don't fit, the obstacle is pushed
    // down, and everything below shifts by that amount ("shift").
    let shift = 0;
    let cursor = 0;
    let lo = 0;

    function placeSegment(seg, hi) {
      seg.forEach(it => {
        it.ideal += shift;
        it.base = it.natural + shift;
      });
      const result = solveSegment(seg, lo, hi);
      seg.forEach((it, i) => { it.finalTop = result.tops[i]; });
      return result.overflow;
    }

    for (const obs of obsList) {
      const seg = [];
      while (cursor < items.length && items[cursor].ideal < obs.bottom) {
        seg.push(items[cursor++]);
      }

      const overflow = placeSegment(seg, obs.top + shift - gap);

      if (overflow > 0) {
        const currentMargin = parseFloat(getComputedStyle(obs.el).marginTop) || 0;
        obs.el.style.marginTop = `${currentMargin + overflow}px`;
        shift += overflow;
      }
      lo = obs.bottom + shift + gap;
    }

    placeSegment(items.slice(cursor), Infinity);

    // Apply GPU transforms
    items.forEach(item => {
      const deltaY = item.finalTop - item.base;
      if (Math.abs(deltaY) >= 1) {
        item.el.style.transform = `translateY(${Math.round(deltaY)}px)`;
      }
    });
  }

  // Expose resolveMarginTrack globally so KaTeX's onload callback can trigger it
  window.resolveMarginTrack = resolveMarginTrack;

  // ------------------------------------------------------------------------
  // 2. Multi-Theme Selector Control
  // ------------------------------------------------------------------------
  function initThemeSwitcher() {
    const buttons = document.querySelectorAll('[data-set-theme]');
    if (!buttons.length) return;

    function readTheme() {
      try { return localStorage.getItem('tufte-theme') || 'auto'; } catch (e) { return 'auto'; }
    }
    function saveTheme(theme) {
      try {
        if (theme === 'auto') localStorage.removeItem('tufte-theme');
        else localStorage.setItem('tufte-theme', theme);
      } catch (e) { /* storage blocked: the choice lasts for this page only */ }
    }

    const currentTheme = readTheme();

    function updateActiveState(activeTheme) {
      buttons.forEach(btn => {
        const isMatch = btn.getAttribute('data-set-theme') === activeTheme;
        btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      });
    }

    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-set-theme');
        if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', theme);
        saveTheme(theme);
        updateActiveState(theme);
      });
    });

    updateActiveState(currentTheme);
  }

  // ------------------------------------------------------------------------
  // 3. Article Actions (Imprimir · Compartir)
  //
  //    The buttons ship with `hidden` and are only revealed here, so readers
  //    without JavaScript never see controls that do nothing.
  //    Compartir opens the system share sheet where one exists (phones,
  //    Safari, Edge); otherwise it copies the link and says so.
  // ------------------------------------------------------------------------
  function initEntryActions() {
    const box = document.querySelector('.entry-actions');
    if (!box) return;

    const printBtn = box.querySelector('[data-action="print"]');
    const shareBtn = box.querySelector('[data-action="share"]');
    const status = box.querySelector('.entry-actions-status');

    // Share the published address, even when reading a local copy.
    const canonical = document.querySelector('link[rel="canonical"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const url = canonical ? canonical.href : location.href;
    const title = ogTitle ? ogTitle.content : document.title;

    let timer = 0;
    function say(message) {
      if (!status) return;
      status.textContent = message;
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 2500);
    }

    // Older browsers, or a page opened from file://, lack the Clipboard API.
    function copyWithTextarea(text) {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.remove();
      return ok;
    }

    async function copyLink() {
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch (e) {
        return copyWithTextarea(url);
      }
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const data = { title, url };
        if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
          try {
            await navigator.share(data);
            return;
          } catch (e) {
            if (e.name === 'AbortError') return; // the reader closed the sheet
            // any other failure: fall through and copy the link instead
          }
        }
        say((await copyLink()) ? 'Enlace copiado' : 'No se pudo copiar el enlace');
      });
    }

    box.hidden = false;
  }

  // ------------------------------------------------------------------------
  // 4. Lifecycle Controllers & Observers
  //
  //    One ResizeObserver watches the text column, every margin item and every
  //    obstacle. Any change in size (font swap, image load, KaTeX, zoom, window
  //    resize) schedules a single layout pass on the next animation frame.
  //    The pass is idempotent, so the observer settles after one extra round.
  // ------------------------------------------------------------------------
  let frame = 0;
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      resolveMarginTrack();
    });
  }

  function observeLayout() {
    if (!('ResizeObserver' in window)) {
      window.addEventListener('resize', schedule);
      window.addEventListener('load', schedule);
      return;
    }
    const ro = new ResizeObserver(schedule);
    const container = getProseContainer();
    if (container) ro.observe(container);
    document.querySelectorAll(MARGIN_SELECTOR + ', ' + OBSTACLE_SELECTOR)
      .forEach(el => ro.observe(el));
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeSwitcher();
    initEntryActions();
    resolveMarginTrack();
    observeLayout();
  });

  window.addEventListener('load', schedule);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(schedule);
  }

  // Printing uses its own CSS (floated notes), so drop our offsets first
  // and recompute afterwards.
  window.addEventListener('beforeprint', clearLayout);
  window.addEventListener('afterprint', schedule);
  if (window.matchMedia) {
    const printQuery = window.matchMedia('print');
    const onPrint = e => (e.matches ? clearLayout() : schedule());
    if (printQuery.addEventListener) printQuery.addEventListener('change', onPrint);
    else if (printQuery.addListener) printQuery.addListener(onPrint);
  }
})();
