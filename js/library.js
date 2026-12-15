/**
 * GHOST//IR — Case Library Screen
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var statusFilter = '';

  function statusClass(st) {
    var v = (st || 'OPEN').toUpperCase();
    if (v === 'CLOSED') return 'status-closed';
    if (v === 'CONTAINED') return 'status-contained';
    if (v === 'IN PROGRESS') return 'status-in-progress';
    return 'status-open';
  }

  function caseMatches(entry, q) {
    if (statusFilter && (entry.status || 'OPEN').toUpperCase() !== statusFilter) return false;
    if (!q) return true;
    q = q.toLowerCase();
    var hay = [entry.title, entry.caseId, entry.analyst, entry.status, entry.description].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  GHOST.showLibrary = function() {
    document.getElementById('screen-library').classList.add('active');
    document.getElementById('screen-workspace').classList.remove('active');
    GHOST.renderCaseLibrary();
  };

  GHOST.renderCaseLibrary = function() {
    var grid = document.getElementById('case-grid');
    var index = GHOST.getIndex();
    var qEl = document.getElementById('case-search');
    var q = qEl ? qEl.value.trim() : '';
    var allCases = index.cases || [];
    var cases = allCases.filter(function(entry) { return caseMatches(entry, q); });

    var countEl = document.getElementById('case-count');
    if (countEl) {
      countEl.textContent = allCases.length
        ? (cases.length !== allCases.length
            ? cases.length + ' of ' + allCases.length + ' cases'
            : allCases.length + (allCases.length === 1 ? ' case' : ' cases'))
        : '0 cases';
    }

    grid.innerHTML = '';

    if (!allCases.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1">' +
          '<div class="empty-icon">' + GHOST.ghostEmblem(30) + '</div>' +
          '<div class="empty-title">No cases in vault</div>' +
          '<div class="empty-desc">Create an isolated investigation workspace or load the synthetic IR-2025 Operation Shadow Relay demo case.</div>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" id="lib-demo">' + GHOST.icon('sparkle', 15) + '<span>Open IR-2025 Demo</span></button>' +
            '<button type="button" class="btn btn-ghost" id="lib-empty-new">' + GHOST.icon('plus', 15) + '<span>New Case</span></button>' +
          '</div>' +
        '</div>';
      document.getElementById('lib-demo').onclick = GHOST.openDemoCase;
      document.getElementById('lib-empty-new').onclick = GHOST.showNewCaseModal;
      return;
    }

    if (!cases.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1">' +
          '<div class="empty-icon">' + GHOST.icon('search', 24) + '</div>' +
          '<div class="empty-title">No matching cases</div>' +
          '<div class="empty-desc">Try adjusting your search query or status filter.</div>' +
        '</div>';
      return;
    }

    cases.forEach(function(entry) {
      var card = document.createElement('article');
      card.className = 'case-card';
      var safeId = GHOST.esc(entry.id);
      var st = entry.status || 'OPEN';
      card.innerHTML =
        '<div class="case-card-top">' +
          '<span class="status-badge ' + statusClass(st) + '">' + GHOST.esc(st) + '</span>' +
          '<div class="case-card-actions">' +
            '<button type="button" class="icon-btn btn-xs" title="Export JSON" data-export="' + safeId + '">' + GHOST.icon('download', 14) + '</button>' +
            '<button type="button" class="icon-btn btn-xs" title="Duplicate case" data-dup="' + safeId + '">' + GHOST.icon('copy', 14) + '</button>' +
            '<button type="button" class="icon-btn btn-xs danger" title="Delete case" data-del="' + safeId + '">' + GHOST.icon('trash', 14) + '</button>' +
          '</div>' +
        '</div>' +
        '<h2 class="case-card-title">' + GHOST.esc(entry.title || entry.caseId) + '</h2>' +
        '<div class="case-card-id">' + GHOST.esc(entry.caseId) + '</div>' +
        (entry.description ? '<p class="case-card-desc">' + GHOST.esc(entry.description) + '</p>' : '') +
        '<div class="case-card-stats">' +
          '<span class="case-stat-chip">' + GHOST.icon('devices', 13) + '<span>' + (entry.deviceCount || 0) + ' hosts</span></span>' +
          '<span class="case-stat-chip">' + GHOST.icon('timeline', 13) + '<span>' + (entry.eventCount || 0) + ' events</span></span>' +
          '<span class="case-stat-chip">' + GHOST.icon('iocs', 13) + '<span>' + (entry.iocCount || 0) + ' IOCs</span></span>' +
        '</div>' +
        '<div class="case-card-foot">' +
          '<span>' + GHOST.esc(entry.analyst || 'Unassigned') + '</span>' +
          '<span class="mono">' + GHOST.esc((entry.updated || '').slice(0, 10)) + '</span>' +
        '</div>';

      card.onclick = function(e) {
        if (e.target.closest('[data-del],[data-export],[data-dup]')) return;
        GHOST.openCase(entry.id);
      };

      card.querySelector('[data-del]').onclick = function(e) {
        e.stopPropagation();
        if (!confirm('Delete case "' + (entry.title || entry.caseId) + '"? This cannot be undone.')) return;
        GHOST.deleteCase(entry.id);
        GHOST.renderCaseLibrary();
        GHOST.toast('Case deleted', 'ok');
      };

      card.querySelector('[data-export]').onclick = function(e) {
        e.stopPropagation();
        if (GHOST.downloadCaseJSON(entry.id)) {
          GHOST.toast('Exported ' + (entry.caseId || 'case'), 'ok');
        } else {
          GHOST.toast('Export failed', 'err');
        }
      };

      card.querySelector('[data-dup]').onclick = function(e) {
        e.stopPropagation();
        var result = GHOST.duplicateCase(entry.id);
        if (!result) { GHOST.toast('Duplicate failed', 'err'); return; }
        GHOST.renderCaseLibrary();
        GHOST.toast('Duplicated as ' + result.state.meta.caseId, 'ok');
      };

      grid.appendChild(card);
    });
  };

  GHOST.showNewCaseModal = function() {
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.innerHTML =
      '<div class="modal">' +
        '<div class="modal-hdr">' +
          '<div><h2 class="modal-title">New Case</h2><p class="modal-sub">Create an isolated browser-local investigation</p></div>' +
          '<button type="button" class="icon-btn" id="nc-x">' + GHOST.icon('x', 16) + '</button>' +
        '</div>' +
        '<div class="form-stack">' +
          '<div class="field"><label class="field-label" for="nc-title">Case Title</label><input class="input" id="nc-title" placeholder="Acme Corp — Ransomware Triage"/></div>' +
          '<div class="form-grid-2">' +
            '<div class="field"><label class="field-label" for="nc-id">Case ID</label><input class="input input-mono" id="nc-id" value="' + GHOST.esc(GHOST.nextCaseId()) + '"/></div>' +
            '<div class="field"><label class="field-label" for="nc-analyst">Lead Analyst</label><input class="input" id="nc-analyst" placeholder="Analyst handle"/></div>' +
          '</div>' +
          '<div class="field"><label class="field-label" for="nc-desc">Initial Summary (optional)</label><textarea class="textarea" id="nc-desc" rows="2" placeholder="Initial trigger, alerting source, or scope notes…"></textarea></div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" id="nc-c">Cancel</button>' +
          '<button type="button" class="btn btn-primary" id="nc-ok">Create &amp; Open</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    var close = function() { ov.remove(); };
    ov.onclick = function(e) { if (e.target === ov) close(); };
    document.getElementById('nc-x').onclick = close;
    document.getElementById('nc-c').onclick = close;
    var submit = function() {
      var title = document.getElementById('nc-title').value.trim();
      var caseIdLabel = document.getElementById('nc-id').value.trim();
      var analyst = document.getElementById('nc-analyst').value.trim();
      var desc = document.getElementById('nc-desc').value.trim();
      if (!caseIdLabel) { GHOST.toast('Case ID required', 'err'); return; }
      var result = GHOST.createCase({
        caseId: caseIdLabel,
        title: title || caseIdLabel,
        analyst: analyst,
        description: desc
      });
      close();
      GHOST.openCase(result.caseId);
    };
    document.getElementById('nc-ok').onclick = submit;
    document.getElementById('nc-title').onkeydown = function(e) { if (e.key === 'Enter') submit(); };
    document.getElementById('nc-title').focus();
  };

  GHOST.initLibrary = function() {
    GHOST.ensureDemoCase();
    document.getElementById('btn-demo-case').onclick = GHOST.openDemoCase;
    document.getElementById('btn-new-case').onclick = GHOST.showNewCaseModal;
    document.getElementById('btn-import-case').onclick = function() {
      document.getElementById('case-import-file').click();
    };
    document.getElementById('case-import-file').onchange = function(e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function(ev) {
        try {
          var result = GHOST.importCaseFromJSON(ev.target.result);
          Promise.resolve(result.imagesReady).then(function() {
            GHOST.toast('Case imported', 'ok');
            GHOST.openCase(result.caseId);
          });
        } catch (err) {
          GHOST.toast('Invalid case JSON', 'err');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };

    var search = document.getElementById('case-search');
    if (search) search.oninput = function() { GHOST.renderCaseLibrary(); };

    var filterWrap = document.getElementById('lib-status-filters');
    if (filterWrap) {
      filterWrap.querySelectorAll('[data-lib-status]').forEach(function(btn) {
        btn.onclick = function() {
          filterWrap.querySelectorAll('[data-lib-status]').forEach(function(b) { b.classList.remove('active'); });
          btn.classList.add('active');
          statusFilter = btn.getAttribute('data-lib-status') || '';
          GHOST.renderCaseLibrary();
        };
      });
    }

    GHOST.showLibrary();
  };
})();
