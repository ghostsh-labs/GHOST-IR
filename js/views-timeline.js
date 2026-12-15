/**
 * GHOST//IR — Timeline View, Kill Chain View & Event Card Builder
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var tlMode = 'list';

  var KC_PHASES = [
    { id: 'recon',       name: 'Reconnaissance',       color: '#4a7a9b', tactics: ['Reconnaissance'] },
    { id: 'resource',    name: 'Resource Development', color: '#6366f1', tactics: ['Resource Development'] },
    { id: 'initial',     name: 'Initial Access',       color: '#a78bfa', tactics: ['Initial Access'] },
    { id: 'execution',   name: 'Execution',            color: '#ff8c38', tactics: ['Execution'] },
    { id: 'persistence', name: 'Persistence',          color: '#ffaa00', tactics: ['Persistence'] },
    { id: 'privesc',     name: 'Privilege Escalation', color: '#fb7185', tactics: ['Privilege Escalation'] },
    { id: 'defense',     name: 'Defense Evasion',      color: '#ff3366', tactics: ['Defense Evasion'] },
    { id: 'cred',        name: 'Credential Access',    color: '#ff3366', tactics: ['Credential Access'] },
    { id: 'discovery',   name: 'Discovery',            color: '#00d4ff', tactics: ['Discovery'] },
    { id: 'lateral',     name: 'Lateral Movement',     color: '#a78bfa', tactics: ['Lateral Movement'] },
    { id: 'collection',  name: 'Collection',           color: '#ffaa00', tactics: ['Collection'] },
    { id: 'c2',          name: 'Command & Control',    color: '#ff3366', tactics: ['C2'] },
    { id: 'exfil',       name: 'Exfiltration',         color: '#ff8c38', tactics: ['Exfiltration'] },
    { id: 'impact',      name: 'Impact',               color: '#ff3366', tactics: ['Impact'] }
  ];

  function S() { return GHOST.workspaceState; }
  function esc(s) { return GHOST.esc(s); }
  function save() { if (GHOST.saveActiveCase) GHOST.saveActiveCase(); }

  function getTacticForTech(techId) {
    var tech = (GHOST.MITRE_TECHS || []).find(function(t) { return t.id === techId; });
    return tech ? tech.tactic : null;
  }

  // ── Shared Event Helpers ──

  GHOST.addEventsToDevice = function(devId, evs) {
    var st = S();
    if (!st) return;
    var dev = st.devices.find(function(d) { return d.id === devId; });
    if (!dev) return;
    dev.events.push.apply(dev.events, evs);
    save();
    if (GHOST.refreshAllViews) GHOST.refreshAllViews();
  };

  GHOST.quickAddEvent = function(opts) {
    var st = S();
    if (!st) return null;
    var action = String((opts && opts.action) || '').trim();
    if (!action) return null;

    var dev = opts.devId ? st.devices.find(function(d) { return d.id === opts.devId; }) : null;
    if (!dev) {
      var name = String(opts.newDevName || '').trim();
      if (name) {
        dev = st.devices.find(function(d) { return d.name.toLowerCase() === name.toLowerCase(); });
        if (!dev) {
          dev = {
            id: GHOST.genId(), name: name, type: 'workstation', scope: 'suspected',
            x: (Math.random() - 0.5) * 320, y: (Math.random() - 0.5) * 200, events: []
          };
          st.devices.push(dev);
        }
      } else if (st.devices.length) {
        dev = st.devices[0];
      } else {
        dev = { id: GHOST.genId(), name: 'HOST-01', type: 'workstation', scope: 'suspected', x: 0, y: 0, events: [] };
        st.devices.push(dev);
      }
    }

    var ts = String(opts.ts || '').trim() || GHOST.formatDate(new Date());
    var ev = {
      id: GHOST.genId(),
      ts: ts,
      action: action,
      severity: opts.severity || 'high',
      source: String(opts.source || 'Manual').trim() || 'Manual',
      mitre: GHOST.suggestMitre ? GHOST.suggestMitre(action) : [],
      iocs: []
    };
    dev.events.push(ev);

    var extracted = GHOST.extractIOCs(action, st.iocs, { files: true, emails: true });
    extracted.forEach(function(ioc) { st.iocs.push(ioc); });
    st.iocs.forEach(function(ioc) {
      if (action.toLowerCase().indexOf(ioc.value.toLowerCase()) !== -1 && ev.iocs.indexOf(ioc.id) === -1) {
        ev.iocs.push(ioc.id);
      }
    });

    st.selDev = dev.id;
    save();
    if (GHOST.refreshAllViews) GHOST.refreshAllViews();

    var extra = [];
    if (ev.mitre.length) extra.push(ev.mitre.join(', '));
    if (extracted.length) extra.push('+' + extracted.length + ' IOC' + (extracted.length === 1 ? '' : 's'));
    GHOST.toast('Logged to ' + dev.name + (extra.length ? ' · ' + extra.join(' · ') : ''), 'ok');
    return { ev: ev, dev: dev };
  };

  function startInlineEdit(card, ev, dev) {
    card.classList.add('editing');
    var actEl = card.querySelector('.ev-act');
    if (!actEl) return;
    var inp = document.createElement('input');
    inp.className = 'ev-act-edit';
    inp.value = ev.action;
    actEl.replaceWith(inp);
    inp.focus();
    inp.select();
    var done = function() {
      var val = inp.value.trim();
      if (val) ev.action = val;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
    };
    inp.onblur = done;
    inp.onkeydown = function(e) {
      if (e.key === 'Enter') { inp.onblur = null; done(); }
      if (e.key === 'Escape') { inp.onblur = null; if (GHOST.refreshAllViews) GHOST.refreshAllViews(); }
    };
  }

  GHOST.buildEventCard = function(ev, editable, dev, showDev) {
    var st = S();
    var el = document.createElement('article');
    el.className = 'ev-card ' + GHOST.sevClass(ev.severity);

    var mitreHtml = (ev.mitre || []).map(function(id) {
      var t = (GHOST.MITRE_TECHS || []).find(function(x) { return x.id === id; });
      return '<button type="button" class="mitre-chip tag-btn" title="' + esc(t ? t.name + ' (' + t.tactic + ')' : id) + '" data-tag-btn="1">' + esc(id) + '</button>';
    }).join('');

    var iocHtml = (ev.iocs || []).map(function(id) {
      var ioc = st && st.iocs.find(function(x) { return x.id === id; });
      if (!ioc) return '';
      var shortVal = ioc.value.length > 28 ? ioc.value.slice(0, 26) + '…' : ioc.value;
      return '<button type="button" class="data-chip tag-btn" title="' + esc(ioc.value) + '" data-jump-ioc="' + esc(ioc.id) + '">' +
        '<span class="data-chip-kind">' + esc(ioc.type) + '</span>' +
        '<span>' + esc(shortVal) + '</span>' +
      '</button>';
    }).join('');

    el.innerHTML =
      '<div class="ev-row">' +
        '<div class="ev-main">' +
          '<div class="ev-meta-col">' +
            '<span class="ev-ts" title="Click to edit timestamp">' + esc(ev.ts) + '</span>' +
            (showDev ? '<span class="ev-dev">' + esc(ev.dName || (dev && dev.name) || '') + '</span>' : '') +
            '<span class="pill ' + GHOST.sevPill(ev.severity) + '">' + esc(ev.severity || 'info') + '</span>' +
            (ev.source ? '<span class="pill pill-muted">' + esc(ev.source) + '</span>' : '') +
          '</div>' +
          '<div class="ev-act">' + esc(ev.action) + '</div>' +
          ((mitreHtml || iocHtml) ? '<div class="ev-tags">' + mitreHtml + iocHtml + '</div>' : '') +
        '</div>' +
        (editable
          ? '<div class="ev-btns">' +
              '<button type="button" class="icon-btn btn-xs" data-tag-btn="1" title="Tag MITRE / IOCs">' + GHOST.icon('tag', 14) + '</button>' +
              '<button type="button" class="icon-btn btn-xs" data-edit-btn="1" title="Edit event">' + GHOST.icon('edit', 14) + '</button>' +
              '<button type="button" class="icon-btn btn-xs danger" data-del-btn="1" title="Delete event">' + GHOST.icon('trash', 14) + '</button>' +
            '</div>'
          : '') +
      '</div>';

    if (editable && dev) {
      el.querySelectorAll('[data-tag-btn]').forEach(function(b) {
        b.onclick = function() {
          if (GHOST.showTagModal) GHOST.showTagModal(ev, dev, function() { save(); if (GHOST.refreshAllViews) GHOST.refreshAllViews(); });
        };
      });
      var editBtn = el.querySelector('[data-edit-btn]');
      if (editBtn) editBtn.onclick = function() { startInlineEdit(el, ev, dev); };
      var delBtn = el.querySelector('[data-del-btn]');
      if (delBtn) delBtn.onclick = function() {
        dev.events = dev.events.filter(function(e) { return e.id !== ev.id; });
        save();
        if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      };
      var tsEl = el.querySelector('.ev-ts');
      if (tsEl) tsEl.onclick = function() {
        var n = prompt('Edit UTC timestamp (YYYY-MM-DD HH:MM:SS):', ev.ts);
        if (n && n.trim()) {
          ev.ts = n.trim();
          save();
          if (GHOST.refreshAllViews) GHOST.refreshAllViews();
        }
      };
    }

    el.querySelectorAll('[data-jump-ioc]').forEach(function(b) {
      b.onclick = function() {
        if (!st) return;
        st.selIoc = b.getAttribute('data-jump-ioc');
        if (GHOST.switchView) GHOST.switchView('ioc');
      };
    });

    return el;
  };

  // ── Timeline List Render ──

  function renderTimeline() {
    var st = S();
    if (!st) return;
    var q = ((document.getElementById('tl-q') || {}).value || '').toLowerCase();
    var sev = (document.getElementById('tl-sev') || {}).value || '';
    var dv = (document.getElementById('tl-dv') || {}).value || '';
    var mt = (document.getElementById('tl-mitre') || {}).value || '';

    var dvSel = document.getElementById('tl-dv');
    if (dvSel) {
      var prev = dvSel.value;
      dvSel.innerHTML = '<option value="">All devices</option>' +
        st.devices.map(function(d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('');
      dvSel.value = prev;
    }

    var qeDev = document.getElementById('tl-qe-dev');
    if (qeDev) {
      var prevQe = qeDev.value || st.selDev || (st.devices[0] && st.devices[0].id) || '';
      qeDev.innerHTML = st.devices.length
        ? st.devices.map(function(d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('')
        : '<option value="">+ Auto HOST-01</option>';
      if (prevQe && st.devices.some(function(d) { return d.id === prevQe; })) qeDev.value = prevQe;
    }

    var mtSel = document.getElementById('tl-mitre');
    if (mtSel) {
      var prevMt = mtSel.value;
      var used = new Set();
      st.devices.forEach(function(d) {
        (d.events || []).forEach(function(e) { (e.mitre || []).forEach(function(m) { used.add(m); }); });
      });
      mtSel.innerHTML = '<option value="">All techniques</option>' +
        Array.from(used).sort().map(function(m) {
          var t = (GHOST.MITRE_TECHS || []).find(function(x) { return x.id === m; });
          return '<option value="' + esc(m) + '">' + esc(m) + (t ? ' — ' + esc(t.name) : '') + '</option>';
        }).join('');
      mtSel.value = prevMt;
    }

    var all = [];
    st.devices.forEach(function(d) {
      (d.events || []).forEach(function(ev) {
        all.push({ ev: ev, dev: d });
      });
    });
    all.sort(function(a, b) { return (a.ev.ts || '').localeCompare(b.ev.ts || ''); });

    var filtered = all.filter(function(item) {
      var ev = item.ev, d = item.dev;
      if (sev && ev.severity !== sev) return false;
      if (dv && d.id !== dv) return false;
      if (mt && (ev.mitre || []).indexOf(mt) === -1) return false;
      if (q && (ev.action + ' ' + d.name + ' ' + (ev.source || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var cntEl = document.getElementById('tl-cnt');
    if (cntEl) cntEl.textContent = filtered.length + ' / ' + all.length + ' events';

    var rail = document.getElementById('tl-rail');
    if (!rail) return;
    rail.innerHTML = '';

    if (!filtered.length) {
      rail.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('timeline', 26) + '</div>' +
          '<div class="empty-title">' + (all.length ? 'No matching events' : 'Timeline is empty') + '</div>' +
          '<div class="empty-desc">' + (all.length ? 'Clear or adjust filters above.' : 'Use the quick-log bar above, press E anywhere, or import alerts.') + '</div>' +
        '</div>';
      return;
    }

    filtered.forEach(function(item) {
      var evObj = Object.assign({}, item.ev, { dName: item.dev.name });
      // Pass real item.ev for inline edits
      rail.appendChild(GHOST.buildEventCard(item.ev, true, item.dev, true));
    });
  }

  // ── Kill Chain Render ──

  function renderKillChain() {
    var st = S();
    var wrap = document.getElementById('kc-wrap');
    if (!st || !wrap) return;

    var allEvs = [];
    st.devices.forEach(function(d) {
      (d.events || []).forEach(function(ev) {
        allEvs.push(Object.assign({}, ev, { dName: d.name, dId: d.id }));
      });
    });
    allEvs.sort(function(a, b) { return (a.ts || '').localeCompare(b.ts || ''); });

    if (!allEvs.length) {
      wrap.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('killchain', 26) + '</div>' +
          '<div class="empty-title">No events to map</div>' +
          '<div class="empty-desc">Add events with MITRE ATT&amp;CK tags to build the kill chain automatically.</div>' +
        '</div>';
      return;
    }

    var phaseMap = {};
    KC_PHASES.forEach(function(p) { phaseMap[p.id] = []; });
    var unmapped = [];

    allEvs.forEach(function(ev) {
      var placed = false;
      var mitre = ev.mitre || [];
      for (var m = 0; m < mitre.length; m++) {
        var tactic = getTacticForTech(mitre[m]);
        if (tactic) {
          for (var p = 0; p < KC_PHASES.length; p++) {
            if (KC_PHASES[p].tactics.indexOf(tactic) !== -1) {
              phaseMap[KC_PHASES[p].id].push(ev);
              placed = true;
              break;
            }
          }
        }
        if (placed) break;
      }
      if (!placed) unmapped.push(ev);
    });

    var activePhases = KC_PHASES.filter(function(p) { return phaseMap[p.id].length > 0; });
    var h = '';

    if (!activePhases.length) {
      h += '<div class="surface-card" style="margin-bottom:16px"><p style="color:var(--warning)">No events have MITRE technique tags yet. Click the tag icon on any timeline event to map ATT&amp;CK techniques.</p></div>';
    }

    activePhases.forEach(function(phase) {
      var evs = phaseMap[phase.id];
      var highCnt = evs.filter(function(e) { return e.severity === 'critical' || e.severity === 'high'; }).length;
      h += '<section class="kc-phase">' +
        '<div class="kc-phase-hdr">' +
          '<span class="kc-dot" style="background:' + phase.color + ';box-shadow:0 0 8px ' + phase.color + '88"></span>' +
          '<h3 class="kc-phase-name" style="color:' + phase.color + '">' + esc(phase.name) + '</h3>' +
          '<span class="count-pill">' + evs.length + ' event' + (evs.length === 1 ? '' : 's') + (highCnt ? ' · ' + highCnt + ' high/crit' : '') + '</span>' +
          '<div class="kc-phase-bar"><div class="kc-phase-fill" style="width:' + Math.min(100, evs.length * 20) + '%;background:' + phase.color + '"></div></div>' +
        '</div>' +
        '<div class="kc-events">' +
          evs.map(function(ev) {
            return '<div class="kc-event" data-kc-dev="' + esc(ev.dId) + '">' +
              '<span class="kc-ev-dot" style="background:' + GHOST.sevColor(ev.severity) + '"></span>' +
              '<div class="kc-ev-body">' +
                '<div class="kc-ev-top"><span class="kc-ev-ts">' + esc(ev.ts) + '</span><span class="kc-ev-dev">' + esc(ev.dName) + '</span></div>' +
                '<div class="kc-ev-act">' + esc(ev.action) + '</div>' +
                ((ev.mitre || []).length ? '<div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap">' + ev.mitre.map(function(id) { return '<span class="mitre-chip">' + esc(id) + '</span>'; }).join('') + '</div>' : '') +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</section>';
    });

    if (unmapped.length) {
      h += '<section class="kc-phase kc-unmapped">' +
        '<div class="kc-phase-hdr">' +
          '<span class="kc-dot" style="background:var(--text-dim)"></span>' +
          '<h3 class="kc-phase-name" style="color:var(--text-muted)">Untagged Events</h3>' +
          '<span class="count-pill">' + unmapped.length + '</span>' +
        '</div>' +
        '<div class="kc-events">' +
          unmapped.map(function(ev) {
            return '<div class="kc-event" data-kc-dev="' + esc(ev.dId) + '">' +
              '<span class="kc-ev-dot" style="background:var(--text-dim)"></span>' +
              '<div class="kc-ev-body">' +
                '<div class="kc-ev-top"><span class="kc-ev-ts">' + esc(ev.ts) + '</span><span class="kc-ev-dev">' + esc(ev.dName) + '</span></div>' +
                '<div class="kc-ev-act" style="color:var(--text-muted)">' + esc(ev.action) + '</div>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</section>';
    }

    wrap.innerHTML = h;
    wrap.querySelectorAll('[data-kc-dev]').forEach(function(el) {
      el.onclick = function() {
        st.selDev = el.getAttribute('data-kc-dev');
        if (GHOST.switchView) GHOST.switchView('dev');
      };
    });
  }

  function setTlMode(mode) {
    tlMode = mode === 'kc' ? 'kc' : 'list';
    document.querySelectorAll('#tl-mode-group [data-tl-mode]').forEach(function(b) {
      b.classList.toggle('active', b.getAttribute('data-tl-mode') === tlMode);
    });
    var isKc = tlMode === 'kc';
    document.getElementById('tl-panel-list').hidden = isKc;
    document.getElementById('tl-panel-kc').hidden = !isKc;
    document.getElementById('tl-list-filters').hidden = isKc;
    document.getElementById('tl-kc-tools').hidden = !isKc;
    if (isKc) renderKillChain();
    else renderTimeline();
  }

  GHOST.renderTimelineView = function() {
    renderTimeline();
    if (tlMode === 'kc') renderKillChain();
  };
  GHOST.setTimelineMode = setTlMode;

  GHOST.wireTimelineView = function() {
    document.querySelectorAll('#tl-mode-group [data-tl-mode]').forEach(function(b) {
      b.onclick = function() { setTlMode(b.getAttribute('data-tl-mode')); };
    });

    ['tl-q', 'tl-sev', 'tl-dv', 'tl-mitre'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener(id === 'tl-q' ? 'input' : 'change', renderTimeline);
    });

    var qeAdd = document.getElementById('tl-qe-add');
    var qeAct = document.getElementById('tl-qe-act');
    var submitQe = function() {
      var txt = qeAct.value.trim();
      if (!txt) return;
      GHOST.quickAddEvent({
        devId: document.getElementById('tl-qe-dev').value,
        action: txt,
        severity: document.getElementById('tl-qe-sev').value,
        source: document.getElementById('tl-qe-src').value
      });
      qeAct.value = '';
      qeAct.focus();
    };
    if (qeAdd) qeAdd.onclick = submitQe;
    if (qeAct) qeAct.onkeydown = function(e) { if (e.key === 'Enter') submitQe(); };

    var kcRebuild = document.getElementById('kc-rebuild');
    if (kcRebuild) kcRebuild.onclick = function() { renderKillChain(); GHOST.toast('Kill chain refreshed', 'ok'); };

    var kcExport = document.getElementById('kc-export');
    if (kcExport) kcExport.onclick = function() {
      var st = S();
      if (!st) return;
      var allEvs = [];
      st.devices.forEach(function(d) {
        (d.events || []).forEach(function(ev) { allEvs.push(Object.assign({}, ev, { dName: d.name })); });
      });
      allEvs.sort(function(a, b) { return (a.ts || '').localeCompare(b.ts || ''); });
      var out = 'KILL CHAIN ANALYSIS — ' + (st.meta.caseId || '') + '\n' + GHOST.formatDate(new Date()) + '\n\n';
      KC_PHASES.forEach(function(phase) {
        var evs = allEvs.filter(function(ev) {
          return (ev.mitre || []).some(function(t) {
            var tac = getTacticForTech(t);
            return tac && phase.tactics.indexOf(tac) !== -1;
          });
        });
        if (!evs.length) return;
        out += phase.name.toUpperCase() + '\n' + '-'.repeat(44) + '\n';
        evs.forEach(function(ev) {
          out += '  [' + (ev.severity || 'info').toUpperCase() + '] ' + ev.ts + ' — ' + ev.dName + '\n';
          out += '  ' + ev.action + '\n';
          if ((ev.mitre || []).length) out += '  MITRE: ' + ev.mitre.join(', ') + '\n';
          out += '\n';
        });
      });
      GHOST.downloadFile('killchain_' + (st.meta.caseId || 'ir') + '.txt', out, 'text/plain');
      GHOST.toast('Kill chain exported', 'ok');
    };
  };
})();
