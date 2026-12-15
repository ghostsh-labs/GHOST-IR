/**
 * GHOST//IR — Display scale & font profile preferences
 * Drives --ui-scale on <html> so rem-based typography & spacing scale cleanly.
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var SCALE_KEY = 'ghost_ir_scale_v6';
  var FONT_KEY = 'ghost_ir_font_v6';
  var MIN = 0.85, MAX = 1.3, STEP = 0.05;

  var PROFILES = {
    site: {
      label: 'Site Default (Inter + Mono)',
      heading: "'Inter', system-ui, sans-serif",
      mono: "'JetBrains Mono', monospace"
    },
    mono: {
      label: 'Terminal Mono (JetBrains)',
      heading: "'JetBrains Mono', monospace",
      mono: "'JetBrains Mono', monospace"
    }
  };

  var currentScale = 1;
  var currentFont = 'site';
  var popoverOpen = false;

  function roundScale(v) {
    v = Math.round(Math.min(MAX, Math.max(MIN, v)) / STEP) * STEP;
    return Math.round(v * 100) / 100;
  }

  function applyScale(v, opts) {
    opts = opts || {};
    v = roundScale(v);
    currentScale = v;
    document.documentElement.style.setProperty('--ui-scale', String(v));

    var label = document.getElementById('scale-val');
    var range = document.getElementById('scale-range');
    if (label) label.textContent = Math.round(v * 100) + '%';
    if (range && !opts.skipRange) range.value = String(v);

    document.querySelectorAll('[data-scale-preset]').forEach(function(btn) {
      var active = Math.abs(parseFloat(btn.dataset.scalePreset) - v) < 0.005;
      btn.classList.toggle('active', active);
    });

    try { localStorage.setItem(SCALE_KEY, String(v)); } catch (e) {}
    if (typeof GHOST.rerequestCanvas === 'function') {
      setTimeout(function() { GHOST.rerequestCanvas(); }, 20);
    }
  }

  function applyFont(profile, opts) {
    opts = opts || {};
    if (!PROFILES[profile]) profile = 'site';
    currentFont = profile;
    document.documentElement.dataset.font = profile;
    var sel = document.getElementById('font-profile');
    if (sel && !opts.skipSelect) sel.value = profile;
    try { localStorage.setItem(FONT_KEY, profile); } catch (e) {}
    if (typeof GHOST.rerequestCanvas === 'function') {
      setTimeout(function() { GHOST.rerequestCanvas(); }, 20);
    }
  }

  GHOST.getDisplayFonts = function() {
    var p = PROFILES[currentFont] || PROFILES.site;
    return { mono: p.mono, heading: p.heading, profile: currentFont };
  };

  GHOST.getDisplayScale = function() {
    return currentScale;
  };

  function togglePopover(force) {
    var pop = document.getElementById('display-popover');
    var btn = document.getElementById('display-toggle');
    if (!pop) return;
    popoverOpen = typeof force === 'boolean' ? force : !popoverOpen;
    pop.hidden = !popoverOpen;
    if (btn) btn.classList.toggle('active', popoverOpen);
  }

  GHOST.initDisplayPanel = function() {
    var toggle = document.getElementById('display-toggle');
    var pop = document.getElementById('display-popover');
    var range = document.getElementById('scale-range');
    var reset = document.getElementById('scale-reset');
    var fontSel = document.getElementById('font-profile');
    if (!toggle || !pop) return;

    toggle.onclick = function(e) {
      e.stopPropagation();
      togglePopover();
    };

    document.addEventListener('click', function(e) {
      if (!popoverOpen) return;
      if (e.target.closest('#display-panel')) return;
      togglePopover(false);
    });

    document.querySelectorAll('[data-scale-preset]').forEach(function(btn) {
      btn.onclick = function() { applyScale(parseFloat(btn.dataset.scalePreset)); };
    });

    if (range) {
      range.oninput = function() { applyScale(parseFloat(range.value), { skipRange: true }); };
    }
    if (reset) {
      reset.onclick = function() { applyScale(1); applyFont('site'); };
    }
    if (fontSel) {
      fontSel.innerHTML = Object.keys(PROFILES).map(function(id) {
        return '<option value="' + id + '">' + PROFILES[id].label + '</option>';
      }).join('');
      fontSel.onchange = function() { applyFont(fontSel.value); };
    }

    document.addEventListener('keydown', function(e) {
      if (e.ctrlKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        applyScale(currentScale + STEP);
      }
      if (e.ctrlKey && e.key === '-') {
        e.preventDefault();
        applyScale(currentScale - STEP);
      }
    });

    var savedScale = 1, savedFont = 'site';
    try {
      var s = parseFloat(localStorage.getItem(SCALE_KEY));
      if (!isNaN(s) && s >= MIN && s <= MAX) savedScale = s;
      var f = localStorage.getItem(FONT_KEY);
      if (f && PROFILES[f]) savedFont = f;
    } catch (e) {}

    applyFont(savedFont, { skipSelect: true });
    if (fontSel) fontSel.value = savedFont;
    applyScale(savedScale);
  };
})();
