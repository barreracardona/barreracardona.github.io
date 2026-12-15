/* ==========================================================================
   Tufte Monograph Engine: Unified Margin Layout & Theme Control
   ========================================================================== */

(function () {
  'use strict';

  const CONFIG = {
    mediaQuery: '(min-width: 1181px)',
    marginGap: 16,        // Vertical gap between margin items and figures (px)
    alignToAnchor: true,  // Align each sidenote with the line holding its number
    anchorOffset: -3      // Fine-tune (px) of that alignment; negative = higher
  };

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

  function resolveMarginTrack() {
    const isDesktop = window.matchMedia(CONFIG.mediaQuery).matches;
    const container = getProseContainer();
    if (!container) return;

    const marginItems = Array.from(document.querySelectorAll(
      '.sidenote, .marginnote, .entry-metadata, .entry-toc, ' +
      'div.epigraph.epigraph-margin > blockquote, figure.figure-margin, ' +
      'figure.figure-full figcaption.caption-margin'
    ));

    const obstacles = Array.from(document.querySelectorAll(
      'figure.figure-main-margin, figure.figure-full, ' +
      '.table-container.table-full, .entry-abbreviations, ' +
      '.entry-bibliography, .site-footer'
    ));

    marginItems.forEach(item => { item.style.transform = ''; });
    obstacles.forEach(obs => { obs.style.marginTop = ''; });

    if (!isDesktop) return;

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

    const currentTheme = localStorage.getItem('tufte-theme') || 'auto';

    function updateActiveState(activeTheme) {
      buttons.forEach(btn => {
        const isMatch = btn.getAttribute('data-set-theme') === activeTheme;
        btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      });
    }

    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-set-theme');
        if (theme === 'auto') {
          document.documentElement.removeAttribute('data-theme');
          localStorage.removeItem('tufte-theme');
        } else {
          document.documentElement.setAttribute('data-theme', theme);
          localStorage.setItem('tufte-theme', theme);
        }
        updateActiveState(theme);
      });
    });

    updateActiveState(currentTheme);
  }

  // ------------------------------------------------------------------------
  // 3. Lifecycle Controllers & Observers
  // ------------------------------------------------------------------------
  let resizeTimer;
  function debouncedLayout() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resolveMarginTrack, 20);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeSwitcher();
    resolveMarginTrack();
  });

  window.addEventListener('load', resolveMarginTrack);
  window.addEventListener('resize', debouncedLayout);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resolveMarginTrack);
  }

  document.querySelectorAll('img').forEach(img => {
    if (!img.complete) {
      img.addEventListener('load', resolveMarginTrack);
    }
  });
})();