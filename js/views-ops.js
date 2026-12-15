/**
 * GHOST//IR — Operations (Scope, Handoff, Decisions, Evidence, Containment) & Theories Views
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var opsMode = 'case';
  var selTheoryId = null;

  var DEC_TYPES = [
    { id: 'decision', label: 'Decision', pill: 'pill-primary' },
    { id: 'comms',    label: 'Comms',    pill: 'pill-purple' },
    { id: 'action',   label: 'Action',   pill: 'pill-success' }
  ];

  var EVIDENCE_TYPES = [
    { id: 'memory',  label: 'Memory image' },
    { id: 'disk',    label: 'Disk image' },
    { id: 'edr',     label: 'EDR package' },
    { id: 'mailbox', label: 'Mailbox export' },
    { id: 'log',     label: 'Log export' },
    { id: 'network', label: 'PCAP / netflow' },
    { id: 'other',   label: 'Other' }
  ];

  var CT_DEFAULT_TASKS = [
    { category: 'Triage',      label: 'Host identified and scoped',           global: true },
    { category: 'Triage',      label: 'Evidence preservation initiated',       global: true },
    { category: 'Triage',      label: 'Legal hold notification sent',          global: true },
    { category: 'Triage',      label: 'Stakeholders notified',                 global: true },
    { category: 'Containment', label: 'Host isolated from network',            global: false },
    { category: 'Containment', label: 'Host powered state documented',         global: false },
    { category: 'Containment', label: 'Memory image acquired',                 global: false },
    { category: 'Containment', label: 'Disk image acquired',                   global: false },
    { category: 'Containment', label: 'Compromised credentials reset',         global: false },
    { category: 'Containment', label: 'Malicious accounts disabled',           global: false },
    { category: 'Eradication', label: 'Malware / backdoor removed',            global: false },
    { category: 'Eradication', label: 'Persistence mechanisms removed',        global: false },
    { category: 'Eradication', label: 'Patching / hardening applied',          global: false },
    { category: 'Recovery',    label: 'Host reimaged or restored from backup', global: false },
    { category: 'Recovery',    label: 'Credentials rotated and MFA verified',  global: false },
    { category: 'Recovery',    label: 'Monitoring confirmed active on host',   global: false },
    { category: 'Post-IR',     label: 'Detection rules created/updated',       global: true },
    { category: 'Post-IR',     label: 'Lessons learned documented',            global: true },
    { category: 'Post-IR',     label: 'Final report delivered to client',      global: true }
  ];

  GHOST.DEC_TYPES = DEC_TYPES;
  GHOST.EVIDENCE_TYPES = EVIDENCE_TYPES;

  function S() { return GHOST.workspaceState; }
  function esc(s) { return GHOST.esc(s); }
  function save() { if (GHOST.saveActiveCase) GHOST.saveActiveCase(); }

  function countByScope(items) {
    var map = { confirmed: 0, suspected: 0, out: 0, unknown: 0 };
    (items || []).forEach(function(it) {
      var k = it.scope || 'unknown';
      map[k] = (map[k] || 0) + 1;
    });
    return map;
  }

  // ═══════════════════ OPS: CASE OPS ═══════════════════

  function renderScopeBoard() {
    var st = S();
    var summary = document.getElementById('ops-scope-summary');
    var board = document.getElementById('ops-scope-board');
    if (!st || !summary || !board) return;

    var dm = countByScope(st.devices);
    var am = countByScope(st.accounts);

    summary.innerHTML =
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--danger)">' + dm.confirmed + '</span><span class="scope-stat-l">Hosts Confirmed</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--warning)">' + dm.suspected + '</span><span class="scope-stat-l">Hosts Suspected</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--danger)">' + am.confirmed + '</span><span class="scope-stat-l">Accounts Confirmed</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--warning)">' + am.suspected + '</span><span class="scope-stat-l">Accounts Suspected</span></div>' +
      '<div class="scope-stat"><span class="scope-stat-n" style="color:var(--text-muted)">' + (dm.out + am.out) + '</span><span class="scope-stat-l">Out of Scope</span></div>';

    function colHtml(scopeId, label) {
      var hosts = (st.devices || []).filter(function(d) { return (d.scope || 'unknown') === scopeId; });
      var accts = (st.accounts || []).filter(function(a) { return (a.scope || 'unknown') === scopeId; });
      var total = hosts.length + accts.length;
      var body = '';
      if (!total) {
        body = '<div class="scope-empty">—</div>';
      } else {
        hosts.forEach(function(d) {
          body += '<div class="scope-chip">' +
            '<span class="scope-chip-name">' + GHOST.icon('devices', 13) + '<span>' + esc(d.name) + '</span></span>' +
            '<select class="scope-chip-sel" data-kind="dev" data-id="' + esc(d.id) + '">' +
              GHOST.SCOPE_OPTS.map(function(o) {
                return '<option value="' + o.id + '"' + ((d.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
              }).join('') +
            '</select></div>';
        });
        accts.forEach(function(a) {
          body += '<div class="scope-chip">' +
            '<span class="scope-chip-name">' + GHOST.icon('user', 13) + '<span>' + esc(a.name) + '</span></span>' +
            '<select class="scope-chip-sel" data-kind="acct" data-id="' + esc(a.id) + '">' +
              GHOST.SCOPE_OPTS.map(function(o) {
                return '<option value="' + o.id + '"' + ((a.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
              }).join('') +
            '</select></div>';
        });
      }
      return '<div class="scope-col scope-col-' + scopeId + '">' +
        '<div class="scope-col-hdr"><span>' + label + '</span><span>' + total + '</span></div>' +
        '<div class="scope-col-body">' + body + '</div>' +
      '</div>';
    }

    board.innerHTML =
      colHtml('confirmed', 'Confirmed') +
      colHtml('suspected', 'Suspected') +
      colHtml('unknown', 'Unknown') +
      colHtml('out', 'Out of Scope');

    board.querySelectorAll('.scope-chip-sel').forEach(function(sel) {
      sel.onchange = function() {
        var kind = sel.getAttribute('data-kind');
        var id = sel.getAttribute('data-id');
        if (kind === 'dev') {
          var d = st.devices.find(function(x) { return x.id === id; });
          if (d) d.scope = sel.value;
        } else {
          var a = st.accounts.find(function(x) { return x.id === id; });
          if (a) a.scope = sel.value;
        }
        save();
        if (GHOST.refreshAllViews) GHOST.refreshAllViews();
        GHOST.toast('Scope updated', 'ok');
      };
    });
  }

  function renderDecisions() {
    var st = S();
    var wrap = document.getElementById('ops-decisions');
    if (!st || !wrap) return;
    var list = (st.decisions || []).slice().sort(function(a, b) { return (b.ts || '').localeCompare(a.ts || ''); });
    if (!list.length) {
      wrap.innerHTML = '<div class="muted-meta" style="padding:12px 4px">No decisions or comms logged yet. Record isolation calls, legal holds, and client updates here.</div>';
      return;
    }
    wrap.innerHTML = list.map(function(d) {
      var dt = DEC_TYPES.find(function(x) { return x.id === d.type; }) || DEC_TYPES[0];
      return '<div class="ops-log-item">' +
        '<div class="ops-log-top">' +
          '<span class="pill ' + dt.pill + '">' + esc(dt.label) + '</span>' +
          '<span class="ops-log-ts">' + esc(d.ts || '') + '</span>' +
          (d.author ? '<span class="ops-log-author">' + esc(d.author) + '</span>' : '') +
          '<button type="button" class="icon-btn btn-xs danger" style="margin-left:auto" data-del-dec="' + esc(d.id) + '" title="Remove">' + GHOST.icon('trash', 13) + '</button>' +
        '</div>' +
        '<div class="ops-log-text">' + esc(d.text) + '</div>' +
      '</div>';
    }).join('');

    wrap.querySelectorAll('[data-del-dec]').forEach(function(b) {
      b.onclick = function() {
        var id = b.getAttribute('data-del-dec');
        st.decisions = st.decisions.filter(function(x) { return x.id !== id; });
        save(); renderDecisions();
      };
    });
  }

  function renderEvidence() {
    var st = S();
    var wrap = document.getElementById('ops-evidence');
    if (!st || !wrap) return;
    var list = st.evidence || [];
    if (!list.length) {
      wrap.innerHTML = '<div class="muted-meta" style="padding:12px 4px">No evidence items tracked yet. Log memory/disk images, EDR triage packages, and mailbox exports with hashes &amp; locations.</div>';
      return;
    }
    wrap.innerHTML =
      '<table class="data-table"><thead><tr>' +
        '<th>Type</th><th>Label</th><th>Hash</th><th>Location / Ticket</th><th>Acquired (UTC)</th><th>By</th><th></th>' +
      '</tr></thead><tbody>' +
      list.map(function(e) {
        var et = EVIDENCE_TYPES.find(function(x) { return x.id === e.type; });
        return '<tr>' +
          '<td><span class="pill pill-primary">' + esc(et ? et.label : (e.type || 'Other')) + '</span></td>' +
          '<td style="color:var(--text);font-weight:500">' + esc(e.label) + '</td>' +
          '<td class="mono-cell">' + esc(e.hash || '—') + '</td>' +
          '<td>' + esc(e.location || '—') + '</td>' +
          '<td class="mono-cell">' + esc(e.acquiredAt || '—') + '</td>' +
          '<td>' + esc(e.acquiredBy || '—') + '</td>' +
          '<td><button type="button" class="icon-btn btn-xs danger" data-del-ev="' + esc(e.id) + '" title="Remove">' + GHOST.icon('trash', 13) + '</button></td>' +
        '</tr>';
      }).join('') +
      '</tbody></table>';

    wrap.querySelectorAll('[data-del-ev]').forEach(function(b) {
      b.onclick = function() {
        var id = b.getAttribute('data-del-ev');
        st.evidence = st.evidence.filter(function(x) { return x.id !== id; });
        save(); renderEvidence();
      };
    });
  }

  function renderHandoff() {
    var st = S();
    var ta = document.getElementById('ops-handoff');
    if (!st || !ta) return;
    if (document.activeElement !== ta && ta.value !== (st.handoff || '')) {
      ta.value = st.handoff || '';
    }
  }

  // ═══════════════════ OPS: CONTAINMENT TRACKER ═══════════════════

  function ensureContainment() {
    var st = S();
    if (!st) return;
    if (!st.containment) st.containment = { global: {}, devices: {} };
    if (!st.containment.global) st.containment.global = {};
    if (!st.containment.devices) st.containment.devices = {};
    if (!st.containment.global.tasks) {
      st.containment.global.tasks = CT_DEFAULT_TASKS.filter(function(t) { return t.global; }).map(function(t, i) {
        return { id: 'ct_global_' + i, label: t.label, category: t.category, done: false, ts: null };
      });
    }
    (st.devices || []).forEach(function(dev) {
      if (!st.containment.devices[dev.id]) {
        st.containment.devices[dev.id] = {
          tasks: CT_DEFAULT_TASKS.filter(function(t) { return !t.global; }).map(function(t, i) {
            return { id: 'ct_' + dev.id + '_' + i, label: t.label, category: t.category, done: false, ts: null };
          })
        };
      }
    });
  }

  function ctProgress(tasks) {
    if (!tasks || !tasks.length) return { done: 0, total: 0, pct: 0 };
    var done = tasks.filter(function(t) { return t.done; }).length;
    return { done: done, total: tasks.length, pct: Math.round((done / tasks.length) * 100) };
  }

  function progressRingSvg(pct) {
    var r = 12, circ = Math.round(2 * Math.PI * r), dash = Math.round((circ * pct) / 100);
    var stroke = pct === 100 ? 'var(--success)' : 'var(--primary)';
    return '<svg class="ct-progress-ring" viewBox="0 0 32 32">' +
      '<circle cx="16" cy="16" r="' + r + '" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="3"/>' +
      '<circle cx="16" cy="16" r="' + r + '" fill="none" stroke="' + stroke + '" stroke-width="3" stroke-dasharray="' + dash + ' ' + circ + '" stroke-linecap="round" transform="rotate(-90 16 16)"/>' +
      '<text x="16" y="19.5" text-anchor="middle" font-size="8" fill="var(--text-muted)" font-family="var(--font-mono)">' + pct + '%</text>' +
    '</svg>';
  }

  function renderTaskGroups(tasks, scopeKey) {
    var cats = {};
    tasks.forEach(function(t) {
      if (!cats[t.category]) cats[t.category] = [];
      cats[t.category].push(t);
    });
    return Object.keys(cats).map(function(cat) {
      return '<div class="ct-section-label">' + esc(cat) + '</div><div class="ct-tasks">' +
        cats[cat].map(function(task) {
          return '<div class="ct-task' + (task.done ? ' done' : '') + '" data-ct-task="' + esc(task.id) + '" data-ct-scope="' + esc(scopeKey) + '">' +
            '<div class="ct-check">' + (task.done ? GHOST.icon('check', 12) : '') + '</div>' +
            '<span class="ct-task-label">' + esc(task.label) + '</span>' +
            (task.ts ? '<span class="ct-task-meta">' + esc(task.ts.slice(11)) + '</span>' : '') +
            '<button type="button" class="icon-btn btn-xs danger" data-ct-del="' + esc(task.id) + '" data-ct-scope="' + esc(scopeKey) + '" title="Remove task">' + GHOST.icon('trash', 13) + '</button>' +
          '</div>';
        }).join('') +
      '</div>';
    }).join('');
  }

  function renderContainment() {
    var st = S();
    var wrap = document.getElementById('ct-wrap');
    if (!st || !wrap) return;
    ensureContainment();

    var allTasks = st.containment.global.tasks.slice();
    st.devices.forEach(function(dev) {
      if (st.containment.devices[dev.id]) allTasks = allTasks.concat(st.containment.devices[dev.id].tasks);
    });
    var overall = ctProgress(allTasks);
    var lbl = document.getElementById('ct-progress-label');
    if (lbl) lbl.textContent = overall.done + ' / ' + overall.total + ' containment tasks (' + overall.pct + '%)';

    var gp = ctProgress(st.containment.global.tasks);
    var h = '<div class="ct-block">' +
      '<div class="ct-hdr">' +
        '<span style="color:var(--primary);display:flex">' + GHOST.icon('ops', 18) + '</span>' +
        '<span class="ct-title">Case-Wide Tasks</span>' +
        '<span class="count-pill">' + gp.done + '/' + gp.total + '</span>' +
        progressRingSvg(gp.pct) +
      '</div>' +
      renderTaskGroups(st.containment.global.tasks, 'global') +
    '</div>';

    st.devices.forEach(function(dev) {
      var tasks = st.containment.devices[dev.id] ? st.containment.devices[dev.id].tasks : [];
      var dp = ctProgress(tasks);
      var meta = GHOST.DEVICE_META[dev.type] || GHOST.DEVICE_META.workstation;
      h += '<div class="ct-block">' +
        '<div class="ct-hdr">' +
          '<span style="color:' + meta.color + ';display:flex">' + GHOST.icon(meta.icon, 18) + '</span>' +
          '<span class="ct-title input-mono">' + esc(dev.name) + '</span>' +
          GHOST.scopeBadgeHtml(dev.scope) +
          '<span class="count-pill">' + dp.done + '/' + dp.total + '</span>' +
          progressRingSvg(dp.pct) +
        '</div>' +
        renderTaskGroups(tasks, dev.id) +
      '</div>';
    });

    wrap.innerHTML = h;

    wrap.querySelectorAll('[data-ct-task]').forEach(function(el) {
      el.onclick = function(e) {
        if (e.target.closest('[data-ct-del]')) return;
        var tid = el.getAttribute('data-ct-task');
        var scope = el.getAttribute('data-ct-scope');
        var list = scope === 'global' ? st.containment.global.tasks : (st.containment.devices[scope] && st.containment.devices[scope].tasks) || [];
        var task = list.find(function(t) { return t.id === tid; });
        if (!task) return;
        task.done = !task.done;
        task.ts = task.done ? GHOST.formatDate(new Date()) : null;
        save(); renderContainment();
      };
    });

    wrap.querySelectorAll('[data-ct-del]').forEach(function(btn) {
      btn.onclick = function(e) {
        e.stopPropagation();
        var tid = btn.getAttribute('data-ct-del');
        var scope = btn.getAttribute('data-ct-scope');
        if (scope === 'global') {
          st.containment.global.tasks = st.containment.global.tasks.filter(function(t) { return t.id !== tid; });
        } else if (st.containment.devices[scope]) {
          st.containment.devices[scope].tasks = st.containment.devices[scope].tasks.filter(function(t) { return t.id !== tid; });
        }
        save(); renderContainment();
      };
    });
  }

  function setOpsMode(mode) {
    opsMode = mode === 'contain' ? 'contain' : 'case';
    document.querySelectorAll('#ops-mode-group [data-ops-mode]').forEach(function(b) {
      b.classList.toggle('active', b.getAttribute('data-ops-mode') === opsMode);
    });
    var isContain = opsMode === 'contain';
    document.getElementById('ops-panel-case').hidden = isContain;
    document.getElementById('ops-panel-contain').hidden = !isContain;
    document.getElementById('ops-contain-actions').hidden = !isContain;
    if (isContain) renderContainment();
    else renderOpsCase();
  }

  function renderOpsCase() {
    renderScopeBoard();
    renderDecisions();
    renderEvidence();
    renderHandoff();
    // Always keep containment progress label fresh
    var st = S();
    if (st) {
      ensureContainment();
      var all = st.containment.global.tasks.slice();
      st.devices.forEach(function(d) { if (st.containment.devices[d.id]) all = all.concat(st.containment.devices[d.id].tasks); });
      var o = ctProgress(all);
      var lbl = document.getElementById('ct-progress-label');
      if (lbl) lbl.textContent = o.done + ' / ' + o.total + ' containment tasks (' + o.pct + '%)';
    }
  }

  // ═══════════════════ THEORIES / HYPOTHESES VIEW ═══════════════════

  function confPillClass(c) {
    if (c === 'Confirmed') return 'pill-success';
    if (c === 'Likely') return 'pill-primary';
    if (c === 'Possible') return 'pill-warn';
    return 'pill-danger';
  }

  function renderTheories() {
    var st = S();
    if (!st) return;
    if (!st.theories) st.theories = [];
    var list = document.getElementById('th-list');
    var detail = document.getElementById('th-detail');
    var summary = document.getElementById('th-summary');
    if (!list || !detail) return;

    var confCount = st.theories.filter(function(t) { return t.confidence === 'Confirmed'; }).length;
    if (summary) {
      summary.textContent = st.theories.length + ' hypothesis' + (st.theories.length === 1 ? '' : 'es') +
        (confCount ? ' · ' + confCount + ' confirmed' : '');
    }

    list.innerHTML = '';
    if (!st.theories.length) {
      list.innerHTML = '<div class="muted-meta" style="padding:14px;text-align:center">No hypotheses yet</div>';
    }

    st.theories.forEach(function(th) {
      var row = document.createElement('div');
      row.className = 'list-row' + (th.id === selTheoryId ? ' sel' : '');
      row.innerHTML =
        '<div class="list-row-top">' +
          '<span class="list-row-title">' + esc(th.title) + '</span>' +
        '</div>' +
        '<div class="list-row-meta">' +
          '<span class="pill ' + confPillClass(th.confidence) + '">' + esc(th.confidence || 'Possible') + '</span>' +
          '<span class="muted-meta" style="font-size:0.72rem">' + (th.evidence || []).length + ' evidence</span>' +
        '</div>';
      row.onclick = function() { selTheoryId = th.id; renderTheories(); };
      list.appendChild(row);
    });

    var th = st.theories.find(function(t) { return t.id === selTheoryId; });
    if (!th) {
      detail.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('theories', 26) + '</div>' +
          '<div class="empty-title">Working Hypotheses</div>' +
          '<div class="empty-desc">Separate confirmed facts from working theories and link supporting timeline evidence.</div>' +
        '</div>';
      return;
    }

    var evLookup = {};
    st.devices.forEach(function(d) {
      (d.events || []).forEach(function(ev) { evLookup[ev.id] = { ev: ev, dev: d }; });
    });
    var linked = (th.evidence || []).map(function(id) { return evLookup[id]; }).filter(Boolean);

    var levels = ['Confirmed', 'Likely', 'Possible', 'Ruled Out'];
    detail.innerHTML =
      '<div class="content-narrow">' +
        '<div class="surface-card">' +
          '<div class="detail-header">' +
            '<div class="flex-1">' +
              '<input class="input" id="th-edit-title" value="' + esc(th.title) + '" style="font-size:1.1rem;font-weight:600;margin-bottom:8px"/>' +
              '<div class="conf-selector">' +
                levels.map(function(lv) {
                  var key = lv.split(' ')[0];
                  return '<button type="button" class="conf-btn' + (th.confidence === lv ? ' active-' + key : '') + '" data-conf="' + lv + '">' + lv + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-danger btn-sm" id="th-del">' + GHOST.icon('trash', 14) + '<span>Delete</span></button>' +
          '</div>' +

          '<div class="field" style="margin-bottom:16px">' +
            '<label class="field-label" for="th-edit-body">Analysis &amp; Reasoning</label>' +
            '<textarea class="textarea" id="th-edit-body" rows="5" placeholder="Document supporting observations, gaps, and counter-evidence…">' + esc(th.body || '') + '</textarea>' +
          '</div>' +

          '<div class="card-hdr" style="margin-bottom:10px">' +
            '<div class="section-kicker" style="margin:0">Linked Evidence (' + linked.length + ')</div>' +
            '<button type="button" class="btn btn-primary btn-xs" id="th-link-ev">' + GHOST.icon('link', 13) + '<span>Link Events</span></button>' +
          '</div>' +
          (linked.length
            ? linked.map(function(item) {
                return '<div class="th-evidence-item">' +
                  '<span class="ev-ts">' + esc(item.ev.ts) + '</span>' +
                  '<span class="ev-dev">' + esc(item.dev.name) + '</span>' +
                  '<span class="flex-1" style="font-size:0.86rem;color:var(--text)">' + esc(item.ev.action) + '</span>' +
                  '<button type="button" class="icon-btn btn-xs danger" data-unlink-ev="' + esc(item.ev.id) + '" title="Unlink">' + GHOST.icon('x', 13) + '</button>' +
                '</div>';
              }).join('')
            : '<div class="muted-meta">No timeline events linked yet.</div>') +
        '</div>' +
      '</div>';

    document.getElementById('th-edit-title').onblur = function(e) {
      var v = e.target.value.trim();
      if (v && v !== th.title) { th.title = v; save(); renderTheories(); }
    };
    document.getElementById('th-edit-body').onblur = function(e) {
      if (th.body !== e.target.value) { th.body = e.target.value; save(); }
    };
    detail.querySelectorAll('[data-conf]').forEach(function(btn) {
      btn.onclick = function() {
        th.confidence = btn.getAttribute('data-conf');
        save(); renderTheories();
      };
    });
    document.getElementById('th-link-ev').onclick = function() {
      if (GHOST.showEvidenceLinkModal) GHOST.showEvidenceLinkModal(th, function() { save(); renderTheories(); });
    };
    document.getElementById('th-del').onclick = function() {
      if (!confirm('Delete hypothesis "' + th.title + '"?')) return;
      st.theories = st.theories.filter(function(t) { return t.id !== th.id; });
      selTheoryId = null;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('Hypothesis deleted');
    };
    detail.querySelectorAll('[data-unlink-ev]').forEach(function(btn) {
      btn.onclick = function() {
        var eid = btn.getAttribute('data-unlink-ev');
        th.evidence = (th.evidence || []).filter(function(x) { return x !== eid; });
        save(); renderTheories();
      };
    });
  }

  // ── Exports & Wiring ──

  GHOST.renderOpsView = function() {
    renderOpsCase();
    if (opsMode === 'contain') renderContainment();
  };
  GHOST.renderTheoriesView = renderTheories;
  GHOST.selectTheory = function(id) { selTheoryId = id; renderTheories(); };
  GHOST.setOpsMode = setOpsMode;
  GHOST.resetOpsEphemeral = function() { selTheoryId = null; opsMode = 'case'; };
  GHOST.ensureContainmentState = ensureContainment;

  GHOST.wireOpsViews = function() {
    document.querySelectorAll('#ops-mode-group [data-ops-mode]').forEach(function(b) {
      b.onclick = function() { setOpsMode(b.getAttribute('data-ops-mode')); };
    });

    document.getElementById('ops-dec-add').onclick = function() {
      if (GHOST.showDecisionModal) GHOST.showDecisionModal();
    };
    document.getElementById('ops-ev-add').onclick = function() {
      if (GHOST.showEvidenceModal) GHOST.showEvidenceModal();
    };
    document.getElementById('ops-handoff-save').onclick = function() {
      var st = S();
      var ta = document.getElementById('ops-handoff');
      if (!st || !ta) return;
      st.handoff = ta.value;
      save();
      GHOST.toast('Handoff saved', 'ok');
    };
    document.getElementById('ops-handoff').addEventListener('blur', function() {
      var st = S();
      var ta = document.getElementById('ops-handoff');
      if (st && ta && st.handoff !== ta.value) { st.handoff = ta.value; save(); }
    });

    document.getElementById('ct-add-task').onclick = function() {
      if (GHOST.showCustomTaskModal) GHOST.showCustomTaskModal();
    };
    document.getElementById('ct-reset-all').onclick = function() {
      var st = S();
      if (!st || !confirm('Reset all containment checkboxes to incomplete?')) return;
      ensureContainment();
      st.containment.global.tasks.forEach(function(t) { t.done = false; t.ts = null; });
      Object.keys(st.containment.devices).forEach(function(k) {
        (st.containment.devices[k].tasks || []).forEach(function(t) { t.done = false; t.ts = null; });
      });
      save(); renderContainment();
      GHOST.toast('Containment checklist reset');
    };

    var addTheory = function() { if (GHOST.showTheoryModal) GHOST.showTheoryModal(); };
    document.getElementById('th-add').onclick = addTheory;
    document.getElementById('th-add-bar').onclick = addTheory;
  };
})();
