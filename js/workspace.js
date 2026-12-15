/**
 * GHOST//IR — Workspace Coordinator
 * Manages active case lifecycle, left-rail navigation, top header, badges, and global hotkeys.
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var RAIL_KEY = 'ghost_ir_rail_collapsed';
  GHOST.activeView = 'canvas';

  function S() { return GHOST.workspaceState; }

  GHOST.isTypingTarget = function(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  };

  function statusClass(st) {
    var v = (st || 'OPEN').toUpperCase();
    if (v === 'CLOSED') return 'status-closed';
    if (v === 'CONTAINED') return 'status-contained';
    if (v === 'IN PROGRESS') return 'status-in-progress';
    return 'status-open';
  }

  GHOST.saveActiveCase = function() {
    var st = S();
    if (!st || !GHOST.currentCaseId) return;
    var el = document.getElementById('save-status');
    try {
      GHOST.saveCase(GHOST.currentCaseId, st);
      if (el) el.textContent = 'SAVED';
    } catch (e) {
      if (el) el.textContent = 'ERROR';
    }
    GHOST.updateRailBadges();
  };

  GHOST.updateCaseHeader = function() {
    var st = S();
    if (!st || !st.meta) return;
    var m = st.meta;
    var titleEl = document.getElementById('cb-case');
    var idEl = document.getElementById('cb-case-id');
    var analystEl = document.getElementById('cb-analyst');
    var classEl = document.getElementById('cb-class');
    var statusEl = document.getElementById('cb-status');

    if (titleEl) titleEl.textContent = m.title || m.caseId || 'Untitled Case';
    if (idEl) idEl.textContent = m.caseId || '—';
    if (analystEl) analystEl.textContent = m.analyst || 'Unassigned';
    if (classEl) classEl.textContent = m.classification || 'UNCLASSIFIED';
    if (statusEl) {
      statusEl.textContent = m.status || 'OPEN';
      statusEl.className = 'status-badge ' + statusClass(m.status);
    }
    document.title = (m.caseId || 'Case') + ' — GHOST//IR';
  };

  GHOST.updateRailBadges = function() {
    var st = S();
    if (!st) return;
    var evCount = 0;
    (st.devices || []).forEach(function(d) { evCount += (d.events || []).length; });
    var set = function(id, val) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    set('badge-tl', evCount);
    set('badge-dev', (st.devices || []).length);
    set('badge-ioc', (st.iocs || []).length);
    set('badge-accounts', (st.accounts || []).length);
    set('badge-theory', (st.theories || []).length);
  };

  GHOST.refreshAllViews = function() {
    if (!S()) return;
    GHOST.updateCaseHeader();
    GHOST.updateRailBadges();
    if (GHOST.renderCanvas) GHOST.renderCanvas();
    if (GHOST.renderTimelineView) GHOST.renderTimelineView();
    if (GHOST.renderDevView) GHOST.renderDevView();
    if (GHOST.renderIOCView) GHOST.renderIOCView();
    if (GHOST.renderAccountsView) GHOST.renderAccountsView();
    if (GHOST.renderOpsView) GHOST.renderOpsView();
    if (GHOST.renderTheoriesView) GHOST.renderTheoriesView();
    if (GHOST.renderReportView) GHOST.renderReportView();
  };

  GHOST.switchView = function(viewId) {
    GHOST.activeView = viewId;
    document.querySelectorAll('.rail-item[data-view]').forEach(function(b) {
      b.classList.toggle('active', b.getAttribute('data-view') === viewId);
    });
    document.querySelectorAll('.ws-views > .view').forEach(function(v) {
      v.classList.toggle('active', v.id === 'view-' + viewId);
    });

    if (viewId === 'canvas' && GHOST.rerequestCanvas) {
      requestAnimationFrame(function() { GHOST.rerequestCanvas(); });
    } else if (viewId === 'tl' && GHOST.renderTimelineView) {
      GHOST.renderTimelineView();
    } else if (viewId === 'dev' && GHOST.renderDevView) {
      GHOST.renderDevView();
    } else if (viewId === 'ioc' && GHOST.renderIOCView) {
      GHOST.renderIOCView();
    } else if (viewId === 'accounts' && GHOST.renderAccountsView) {
      GHOST.renderAccountsView();
    } else if (viewId === 'ops' && GHOST.renderOpsView) {
      GHOST.renderOpsView();
    } else if (viewId === 'theory' && GHOST.renderTheoriesView) {
      GHOST.renderTheoriesView();
    } else if (viewId === 'report' && GHOST.renderReportView) {
      GHOST.renderReportView();
    }
  };

  GHOST.commitScreenshot = function(opts) {
    var st = S();
    if (!st || !opts || !opts.text) return;
    var dev = null;
    if (opts.newDevName) {
      dev = st.devices.find(function(d) { return d.name.toLowerCase() === opts.newDevName.toLowerCase(); });
      if (!dev) {
        dev = { id: GHOST.genId(), name: opts.newDevName, type: 'workstation', scope: 'suspected', x: 0, y: 0, events: [] };
        st.devices.push(dev);
      }
    } else if (opts.devId) {
      dev = st.devices.find(function(d) { return d.id === opts.devId; });
    }
    if (!dev) {
      dev = st.devices[0] || { id: GHOST.genId(), name: 'HOST-01', type: 'workstation', scope: 'suspected', x: 0, y: 0, events: [] };
      if (!st.devices.length) st.devices.push(dev);
    }
    var evs = GHOST.parseText(opts.text);
    if (evs.length) dev.events.push.apply(dev.events, evs);
    var found = GHOST.extractIOCs(opts.text, st.iocs, { files: true, emails: true });
    st.iocs.push.apply(st.iocs, found);
    found.forEach(function(ioc) { if (GHOST.autoLinkIOC) GHOST.autoLinkIOC(ioc, evs); });
    st.selDev = dev.id;
    GHOST.saveActiveCase();
    GHOST.refreshAllViews();
    GHOST.toast('+' + evs.length + ' event(s), +' + found.length + ' IOC(s) → ' + dev.name, 'ok');
  };

  GHOST.flushCurrentCase = function() {
    if (GHOST.currentCaseId && GHOST.workspaceState) {
      try { GHOST.saveCase(GHOST.currentCaseId, GHOST.workspaceState); } catch (e) {}
    }
  };

  GHOST.openCase = function(caseId) {
    GHOST.flushCurrentCase();
    var state = GHOST.loadCase(caseId);
    if (!state) { GHOST.toast('Case not found', 'err'); return; }
    if (GHOST.normalizeCaseState) GHOST.normalizeCaseState(state);

    GHOST.currentCaseId = caseId;
    GHOST.workspaceState = state;
    var index = GHOST.getIndex();
    index.activeCaseId = caseId;
    GHOST.setIndex(index);

    if (GHOST.resetCanvasEphemeral) GHOST.resetCanvasEphemeral();
    if (GHOST.resetOpsEphemeral) GHOST.resetOpsEphemeral();

    document.getElementById('screen-library').classList.remove('active');
    document.getElementById('screen-workspace').classList.add('active');

    GHOST.switchView('canvas');
    GHOST.refreshAllViews();
    requestAnimationFrame(function() {
      if (GHOST.rerequestCanvas) GHOST.rerequestCanvas();
      if (GHOST.fitCanvas) GHOST.fitCanvas();
    });
  };

  GHOST.closeCase = function() {
    GHOST.flushCurrentCase();
    GHOST.currentCaseId = null;
    GHOST.workspaceState = null;
    document.title = 'GHOST//IR — Offline Incident Response Workspace';
    GHOST.showLibrary();
  };

  GHOST.wireWorkspaceShell = function() {
    // Left rail collapse state
    var rail = document.getElementById('ws-rail');
    try {
      if (localStorage.getItem(RAIL_KEY) === '1' && rail) rail.classList.add('collapsed');
    } catch (e) {}

    document.getElementById('btn-rail-toggle').onclick = function() {
      if (!rail) return;
      rail.classList.toggle('collapsed');
      try { localStorage.setItem(RAIL_KEY, rail.classList.contains('collapsed') ? '1' : '0'); } catch (e) {}
      if (GHOST.activeView === 'canvas' && GHOST.rerequestCanvas) {
        setTimeout(GHOST.rerequestCanvas, 210);
      }
    };

    // Rail navigation
    document.querySelectorAll('.rail-item[data-view]').forEach(function(btn) {
      btn.onclick = function() { GHOST.switchView(btn.getAttribute('data-view')); };
    });

    // Back to cases
    document.getElementById('btn-back-cases').onclick = GHOST.closeCase;
    document.getElementById('btn-header-cases').onclick = GHOST.closeCase;

    // Header actions
    document.getElementById('btn-case').onclick = function() { GHOST.showCaseModal(); };
    document.getElementById('btn-header-edit').onclick = function() { GHOST.showCaseModal(); };
    document.getElementById('btn-quick-event').onclick = function() { GHOST.showQuickEventModal(); };

    // Intake & OCR triggers across workspace
    ['rail-btn-intake', 'btn-intake-open', 'btn-intake-open-dev'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.onclick = function() { GHOST.openIntakeModal(); };
    });

    var openOcr = function() {
      GHOST.openScreenshotModal({ onCommit: GHOST.commitScreenshot });
    };
    document.getElementById('rail-btn-ocr').onclick = openOcr;
    GHOST.bindScreenshotHotkey(openOcr);

    // Global keyboard shortcuts when a case is open
    document.addEventListener('keydown', function(e) {
      if (!GHOST.currentCaseId) return;
      if (e.key === 'Escape') {
        var openModal = document.querySelector('.modal-ov:not([hidden])');
        if (openModal) {
          if (openModal.id === 'intake-modal') GHOST.closeIntakeModal();
          else openModal.remove();
        }
        return;
      }
      if (GHOST.isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.modal-ov:not([hidden])')) return;

      var k = e.key.toLowerCase();
      if (k === 'e') { e.preventDefault(); GHOST.showQuickEventModal(); return; }
      if (GHOST.activeView === 'canvas') {
        if (k === 'v' && GHOST.setCanvasTool) GHOST.setCanvasTool('select');
        else if (k === 'c' && GHOST.setCanvasTool) GHOST.setCanvasTool('connect');
        else if (k === 'd' && GHOST.setCanvasTool) GHOST.setCanvasTool('draw');
        else if (k === 'n' && GHOST.addCanvasNote) { e.preventDefault(); GHOST.addCanvasNote(); }
        else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          if (GHOST.deleteCanvasSelection) GHOST.deleteCanvasSelection();
        }
      }
    });

    // Global paste: images pin & auto-OCR on canvas; plain text on canvas creates note
    document.addEventListener('paste', function(e) {
      if (!GHOST.currentCaseId || GHOST.isTypingTarget(e.target)) return;
      if (document.querySelector('.modal-ov:not([hidden])')) return;
      var items = (e.clipboardData || {}).items;
      if (!items) return;
      var imgs = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) imgs.push(items[i].getAsFile());
      }
      if (imgs.length) {
        e.preventDefault();
        if (GHOST.activeView !== 'canvas') GHOST.switchView('canvas');
        if (GHOST.pinCanvasImages) GHOST.pinCanvasImages(imgs);
        return;
      }
      if (GHOST.activeView === 'canvas') {
        var txt = (e.clipboardData.getData('text/plain') || '').trim();
        if (txt && GHOST.addCanvasNote) {
          e.preventDefault();
          GHOST.addCanvasNote(txt.slice(0, 600));
          GHOST.toast('Note created from clipboard', 'ok');
        }
      }
    });
  };
})();
