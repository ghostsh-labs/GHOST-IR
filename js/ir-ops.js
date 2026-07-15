/**
 * IR Ops layer — Accounts, Scope, Decisions, Evidence, Handoff, IOC status, Exec brief.
 * Uses GHOST.workspaceState (set by workspace.js).
 */
(function () {
  'use strict';

  window.GHOST = window.GHOST || {};

  var SCOPE_OPTS = [
    { id: 'confirmed', label: 'Confirmed', color: 'var(--danger)' },
    { id: 'suspected', label: 'Suspected', color: 'var(--warn)' },
    { id: 'out', label: 'Out of scope', color: 'var(--text-dim)' },
    { id: 'unknown', label: 'Unknown', color: 'var(--text-muted)' }
  ];

  var ACCT_STATUS = [
    { id: 'compromised', label: 'Compromised' },
    { id: 'suspected', label: 'Suspected' },
    { id: 'rotated', label: 'Rotated' },
    { id: 'disabled', label: 'Disabled' },
    { id: 'clean', label: 'Clean' }
  ];

  var ACCT_TYPES = [
    { id: 'user', label: 'User' },
    { id: 'service', label: 'Service' },
    { id: 'admin', label: 'Admin / Privileged' },
    { id: 'cloud', label: 'Cloud / Entra' }
  ];

  var IOC_STATUS = [
    { id: 'malicious', label: 'Malicious' },
    { id: 'suspicious', label: 'Suspicious' },
    { id: 'hunting', label: 'Hunting' },
    { id: 'blocked', label: 'Blocked' },
    { id: 'benign', label: 'Benign' },
    { id: 'noise', label: 'Noise' },
    { id: 'unknown', label: 'Unknown' }
  ];

  var EVIDENCE_TYPES = [
    { id: 'memory', label: 'Memory image' },
    { id: 'disk', label: 'Disk image' },
    { id: 'edr', label: 'EDR package' },
    { id: 'mailbox', label: 'Mailbox export' },
    { id: 'log', label: 'Log export' },
    { id: 'network', label: 'PCAP / netflow' },
    { id: 'other', label: 'Other' }
  ];

  var DEC_TYPES = [
    { id: 'decision', label: 'Decision' },
    { id: 'comms', label: 'Comms' },
    { id: 'action', label: 'Action' }
  ];

  function S() {
    return GHOST.workspaceState;
  }

  function save() {
    var state = S();
    if (!state || !GHOST.currentCaseId) return;
    try {
      GHOST.saveCase(GHOST.currentCaseId, state);
      var el = document.getElementById('save-status');
      if (el) el.textContent = 'SAVED';
    } catch (e) {
      var el2 = document.getElementById('save-status');
      if (el2) el2.textContent = 'ERR';
    }
  }

  function toast(msg, kind) {
    if (GHOST.toast) GHOST.toast(msg, kind);
  }

  function genId() {
    return GHOST.genId();
  }

  function nowTs() {
    return GHOST.formatDate ? GHOST.formatDate(new Date()) : new Date().toISOString().slice(0, 19).replace('T', ' ');
  }

  function ensureOps(state) {
    if (!state) return;
    GHOST.normalizeCaseState(state);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function scopeLabel(id) {
    var o = SCOPE_OPTS.find(function (x) { return x.id === id; });
    return o ? o.label : id || 'Unknown';
  }

  function statusLabel(list, id) {
    var o = list.find(function (x) { return x.id === id; });
    return o ? o.label : id || '—';
  }

  // ─── Accounts ───────────────────────────────────────────

  function renderAccounts() {
    var state = S();
    if (!state) return;
    ensureOps(state);
    var list = document.getElementById('acct-list');
    var detail = document.getElementById('acct-detail');
    var countEl = document.getElementById('acct-count');
    if (!list || !detail) return;

    var fScope = (document.getElementById('acct-filter-scope') || {}).value || '';
    var fStatus = (document.getElementById('acct-filter-status') || {}).value || '';

    var rows = state.accounts.filter(function (a) {
      if (fScope && (a.scope || 'unknown') !== fScope) return false;
      if (fStatus && (a.status || 'clean') !== fStatus) return false;
      return true;
    });

    if (countEl) countEl.textContent = rows.length + ' account' + (rows.length === 1 ? '' : 's');

    list.innerHTML = '';
    if (!rows.length) {
      list.innerHTML = '<div style="padding:12px;font-size:var(--fs-sm);color:var(--text-dim)">No accounts yet</div>';
    }
    rows.forEach(function (a) {
      var el = document.createElement('div');
      el.className = 'acct-item' + (a.id === state.selAccount ? ' sel' : '');
      el.innerHTML =
        '<div class="acct-item-name">' + esc(a.name) + '</div>' +
        '<div class="acct-item-meta">' +
        '<span class="scope-pill scope-' + esc(a.scope || 'unknown') + '">' + esc(scopeLabel(a.scope)) + '</span>' +
        '<span class="status-pill status-' + esc(a.status || 'clean') + '">' + esc(statusLabel(ACCT_STATUS, a.status)) + '</span>' +
        '</div>';
      el.onclick = function () {
        state.selAccount = a.id;
        renderAccounts();
      };
      list.appendChild(el);
    });

    var acct = state.accounts.find(function (a) { return a.id === state.selAccount; });
    if (!acct) {
      detail.innerHTML = '<div class="no-sel"><div class="no-sel-icon">👤</div><span>SELECT OR ADD AN ACCOUNT</span></div>';
      return;
    }

    var typeOpts = ACCT_TYPES.map(function (t) {
      return '<option value="' + t.id + '"' + (acct.type === t.id ? ' selected' : '') + '>' + t.label + '</option>';
    }).join('');
    var scopeOpts = SCOPE_OPTS.map(function (t) {
      return '<option value="' + t.id + '"' + ((acct.scope || 'unknown') === t.id ? ' selected' : '') + '>' + t.label + '</option>';
    }).join('');
    var stOpts = ACCT_STATUS.map(function (t) {
      return '<option value="' + t.id + '"' + ((acct.status || 'clean') === t.id ? ' selected' : '') + '>' + t.label + '</option>';
    }).join('');

    detail.innerHTML =
      '<div class="acct-detail-grid">' +
      '<div><div class="f-label" style="margin-bottom:3px">Name / SAM</div><input class="f-in" id="ad-name" value="' + esc(acct.name) + '"/></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Type</div><select class="f-sel" id="ad-type">' + typeOpts + '</select></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">UPN / Email</div><input class="f-in" id="ad-upn" value="' + esc(acct.upn || '') + '" placeholder="user@corp.local"/></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">SID / Object ID</div><input class="f-in" id="ad-sid" value="' + esc(acct.sid || '') + '" placeholder="S-1-5-21-…"/></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Scope</div><select class="f-sel" id="ad-scope">' + scopeOpts + '</select></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Status</div><select class="f-sel" id="ad-status">' + stOpts + '</select></div>' +
      '</div>' +
      '<label class="acct-priv-row"><input type="checkbox" id="ad-priv"' + (acct.privileged ? ' checked' : '') + '/> Privileged / high-value account</label>' +
      '<div class="f-label" style="margin:12px 0 3px">Notes</div>' +
      '<textarea class="f-in" id="ad-notes" rows="3" style="resize:vertical;width:100%">' + esc(acct.notes || '') + '</textarea>' +
      '<div style="margin-top:10px"><button class="tb-btn pri" id="ad-save">Save Account</button></div>';

    document.getElementById('ad-save').onclick = function () {
      acct.name = document.getElementById('ad-name').value.trim() || acct.name;
      acct.type = document.getElementById('ad-type').value;
      acct.upn = document.getElementById('ad-upn').value.trim();
      acct.sid = document.getElementById('ad-sid').value.trim();
      acct.scope = document.getElementById('ad-scope').value;
      acct.status = document.getElementById('ad-status').value;
      acct.privileged = document.getElementById('ad-priv').checked;
      acct.notes = document.getElementById('ad-notes').value.trim();
      save();
      renderAccounts();
      if (GHOST.renderOpsView) GHOST.renderOpsView();
      toast('Account saved', 'ok');
    };
  }

  function showAccountModal() {
    var state = S();
    if (!state) return;
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    var typeOpts = ACCT_TYPES.map(function (t) {
      return '<option value="' + t.id + '">' + t.label + '</option>';
    }).join('');
    ov.innerHTML =
      '<div class="modal"><div class="modal-title">Add Account <button class="modal-close" id="aa-x">x</button></div>' +
      '<div class="f-label" style="margin-bottom:3px">Name / SAM</div>' +
      '<input class="f-in" id="aa-name" placeholder="svc_backup or CORP\\j.smith" style="margin-bottom:10px"/>' +
      '<div class="f-label" style="margin-bottom:3px">Type</div>' +
      '<select class="f-sel" id="aa-type" style="margin-bottom:10px">' + typeOpts + '</select>' +
      '<div class="f-label" style="margin-bottom:3px">UPN (optional)</div>' +
      '<input class="f-in" id="aa-upn" placeholder="j.smith@corp.local" style="margin-bottom:10px"/>' +
      '<div class="row2" style="margin-bottom:10px">' +
      '<div><div class="f-label" style="margin-bottom:3px">Scope</div>' +
      '<select class="f-sel" id="aa-scope"><option value="suspected">Suspected</option><option value="confirmed">Confirmed</option><option value="unknown">Unknown</option><option value="out">Out of scope</option></select></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Status</div>' +
      '<select class="f-sel" id="aa-status"><option value="suspected">Suspected</option><option value="compromised">Compromised</option><option value="clean">Clean</option><option value="rotated">Rotated</option><option value="disabled">Disabled</option></select></div>' +
      '</div>' +
      '<label class="acct-priv-row"><input type="checkbox" id="aa-priv"/> Privileged</label>' +
      '<div class="modal-actions"><button class="tb-btn" id="aa-c">Cancel</button><button class="tb-btn pri" id="aa-ok">Add</button></div></div>';
    document.getElementById('app').appendChild(ov);
    document.getElementById('aa-name').focus();
    function close() { ov.remove(); }
    document.getElementById('aa-x').onclick = close;
    document.getElementById('aa-c').onclick = close;
    document.getElementById('aa-ok').onclick = function () {
      var name = document.getElementById('aa-name').value.trim();
      if (!name) return;
      var acct = {
        id: genId(),
        name: name,
        type: document.getElementById('aa-type').value,
        upn: document.getElementById('aa-upn').value.trim(),
        sid: '',
        scope: document.getElementById('aa-scope').value,
        status: document.getElementById('aa-status').value,
        privileged: document.getElementById('aa-priv').checked,
        notes: ''
      };
      state.accounts.push(acct);
      state.selAccount = acct.id;
      save();
      close();
      renderAccounts();
      if (GHOST.renderOpsView) GHOST.renderOpsView();
      toast('Account added', 'ok');
    };
    document.getElementById('aa-name').onkeydown = function (e) {
      if (e.key === 'Enter') document.getElementById('aa-ok').click();
    };
  }

  // ─── Ops view ───────────────────────────────────────────

  function countByScope(items, getScope) {
    var map = { confirmed: 0, suspected: 0, out: 0, unknown: 0 };
    items.forEach(function (it) {
      var s = getScope(it) || 'unknown';
      if (!map[s]) map[s] = 0;
      map[s]++;
    });
    return map;
  }

  function renderScopeBoard() {
    var state = S();
    if (!state) return;
    ensureOps(state);
    var summary = document.getElementById('ops-scope-summary');
    var board = document.getElementById('ops-scope-board');
    if (!summary || !board) return;

    var devMap = countByScope(state.devices, function (d) { return d.scope; });
    var acctMap = countByScope(state.accounts, function (a) { return a.scope; });

    summary.innerHTML =
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--danger)">' + devMap.confirmed + '</span><span class="scope-stat-l">Hosts confirmed</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--warn)">' + devMap.suspected + '</span><span class="scope-stat-l">Hosts suspected</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--danger)">' + acctMap.confirmed + '</span><span class="scope-stat-l">Accounts confirmed</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--warn)">' + acctMap.suspected + '</span><span class="scope-stat-l">Accounts suspected</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n">' + (devMap.out + acctMap.out) + '</span><span class="scope-stat-l">Out of scope</span></div>';

    function col(scopeId, label) {
      var hosts = state.devices.filter(function (d) { return (d.scope || 'unknown') === scopeId; });
      var accts = state.accounts.filter(function (a) { return (a.scope || 'unknown') === scopeId; });
      var html = '<div class="scope-col scope-col-' + scopeId + '"><div class="scope-col-hdr">' + label + '</div><div class="scope-col-body">';
      if (!hosts.length && !accts.length) {
        html += '<div class="scope-empty">—</div>';
      }
      hosts.forEach(function (d) {
        html += '<div class="scope-chip host-chip" data-kind="dev" data-id="' + esc(d.id) + '">' +
          '<span class="scope-chip-name">' + esc(d.name) + '</span>' +
          '<select class="scope-chip-sel" data-kind="dev" data-id="' + esc(d.id) + '">' +
          SCOPE_OPTS.map(function (o) {
            return '<option value="' + o.id + '"' + ((d.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
          }).join('') +
          '</select></div>';
      });
      accts.forEach(function (a) {
        html += '<div class="scope-chip acct-chip" data-kind="acct" data-id="' + esc(a.id) + '">' +
          '<span class="scope-chip-name">👤 ' + esc(a.name) + '</span>' +
          '<select class="scope-chip-sel" data-kind="acct" data-id="' + esc(a.id) + '">' +
          SCOPE_OPTS.map(function (o) {
            return '<option value="' + o.id + '"' + ((a.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
          }).join('') +
          '</select></div>';
      });
      html += '</div></div>';
      return html;
    }

    board.innerHTML =
      col('confirmed', 'Confirmed') +
      col('suspected', 'Suspected') +
      col('unknown', 'Unknown') +
      col('out', 'Out of scope');

    board.querySelectorAll('.scope-chip-sel').forEach(function (sel) {
      sel.onchange = function (e) {
        e.stopPropagation();
        var kind = sel.dataset.kind;
        var id = sel.dataset.id;
        var val = sel.value;
        if (kind === 'dev') {
          var d = state.devices.find(function (x) { return x.id === id; });
          if (d) d.scope = val;
        } else {
          var a = state.accounts.find(function (x) { return x.id === id; });
          if (a) a.scope = val;
        }
        save();
        renderScopeBoard();
        renderAccounts();
        if (typeof GHOST.rerequestCanvas === 'function') GHOST.rerequestCanvas();
        toast('Scope updated', 'ok');
      };
    });
  }

  function renderDecisions() {
    var state = S();
    if (!state) return;
    var wrap = document.getElementById('ops-decisions');
    if (!wrap) return;
    var list = (state.decisions || []).slice().sort(function (a, b) {
      return (b.ts || '').localeCompare(a.ts || '');
    });
    if (!list.length) {
      wrap.innerHTML = '<div class="ops-empty">No decisions or comms logged yet. Record isolate calls, legal holds, and stakeholder updates here.</div>';
      return;
    }
    wrap.innerHTML = list.map(function (d) {
      return '<div class="ops-log-item" data-id="' + esc(d.id) + '">' +
        '<div class="ops-log-top">' +
        '<span class="ops-log-type type-' + esc(d.type || 'decision') + '">' + esc(statusLabel(DEC_TYPES, d.type)) + '</span>' +
        '<span class="ops-log-ts">' + esc(d.ts || '') + '</span>' +
        '<span class="ops-log-author">' + esc(d.author || '') + '</span>' +
        '<button class="ops-log-del" data-del="' + esc(d.id) + '" title="Remove">x</button>' +
        '</div>' +
        '<div class="ops-log-text">' + esc(d.text) + '</div>' +
        '</div>';
    }).join('');

    wrap.querySelectorAll('.ops-log-del').forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        var id = btn.dataset.del;
        state.decisions = state.decisions.filter(function (d) { return d.id !== id; });
        save();
        renderDecisions();
      };
    });
  }

  function showDecisionModal() {
    var state = S();
    if (!state) return;
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    var typeOpts = DEC_TYPES.map(function (t) {
      return '<option value="' + t.id + '">' + t.label + '</option>';
    }).join('');
    var analyst = (state.meta && state.meta.analyst) || '';
    ov.innerHTML =
      '<div class="modal"><div class="modal-title">Log Entry <button class="modal-close" id="od-x">x</button></div>' +
      '<div class="row2" style="margin-bottom:10px">' +
      '<div><div class="f-label" style="margin-bottom:3px">Type</div><select class="f-sel" id="od-type">' + typeOpts + '</select></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Timestamp</div><input class="f-in" id="od-ts" value="' + esc(nowTs()) + '"/></div>' +
      '</div>' +
      '<div class="f-label" style="margin-bottom:3px">Author</div>' +
      '<input class="f-in" id="od-author" value="' + esc(analyst) + '" style="margin-bottom:10px"/>' +
      '<div class="f-label" style="margin-bottom:3px">Entry</div>' +
      '<textarea class="f-in" id="od-text" rows="4" style="resize:vertical;margin-bottom:12px" placeholder="Isolated JUMP-SRV02 from network per CISO approval…"></textarea>' +
      '<div class="modal-actions"><button class="tb-btn" id="od-c">Cancel</button><button class="tb-btn pri" id="od-ok">Add</button></div></div>';
    document.getElementById('app').appendChild(ov);
    document.getElementById('od-text').focus();
    function close() { ov.remove(); }
    document.getElementById('od-x').onclick = close;
    document.getElementById('od-c').onclick = close;
    document.getElementById('od-ok').onclick = function () {
      var text = document.getElementById('od-text').value.trim();
      if (!text) return;
      state.decisions.push({
        id: genId(),
        type: document.getElementById('od-type').value,
        ts: document.getElementById('od-ts').value.trim() || nowTs(),
        author: document.getElementById('od-author').value.trim(),
        text: text
      });
      save();
      close();
      renderDecisions();
      toast('Logged', 'ok');
    };
  }

  function renderEvidence() {
    var state = S();
    if (!state) return;
    var wrap = document.getElementById('ops-evidence');
    if (!wrap) return;
    var list = state.evidence || [];
    if (!list.length) {
      wrap.innerHTML = '<div class="ops-empty">No evidence items. Track memory/disk images, EDR packages, mailbox exports with hash + location.</div>';
      return;
    }
    wrap.innerHTML = '<table class="ops-ev-table"><thead><tr>' +
      '<th>Type</th><th>Label</th><th>Hash</th><th>Location / Ticket</th><th>Acquired</th><th>By</th><th></th>' +
      '</tr></thead><tbody>' +
      list.map(function (e) {
        return '<tr data-id="' + esc(e.id) + '">' +
          '<td><span class="ev-type-pill">' + esc(statusLabel(EVIDENCE_TYPES, e.type)) + '</span></td>' +
          '<td>' + esc(e.label) + '</td>' +
          '<td class="mono-cell">' + esc(e.hash || '—') + '</td>' +
          '<td>' + esc(e.location || '—') + '</td>' +
          '<td class="mono-cell">' + esc(e.acquiredAt || '—') + '</td>' +
          '<td>' + esc(e.acquiredBy || '—') + '</td>' +
          '<td><button class="ops-log-del" data-ev-del="' + esc(e.id) + '">x</button></td>' +
          '</tr>';
      }).join('') +
      '</tbody></table>';

    wrap.querySelectorAll('[data-ev-del]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-ev-del');
        state.evidence = state.evidence.filter(function (e) { return e.id !== id; });
        save();
        renderEvidence();
      };
    });
  }

  function showEvidenceModal() {
    var state = S();
    if (!state) return;
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    var typeOpts = EVIDENCE_TYPES.map(function (t) {
      return '<option value="' + t.id + '">' + t.label + '</option>';
    }).join('');
    var analyst = (state.meta && state.meta.analyst) || '';
    ov.innerHTML =
      '<div class="modal" style="width:460px"><div class="modal-title">Evidence Item <button class="modal-close" id="oe-x">x</button></div>' +
      '<div class="row2" style="margin-bottom:10px">' +
      '<div><div class="f-label" style="margin-bottom:3px">Type</div><select class="f-sel" id="oe-type">' + typeOpts + '</select></div>' +
      '<div><div class="f-label" style="margin-bottom:3px">Acquired at</div><input class="f-in" id="oe-at" value="' + esc(nowTs()) + '"/></div>' +
      '</div>' +
      '<div class="f-label" style="margin-bottom:3px">Label</div>' +
      '<input class="f-in" id="oe-label" placeholder="WORKSTATION-07 memory image" style="margin-bottom:10px"/>' +
      '<div class="f-label" style="margin-bottom:3px">Hash (SHA256 preferred)</div>' +
      '<input class="f-in" id="oe-hash" placeholder="a3f1d2c9…" style="margin-bottom:10px;font-family:var(--mono)"/>' +
      '<div class="f-label" style="margin-bottom:3px">Location / Ticket</div>' +
      '<input class="f-in" id="oe-loc" placeholder="\\\\forensics\\cases\\IR-2025\\ws07.mem  or  JIRA-4412" style="margin-bottom:10px"/>' +
      '<div class="f-label" style="margin-bottom:3px">Acquired by</div>' +
      '<input class="f-in" id="oe-by" value="' + esc(analyst) + '" style="margin-bottom:10px"/>' +
      '<div class="f-label" style="margin-bottom:3px">Notes / CoC</div>' +
      '<textarea class="f-in" id="oe-notes" rows="2" style="resize:vertical;margin-bottom:12px" placeholder="Sealed bag #12; write-blocker SN…"></textarea>' +
      '<div class="modal-actions"><button class="tb-btn" id="oe-c">Cancel</button><button class="tb-btn pri" id="oe-ok">Add</button></div></div>';
    document.getElementById('app').appendChild(ov);
    document.getElementById('oe-label').focus();
    function close() { ov.remove(); }
    document.getElementById('oe-x').onclick = close;
    document.getElementById('oe-c').onclick = close;
    document.getElementById('oe-ok').onclick = function () {
      var label = document.getElementById('oe-label').value.trim();
      if (!label) return;
      state.evidence.push({
        id: genId(),
        type: document.getElementById('oe-type').value,
        label: label,
        hash: document.getElementById('oe-hash').value.trim(),
        location: document.getElementById('oe-loc').value.trim(),
        acquiredAt: document.getElementById('oe-at').value.trim() || nowTs(),
        acquiredBy: document.getElementById('oe-by').value.trim(),
        notes: document.getElementById('oe-notes').value.trim()
      });
      save();
      close();
      renderEvidence();
      toast('Evidence logged', 'ok');
    };
  }

  function renderHandoff() {
    var state = S();
    var ta = document.getElementById('ops-handoff');
    if (!state || !ta) return;
    if (ta.value !== (state.handoff || '') && document.activeElement !== ta) {
      ta.value = state.handoff || '';
    }
  }

  function renderOpsView() {
    var state = S();
    if (!state) return;
    ensureOps(state);
    renderScopeBoard();
    renderDecisions();
    renderEvidence();
    renderHandoff();
  }

  // ─── IOC status helpers ─────────────────────────────────

  GHOST.IOC_STATUS_OPTS = IOC_STATUS;

  GHOST.iocStatusBadgeHtml = function (status) {
    var s = status || 'unknown';
    return '<span class="ioc-status-pill status-ioc-' + esc(s) + '">' + esc(statusLabel(IOC_STATUS, s)) + '</span>';
  };

  GHOST.renderIocStatusControls = function (ioc) {
    if (!ioc) return '';
    var opts = IOC_STATUS.map(function (t) {
      return '<option value="' + t.id + '"' + ((ioc.status || 'unknown') === t.id ? ' selected' : '') + '>' + t.label + '</option>';
    }).join('');
    return '<div class="intel-sec">IOC Status</div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">' +
      '<select class="f-sel" id="ioc-status-sel" style="width:160px">' + opts + '</select>' +
      GHOST.iocStatusBadgeHtml(ioc.status) +
      '</div>';
  };

  GHOST.bindIocStatusControl = function (ioc) {
    var sel = document.getElementById('ioc-status-sel');
    if (!sel || !ioc) return;
    sel.onchange = function () {
      ioc.status = sel.value;
      save();
      if (typeof GHOST._refreshIocDetail === 'function') GHOST._refreshIocDetail();
      toast('IOC status → ' + statusLabel(IOC_STATUS, ioc.status), 'ok');
    };
  };

  // ─── Exec one-pager ─────────────────────────────────────

  GHOST.buildExecBrief = function (state) {
    state = state || S();
    if (!state) return '';
    ensureOps(state);
    var m = state.meta || {};
    var lines = [];
    lines.push('# Executive Brief — ' + (m.caseId || 'Case'));
    lines.push('');
    lines.push('**Classification:** ' + (m.classification || 'UNCLASSIFIED') + '  ');
    lines.push('**Status:** ' + (m.status || 'OPEN') + '  ');
    lines.push('**Analyst:** ' + (m.analyst || '—') + '  ');
    lines.push('**Generated:** ' + nowTs());
    lines.push('');
    lines.push('## Situation');
    lines.push(m.description || m.title || '_No summary set — edit case metadata._');
    lines.push('');

    var confHosts = state.devices.filter(function (d) { return d.scope === 'confirmed'; });
    var susHosts = state.devices.filter(function (d) { return d.scope === 'suspected'; });
    var confAcct = state.accounts.filter(function (a) { return a.scope === 'confirmed'; });
    var susAcct = state.accounts.filter(function (a) { return a.scope === 'suspected'; });
    var compromised = state.accounts.filter(function (a) { return a.status === 'compromised' || a.status === 'suspected'; });

    lines.push('## Scope');
    lines.push('| Bucket | Count | Items |');
    lines.push('|---|---:|---|');
    lines.push('| Hosts confirmed | ' + confHosts.length + ' | ' + (confHosts.map(function (d) { return d.name; }).join(', ') || '—') + ' |');
    lines.push('| Hosts suspected | ' + susHosts.length + ' | ' + (susHosts.map(function (d) { return d.name; }).join(', ') || '—') + ' |');
    lines.push('| Accounts confirmed | ' + confAcct.length + ' | ' + (confAcct.map(function (a) { return a.name; }).join(', ') || '—') + ' |');
    lines.push('| Accounts suspected | ' + susAcct.length + ' | ' + (susAcct.map(function (a) { return a.name; }).join(', ') || '—') + ' |');
    lines.push('');

    if (compromised.length) {
      lines.push('## Identity risk');
      compromised.forEach(function (a) {
        lines.push('- **' + a.name + '** — ' + (a.status || '') + (a.privileged ? ' (privileged)' : '') + (a.notes ? ': ' + a.notes : ''));
      });
      lines.push('');
    }

    var malIocs = state.iocs.filter(function (i) {
      return i.status === 'malicious' || i.status === 'suspicious' || i.status === 'blocked';
    });
    if (malIocs.length) {
      lines.push('## Key indicators');
      malIocs.slice(0, 12).forEach(function (i) {
        lines.push('- `' + i.value + '` (' + i.type + ', ' + (i.status || 'unknown') + ')' + (i.notes ? ' — ' + i.notes : ''));
      });
      lines.push('');
    }

    var decisions = (state.decisions || []).slice().sort(function (a, b) {
      return (a.ts || '').localeCompare(b.ts || '');
    });
    lines.push('## Actions taken');
    if (!decisions.length) {
      lines.push('_No decision/comms log entries yet._');
    } else {
      decisions.slice(-10).forEach(function (d) {
        lines.push('- **' + (d.ts || '') + '** [' + (d.type || 'decision') + '] ' + d.text + (d.author ? ' _— ' + d.author + '_' : ''));
      });
    }
    lines.push('');

    var theories = (state.theories || []).filter(function (t) {
      return t.confidence === 'Confirmed' || t.confidence === 'Likely';
    });
    if (theories.length) {
      lines.push('## Working assessment');
      theories.forEach(function (t) {
        lines.push('- **' + t.title + '** (' + t.confidence + ')');
      });
      lines.push('');
    }

    lines.push('## Residual risk & next 24h');
    if (state.handoff && state.handoff.trim()) {
      lines.push(state.handoff.trim());
    } else {
      lines.push('_Fill the Ops → Shift Handoff field for residual risk and next actions._');
    }
    lines.push('');

    if ((state.evidence || []).length) {
      lines.push('## Evidence preserved');
      state.evidence.forEach(function (e) {
        lines.push('- ' + (e.label || 'Item') + ' [' + (e.type || 'other') + ']' +
          (e.hash ? ' hash=`' + e.hash.slice(0, 16) + '…`' : '') +
          (e.location ? ' @ ' + e.location : ''));
      });
      lines.push('');
    }

    lines.push('---');
    lines.push('_Generated by IR//GHOST — executive one-pager_');
    return lines.join('\n');
  };

  // ─── Public render entry ────────────────────────────────

  GHOST.renderAccountsView = renderAccounts;
  GHOST.renderOpsView = renderOpsView;

  GHOST.ensureIrOpsState = function (state) {
    ensureOps(state || S());
  };

  // ─── Wire DOM once ──────────────────────────────────────

  function wire() {
    var addBtn = document.getElementById('acct-add');
    if (addBtn) addBtn.onclick = showAccountModal;

    var delBtn = document.getElementById('acct-del');
    if (delBtn) {
      delBtn.onclick = function () {
        var state = S();
        if (!state || !state.selAccount) { toast('Select an account first'); return; }
        if (!confirm('Remove this account?')) return;
        state.accounts = state.accounts.filter(function (a) { return a.id !== state.selAccount; });
        state.selAccount = null;
        save();
        renderAccounts();
        renderOpsView();
        toast('Account removed');
      };
    }

    ['acct-filter-scope', 'acct-filter-status'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.onchange = function () { renderAccounts(); };
    });

    var decAdd = document.getElementById('ops-dec-add');
    if (decAdd) decAdd.onclick = showDecisionModal;

    var evAdd = document.getElementById('ops-ev-add');
    if (evAdd) evAdd.onclick = showEvidenceModal;

    var handoffSave = document.getElementById('ops-handoff-save');
    if (handoffSave) {
      handoffSave.onclick = function () {
        var state = S();
        var ta = document.getElementById('ops-handoff');
        if (!state || !ta) return;
        state.handoff = ta.value;
        save();
        toast('Handoff saved', 'ok');
      };
    }

    var handoff = document.getElementById('ops-handoff');
    if (handoff) {
      handoff.addEventListener('blur', function () {
        var state = S();
        if (!state) return;
        if (state.handoff !== handoff.value) {
          state.handoff = handoff.value;
          save();
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
