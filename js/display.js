window.GHOST = window.GHOST || {};

(function() {
  var SCALE_KEY = 'ir_ghost_scale';
  var FONT_KEY = 'ir_ghost_font';
  var MIN = 0.75, MAX = 1.75, STEP = 0.05;
  var PRESETS = [
    { id: 'small', label: 'Small', value: 0.9 },
    { id: 'default', label: 'Default', value: 1 },
    { id: 'large', label: 'Large', value: 1.15 },
    { id: 'xl', label: 'XL', value: 1.3 }
  ];

  var FONT_PROFILES = {
    terminal: {
      label: 'Terminal',
      mono: "'Share Tech Mono', monospace",
      heading: "'Rajdhani', sans-serif",
      lineHeight: 1.45
    },
    readable: {
      label: 'Readable',
      mono: "'Inter', system-ui, -apple-system, sans-serif",
      heading: "'Inter', system-ui, -apple-system, sans-serif",
      lineHeight: 1.6
    },
    classic: {
      label: 'Classic',
      mono: "'IBM Plex Sans', system-ui, sans-serif",
      heading: "'IBM Plex Sans', system-ui, sans-serif",
      lineHeight: 1.55
    }
  };

  var FS_BASE = {
    '--fs-xs': 8,
    '--fs-sm': 9,
    '--fs-base': 11,
    '--fs-md': 13,
    '--fs-lg': 15,
    '--fs-xl': 18
  };

  var currentScale = 1;
  var currentFont = 'terminal';
  var popoverOpen = false;

  function roundScale(v) {
    v = Math.round(Math.min(MAX, Math.max(MIN, v)) / STEP) * STEP;
    return Math.round(v * 1000) / 1000;
  }

  function applyScale(v, opts) {
    opts = opts || {};
    v = roundScale(v);
    currentScale = v;
    var root = document.documentElement;
    root.style.setProperty('--ui-s', String(v));
    Object.keys(FS_BASE).forEach(function(token) {
      root.style.setProperty(token, (FS_BASE[token] * v) + 'px');
    });

    var label = document.getElementById('scale-val');
    var range = document.getElementById('scale-range');
    if (label) label.textContent = Math.round(v * 100) + '%';
    if (range && !opts.skipRange) range.value = String(v);

    document.querySelectorAll('[data-scale-preset]').forEach(function(btn) {
      var active = Math.abs(parseFloat(btn.dataset.scalePreset) - v) < 0.001;
      btn.classList.toggle('active', active);
    });

    try { localStorage.setItem(SCALE_KEY, String(v)); } catch (e) {}

    if (typeof resizeCV === 'function') {
      setTimeout(function() { resizeCV(); if (typeof renderCanvas === 'function') renderCanvas(); }, 20);
    }
  }

  function applyFont(profile, opts) {
    opts = opts || {};
    if (!FONT_PROFILES[profile]) profile = 'terminal';
    currentFont = profile;
    document.documentElement.dataset.font = profile;
    var p = FONT_PROFILES[profile];
    var root = document.documentElement;
    root.style.setProperty('--mono', p.mono);
    root.style.setProperty('--raj', p.heading);
    root.style.setProperty('--ui-line-height', String(p.lineHeight));

    var sel = document.getElementById('font-profile');
    if (sel && !opts.skipSelect) sel.value = profile;

    try { localStorage.setItem(FONT_KEY, profile); } catch (e) {}

    if (typeof renderCanvas === 'function') {
      setTimeout(renderCanvas, 10);
    }
  }

  GHOST.getDisplayFonts = function() {
    var p = FONT_PROFILES[currentFont] || FONT_PROFILES.terminal;
    return { mono: p.mono, heading: p.heading, profile: currentFont };
  };

  GHOST.getDisplayScale = function() {
    return currentScale;
  };

  window._applyScale = applyScale;

  function togglePopover(force) {
    var pop = document.getElementById('display-popover');
    if (!pop) return;
    popoverOpen = typeof force === 'boolean' ? force : !popoverOpen;
    pop.hidden = !popoverOpen;
    document.getElementById('display-toggle').classList.toggle('open', popoverOpen);
  }

  function initDisplayPanel() {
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

    PRESETS.forEach(function(p) {
      var btn = document.querySelector('[data-scale-preset="' + p.value + '"]');
      if (!btn) return;
      btn.textContent = p.label;
      btn.onclick = function() { applyScale(p.value); };
    });

    if (range) {
      range.min = String(MIN);
      range.max = String(MAX);
      range.step = String(STEP);
      range.oninput = function() { applyScale(parseFloat(range.value), { skipRange: true }); };
    }

    if (reset) {
      reset.onclick = function() {
        applyScale(1);
        applyFont('terminal');
      };
    }

    if (fontSel) {
      fontSel.innerHTML = Object.keys(FONT_PROFILES).map(function(id) {
        return '<option value="' + id + '">' + FONT_PROFILES[id].label + '</option>';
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

    var savedScale = 1;
    var savedFont = 'terminal';
    try {
      var storedScale = parseFloat(localStorage.getItem(SCALE_KEY));
      if (!isNaN(storedScale) && storedScale >= MIN && storedScale <= MAX) savedScale = storedScale;
      var storedFont = localStorage.getItem(FONT_KEY);
      if (storedFont && FONT_PROFILES[storedFont]) savedFont = storedFont;
    } catch (e) {}

    applyFont(savedFont, { skipSelect: true });
    if (fontSel) fontSel.value = savedFont;
    applyScale(savedScale);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDisplayPanel);
  } else {
    initDisplayPanel();
  }
})();