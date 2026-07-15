window.GHOST = window.GHOST || {};

GHOST.showLibrary = function() {
  document.getElementById('screen-library').classList.add('active');
  document.getElementById('screen-workspace').classList.remove('active');
  GHOST.renderCaseLibrary();
};

function caseMatchesQuery(entry, q) {
  if (!q) return true;
  q = q.toLowerCase();
  var hay = [
    entry.title,
    entry.caseId,
    entry.analyst,
    entry.status,
    entry.description
  ].join(' ').toLowerCase();
  return hay.indexOf(q) !== -1;
}

GHOST.renderCaseLibrary = function() {
  const grid = document.getElementById('case-grid');
  const index = GHOST.getIndex();
  const qEl = document.getElementById('case-search');
  const q = qEl ? qEl.value.trim() : '';
  const cases = (index.cases || []).filter(function(entry) {
    return caseMatchesQuery(entry, q);
  });

  const countEl = document.getElementById('case-count');
  if (countEl) {
    const total = (index.cases || []).length;
    countEl.textContent = total
      ? (q ? cases.length + ' of ' + total + ' cases' : total + (total === 1 ? ' case' : ' cases'))
      : 'No cases';
  }

  grid.innerHTML = '';

  if (!(index.cases || []).length) {
    grid.innerHTML =
      '<div class="lib-empty">' +
        '<div class="lib-empty-icon">⬡</div>' +
        '<div class="lib-empty-title">No cases yet</div>' +
        '<div class="lib-empty-desc">Create a case for each investigation. Cases stay separate — canvas, IOCs, timeline, and notes are per-case.</div>' +
        '<button class="tb-btn pri" id="lib-demo">⬡ Open IR-2025 Demo</button>' +
        '<button class="tb-btn" id="lib-empty-new" style="margin-left:6px">+ New Case</button>' +
      '</div>';
    document.getElementById('lib-demo').onclick = GHOST.openDemoCase;
    document.getElementById('lib-empty-new').onclick = GHOST.showNewCaseModal;
    return;
  }

  if (!cases.length) {
    grid.innerHTML =
      '<div class="lib-empty">' +
        '<div class="lib-empty-title">No matches</div>' +
        '<div class="lib-empty-desc">Try a different search, or clear the filter.</div>' +
      '</div>';
    return;
  }

  cases.forEach(function(entry) {
    const card = document.createElement('div');
    card.className = 'case-card';
    const statusCls = entry.status === 'CLOSED' ? 'closed' : entry.status === 'CONTAINED' ? 'contained' : 'open';
    card.innerHTML =
      '<div class="case-card-top">' +
        '<span class="case-card-status ' + statusCls + '">' + (entry.status || 'OPEN') + '</span>' +
        '<div class="case-card-actions">' +
          '<button class="case-card-menu" type="button" title="Export JSON" data-export="' + entry.id + '">↓</button>' +
          '<button class="case-card-menu" type="button" title="Duplicate case" data-dup="' + entry.id + '">⧉</button>' +
          '<button class="case-card-menu" type="button" title="Delete case" data-del="' + entry.id + '">×</button>' +
        '</div>' +
      '</div>' +
      '<div class="case-card-title">' + escapeHtml(entry.title || entry.caseId) + '</div>' +
      '<div class="case-card-id">' + escapeHtml(entry.caseId) + '</div>' +
      '<div class="case-card-stats">' +
        '<span>' + (entry.deviceCount || 0) + ' devices</span>' +
        '<span>' + (entry.eventCount || 0) + ' events</span>' +
        '<span>' + (entry.iocCount || 0) + ' IOCs</span>' +
      '</div>' +
      '<div class="case-card-foot">' +
        '<span>' + escapeHtml(entry.analyst || 'No analyst') + '</span>' +
        '<span>' + (entry.updated || '').slice(0, 10) + '</span>' +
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
      const result = GHOST.duplicateCase(entry.id);
      if (!result) {
        GHOST.toast('Duplicate failed', 'err');
        return;
      }
      GHOST.renderCaseLibrary();
      GHOST.toast('Duplicated as ' + result.state.meta.caseId, 'ok');
    };

    grid.appendChild(card);
  });
};

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

GHOST.showNewCaseModal = function() {
  const ov = document.createElement('div');
  ov.className = 'modal-ov';
  ov.innerHTML =
    '<div class="modal"><div class="modal-title">New Case <button class="modal-close" id="nc-x">×</button></div>' +
    '<div class="f-label">Case title</div><input class="f-in" id="nc-title" placeholder="Acme Corp — Ransomware" style="margin-bottom:10px"/>' +
    '<div class="f-label">Case ID</div><input class="f-in" id="nc-id" value="' + GHOST.nextCaseId() + '" style="margin-bottom:10px"/>' +
    '<div class="f-label">Analyst</div><input class="f-in" id="nc-analyst" placeholder="Your name" style="margin-bottom:12px"/>' +
    '<div class="modal-actions"><button class="tb-btn" id="nc-c">Cancel</button><button class="tb-btn pri" id="nc-ok">Create & Open</button></div></div>';
  document.body.appendChild(ov);
  const close = function() { ov.remove(); };
  document.getElementById('nc-x').onclick = close;
  document.getElementById('nc-c').onclick = close;
  document.getElementById('nc-ok').onclick = function() {
    const title = document.getElementById('nc-title').value.trim();
    const caseIdLabel = document.getElementById('nc-id').value.trim();
    const analyst = document.getElementById('nc-analyst').value.trim();
    if (!caseIdLabel) { GHOST.toast('Case ID required', 'err'); return; }
    const result = GHOST.createCase({
      caseId: caseIdLabel,
      title: title || caseIdLabel,
      analyst: analyst
    });
    close();
    GHOST.openCase(result.caseId);
  };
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
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      try {
        const result = GHOST.importCaseFromJSON(ev.target.result);
        GHOST.toast('Case imported', 'ok');
        GHOST.openCase(result.caseId);
      } catch (err) {
        GHOST.toast('Invalid case JSON', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };
  const search = document.getElementById('case-search');
  if (search) {
    search.oninput = function() { GHOST.renderCaseLibrary(); };
  }
  GHOST.showLibrary();
};
