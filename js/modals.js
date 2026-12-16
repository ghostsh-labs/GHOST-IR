/**
 * GHOST//IR — Unified Glass Modals & Alert Intake Parser
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var parsedIntakeEvents = [];
  var parsedIntakeIOCs = [];

  function S() { return GHOST.workspaceState; }
  function esc(s) { return GHOST.esc(s); }
  function genId() { return GHOST.genId(); }
  function save() { if (GHOST.saveActiveCase) GHOST.saveActiveCase(); }
  function refresh() { if (GHOST.refreshAllViews) GHOST.refreshAllViews(); }

  function mountModal(title, sub, bodyHtml, footerHtml, width) {
    var ov = document.createElement('div');
    ov.className = 'modal-ov';
    ov.innerHTML =
      '<div class="modal"' + (width ? ' style="width:' + width + 'px"' : '') + '>' +
        '<div class="modal-hdr">' +
          '<div><h2 class="modal-title">' + esc(title) + '</h2>' + (sub ? '<p class="modal-sub">' + esc(sub) + '</p>' : '') + '</div>' +
          '<button type="button" class="icon-btn" data-m-close="1">' + GHOST.icon('x', 16) + '</button>' +
        '</div>' +
        bodyHtml +
        (footerHtml ? '<div class="modal-actions">' + footerHtml + '</div>' : '') +
      '</div>';
    document.body.appendChild(ov);
    var close = function() { ov.remove(); };
    ov.onclick = function(e) { if (e.target === ov) close(); };
    ov.querySelectorAll('[data-m-close]').forEach(function(b) { b.onclick = close; });
    return { ov: ov, close: close };
  }

  // ── 1. Case Metadata Modal ──

  GHOST.showCaseModal = function() {
    var st = S();
    if (!st) return;
    var m = st.meta;
    var statuses = ['OPEN', 'IN PROGRESS', 'CONTAINED', 'CLOSED'];
    var classes = ['UNCLASSIFIED', 'TLP:WHITE', 'TLP:GREEN', 'TLP:AMBER', 'TLP:RED', 'CONFIDENTIAL'];
    var res = mountModal(
      'Case Metadata',
      'Updates header, exports, and living brief',
      '<div class="form-stack">' +
        '<div class="field"><label class="field-label" for="cm-title">Case Title</label><input class="input" id="cm-title" value="' + esc(m.title || '') + '"/></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="cm-id">Case ID</label><input class="input input-mono" id="cm-id" value="' + esc(m.caseId || '') + '"/></div>' +
          '<div class="field"><label class="field-label" for="cm-analyst">Analyst</label><input class="input" id="cm-analyst" value="' + esc(m.analyst || '') + '"/></div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="cm-class">Classification</label><select class="select" id="cm-class" style="width:100%">' +
            classes.map(function(c) { return '<option' + (m.classification === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="cm-status">Status</label><select class="select" id="cm-status" style="width:100%">' +
            statuses.map(function(s) { return '<option' + (m.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="cm-desc">Incident Summary</label><textarea class="textarea" id="cm-desc" rows="3">' + esc(m.description || '') + '</textarea></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="cm-ok">Save Changes</button>',
      500
    );
    document.getElementById('cm-ok').onclick = function() {
      m.title = document.getElementById('cm-title').value.trim() || m.caseId;
      m.caseId = document.getElementById('cm-id').value.trim() || m.caseId;
      m.analyst = document.getElementById('cm-analyst').value.trim();
      m.classification = document.getElementById('cm-class').value;
      m.status = document.getElementById('cm-status').value;
      m.description = document.getElementById('cm-desc').value.trim();
      save();
      if (GHOST.updateCaseHeader) GHOST.updateCaseHeader();
      refresh();
      res.close();
      GHOST.toast('Case info updated', 'ok');
    };
    document.getElementById('cm-title').focus();
  };

  // ── 2. Quick Event Modal (E) ──

  GHOST.showQuickEventModal = function(presetDevId, presetText) {
    var st = S();
    if (!st) return;
    const defaultDev = presetDevId || (GHOST.activeView === 'map'
      ? GHOST.selectedMapHost()
      : st.selDev || st.devices[0]?.id || '');
    var res = mountModal(
      'Log Event',
      'IPs, hashes, domains & MITRE keywords are auto-detected',
      '<div class="form-stack">' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="qe-dev">Host</label><select class="select" id="qe-dev" style="width:100%">' +
            '<option value="">— create new host —</option>' +
            st.devices.map(function(d) { return '<option value="' + esc(d.id) + '"' + (d.id === defaultDev ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="qe-new-dev">Or New Host</label><input class="input input-mono" id="qe-new-dev" placeholder="WIN-HOST01"/></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="qe-act">Event Description</label><textarea class="textarea" id="qe-act" rows="3" placeholder="e.g. PowerShell -enc spawned from WINWORD connecting to 198.51.100.42"></textarea></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="qe-sev">Severity</label><select class="select" id="qe-sev" style="width:100%">' +
            '<option value="critical">Critical</option><option value="high" selected>High</option><option value="medium">Medium</option><option value="low">Low</option><option value="info">Info</option>' +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="qe-src">Source</label><input class="input" id="qe-src" value="Manual" placeholder="Sentinel, EDR, EVTX…"/></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="qe-ts">Timestamp (UTC)</label><input class="input input-mono" id="qe-ts" value="' + esc(GHOST.formatDate(new Date())) + '"/></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="qe-ok">Log Event</button>',
      520
    );
    var submit = function() {
      var act = document.getElementById('qe-act').value.trim();
      if (!act) { GHOST.toast('Enter an event description', 'err'); return; }
      if (!host.value && !newHost.value.trim()) {
        GHOST.toast('Choose a host or enter a new hostname', 'err');
        newHost.focus();
        return;
      }
      GHOST.quickAddEvent({
        devId: document.getElementById('qe-dev').value,
        newDevName: document.getElementById('qe-new-dev').value,
        action: act,
        severity: document.getElementById('qe-sev').value,
        source: document.getElementById('qe-src').value,
        ts: document.getElementById('qe-ts').value
      });
      res.close();
    };
    const host = document.getElementById('qe-dev');
    const newHost = document.getElementById('qe-new-dev');
    newHost.oninput = function() { if (newHost.value.trim()) host.value = ''; };
    host.onchange = function() { if (host.value) newHost.value = ''; };
    document.getElementById('qe-act').value = presetText || '';
    document.getElementById('qe-ok').onclick = submit;
    document.getElementById('qe-act').onkeydown = function(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit();
    };
    document.getElementById('qe-act').focus();
  };

  // ── 3. Add Device Modal ──

  GHOST.showDevModal = function(cb) {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'Add Host',
      'Adds a device node to the canvas and host registry',
      '<div class="form-stack">' +
        '<div class="field"><label class="field-label" for="md-name">Hostname</label><input class="input input-mono" id="md-name" placeholder="DC-01, WORKSTATION-07, JUMP-SRV02"/></div>' +
        '<div class="field"><label class="field-label" for="md-domain">Active Directory domain</label><input class="input input-mono" id="md-domain" placeholder="corp.local (optional)"/></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="md-type">Host Type</label><select class="select" id="md-type" style="width:100%">' +
            '<option value="workstation">Workstation</option><option value="server">Server</option><option value="dc">Domain controller</option><option value="network">Network / Firewall</option><option value="external">External / Attacker</option>' +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="md-scope">Initial Scope</label><select class="select" id="md-scope" style="width:100%">' +
            '<option value="suspected">Suspected</option><option value="confirmed">Confirmed</option><option value="unknown">Unknown</option><option value="out">Out of scope</option>' +
          '</select></div>' +
        '</div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="md-ok">Add Host</button>'
    );
    var submit = function() {
      var name = document.getElementById('md-name').value.trim();
      if (!name) { GHOST.toast('Hostname required', 'err'); return; }
      var dev = {
        id: genId(), name: name,
        type: document.getElementById('md-type').value,
        adDomain: document.getElementById('md-domain').value.trim().toLowerCase(),
        scope: document.getElementById('md-scope').value,
        ...GHOST.hostPosition(st),
        events: []
      };
      st.devices.push(dev);
      st.selDev = dev.id;
      save(); refresh(); res.close();
      GHOST.toast('Added ' + name, 'ok');
      if (cb) cb(dev);
    };
    const typeSelect = document.getElementById('md-type');
    let manualType = false;
    typeSelect.onchange = function() { manualType = true; };
    document.getElementById('md-name').oninput = function(e) {
      if (!manualType) typeSelect.value = GHOST.hostRole(e.target.value);
    };
    document.getElementById('md-ok').onclick = submit;
    document.getElementById('md-name').onkeydown = function(e) { if (e.key === 'Enter') submit(); };
    document.getElementById('md-name').focus();
  };

  // ── 4. Add IOC Modal ──

  GHOST.showIOCModal = function() {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'Add Indicator',
      'Defanged inputs (hxxp, [.]) are normalized automatically',
      '<div class="form-stack">' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="mi-type">Type</label><select class="select" id="mi-type" style="width:100%">' +
            '<option value="ip">IP Address</option><option value="domain">Domain</option><option value="url">URL</option><option value="hash">Hash (MD5/SHA)</option><option value="file">File / Artifact</option><option value="email">Email</option>' +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="mi-status">Status</label><select class="select" id="mi-status" style="width:100%">' +
            GHOST.IOC_STATUS_OPTS.map(function(o) { return '<option value="' + o.id + '"' + (o.id === 'suspicious' ? ' selected' : '') + '>' + o.label + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="mi-val">Indicator Value</label><input class="input input-mono" id="mi-val" placeholder="198.51.100.42 or sha256…"/></div>' +
        '<div class="field"><label class="field-label" for="mi-notes">Notes</label><input class="input" id="mi-notes" placeholder="C2 beacon, dropper hash, phishing domain…"/></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="mi-ok">Add IOC</button>'
    );
    var submit = function() {
      var raw = document.getElementById('mi-val').value.trim();
      if (!raw) { GHOST.toast('Value required', 'err'); return; }
      var val = GHOST.refang ? GHOST.refang(raw) : raw;
      var ioc = {
        id: genId(),
        type: document.getElementById('mi-type').value,
        value: val,
        status: document.getElementById('mi-status').value,
        notes: document.getElementById('mi-notes').value.trim(),
        intel: null
      };
      st.iocs.push(ioc);
      st.selIoc = ioc.id;
      var linked = GHOST.autoLinkIOC ? GHOST.autoLinkIOC(ioc, null).length : 0;
      save(); refresh(); res.close();
      GHOST.toast('IOC added' + (linked ? ' · linked to ' + linked + ' event(s)' : ''), 'ok');
    };
    document.getElementById('mi-ok').onclick = submit;
    document.getElementById('mi-val').onkeydown = function(e) { if (e.key === 'Enter') submit(); };
    document.getElementById('mi-val').focus();
  };

  // ── 5. Edit Note Modal ──

  GHOST.showEditNoteModal = function(note, onSave) {
    var res = mountModal(
      'Edit Note',
      null,
      '<textarea class="textarea" id="en-txt" rows="6">' + esc(note.text || '') + '</textarea>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="en-ok">Save</button>'
    );
    document.getElementById('en-ok').onclick = function() {
      var t = document.getElementById('en-txt').value.trim();
      if (t) { note.text = t; if (onSave) onSave(); }
      res.close();
    };
    var ta = document.getElementById('en-txt');
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  };

  // ── 6. MITRE + IOC Tag Picker Modal ──

  GHOST.showTagModal = function(ev, dev, onSave) {
    var st = S();
    if (!st) return;
    var pickedM = new Set(ev.mitre || []);
    var pickedI = new Set(ev.iocs || []);

    var res = mountModal(
      'Tag Event',
      (dev ? dev.name + ' · ' : '') + (ev.action || '').slice(0, 70),
      '<div class="form-stack">' +
        '<div class="field">' +
          '<label class="field-label" for="tm-search">MITRE ATT&amp;CK Techniques</label>' +
          '<input class="input input-sm" id="tm-search" placeholder="Search technique ID, name, or tactic…"/>' +
          '<div class="mitre-list" id="tm-list"></div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label">Linked IOCs</label>' +
          '<div class="ioc-link-list">' +
            (st.iocs.length
              ? st.iocs.map(function(i) {
                  return '<label class="ioc-link-item"><input type="checkbox" value="' + esc(i.id) + '"' + (pickedI.has(i.id) ? ' checked' : '') + '/>' +
                    '<span class="type-tag">' + esc(i.type) + '</span>' +
                    '<span class="input-mono" style="font-size:0.78rem">' + esc(i.value) + '</span></label>';
                }).join('')
              : '<span class="muted-meta">No IOCs in case yet</span>') +
          '</div>' +
        '</div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="tm-ok">Save Tags</button>',
      520
    );

    var renderList = function(q) {
      q = (q || '').toLowerCase();
      var listEl = document.getElementById('tm-list');
      listEl.innerHTML = (GHOST.MITRE_TECHS || []).filter(function(t) {
        return !q || (t.id + ' ' + t.name + ' ' + t.tactic).toLowerCase().indexOf(q) !== -1;
      }).map(function(t) {
        return '<div class="mitre-item' + (pickedM.has(t.id) ? ' picked' : '') + '" data-tid="' + esc(t.id) + '">' +
          '<span class="mitre-id">' + esc(t.id) + '</span><span>' + esc(t.name) + '</span><span class="mitre-tactic">' + esc(t.tactic) + '</span></div>';
      }).join('');
      listEl.querySelectorAll('[data-tid]').forEach(function(item) {
        item.onclick = function() {
          var id = item.getAttribute('data-tid');
          if (pickedM.has(id)) pickedM.delete(id); else pickedM.add(id);
          item.classList.toggle('picked', pickedM.has(id));
        };
      });
    };

    renderList('');
    document.getElementById('tm-search').oninput = function(e) { renderList(e.target.value); };
    document.getElementById('tm-ok').onclick = function() {
      ev.mitre = Array.from(pickedM);
      ev.iocs = Array.from(res.ov.querySelectorAll('.ioc-link-item input:checked')).map(function(cb) { return cb.value; });
      res.close();
      if (onSave) onSave();
      GHOST.toast('Event tags updated', 'ok');
    };
  };

  // ── 7. Add Account Modal ──

  GHOST.showAccountModal = function() {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'Add Account',
      'Track compromised or suspected user, service, or cloud identities',
      '<div class="form-stack">' +
        '<div class="field"><label class="field-label" for="aa-name">Name / SAM</label><input class="input input-mono" id="aa-name" placeholder="svc_backup or CORP\\j.smith"/></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="aa-type">Type</label><select class="select" id="aa-type" style="width:100%">' +
            GHOST.ACCT_TYPE_OPTS.map(function(t) { return '<option value="' + t.id + '">' + t.label + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="aa-upn">UPN (optional)</label><input class="input input-mono" id="aa-upn" placeholder="j.smith@corp.local"/></div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="aa-scope">Scope</label><select class="select" id="aa-scope" style="width:100%">' +
            '<option value="suspected">Suspected</option><option value="confirmed">Confirmed</option><option value="unknown">Unknown</option><option value="out">Out of scope</option>' +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="aa-status">Status</label><select class="select" id="aa-status" style="width:100%">' +
            '<option value="suspected">Suspected</option><option value="compromised">Compromised</option><option value="clean">Clean</option><option value="rotated">Rotated</option><option value="disabled">Disabled</option>' +
          '</select></div>' +
        '</div>' +
        '<label class="checkbox-row"><input type="checkbox" id="aa-priv"/><span>Privileged / high-value identity</span></label>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="aa-ok">Add Account</button>'
    );
    var submit = function() {
      var name = document.getElementById('aa-name').value.trim();
      if (!name) { GHOST.toast('Account name required', 'err'); return; }
      var acct = {
        id: genId(), name: name,
        type: document.getElementById('aa-type').value,
        upn: document.getElementById('aa-upn').value.trim(),
        sid: '',
        scope: document.getElementById('aa-scope').value,
        status: document.getElementById('aa-status').value,
        privileged: document.getElementById('aa-priv').checked,
        notes: ''
      };
      st.accounts.push(acct);
      st.selAccount = acct.id;
      save(); refresh(); res.close();
      GHOST.toast('Account added', 'ok');
    };
    document.getElementById('aa-ok').onclick = submit;
    document.getElementById('aa-name').onkeydown = function(e) { if (e.key === 'Enter') submit(); };
    document.getElementById('aa-name').focus();
  };

  // ── 8. Decision / Comms Modal ──

  GHOST.showDecisionModal = function() {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'Log Decision / Comms',
      null,
      '<div class="form-stack">' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="od-type">Entry Type</label><select class="select" id="od-type" style="width:100%">' +
            GHOST.DEC_TYPES.map(function(t) { return '<option value="' + t.id + '">' + t.label + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="od-ts">UTC Timestamp</label><input class="input input-mono" id="od-ts" value="' + esc(GHOST.formatDate(new Date())) + '"/></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="od-author">Author</label><input class="input" id="od-author" value="' + esc((st.meta && st.meta.analyst) || '') + '"/></div>' +
        '<div class="field"><label class="field-label" for="od-text">Details</label><textarea class="textarea" id="od-text" rows="4" placeholder="Isolated JUMP-SRV02 per CISO approval…"></textarea></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="od-ok">Log Entry</button>'
    );
    document.getElementById('od-ok').onclick = function() {
      var text = document.getElementById('od-text').value.trim();
      if (!text) return;
      st.decisions.push({
        id: genId(),
        type: document.getElementById('od-type').value,
        ts: document.getElementById('od-ts').value.trim() || GHOST.formatDate(new Date()),
        author: document.getElementById('od-author').value.trim(),
        text: text
      });
      save(); refresh(); res.close();
      GHOST.toast('Decision logged', 'ok');
    };
    document.getElementById('od-text').focus();
  };

  // ── 9. Evidence Item Modal ──

  GHOST.showEvidenceModal = function() {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'Log Evidence Item',
      'Metadata only — paths, SHA-256 hashes, and tickets',
      '<div class="form-stack">' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="oe-type">Type</label><select class="select" id="oe-type" style="width:100%">' +
            GHOST.EVIDENCE_TYPES.map(function(t) { return '<option value="' + t.id + '">' + t.label + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="oe-at">Acquired (UTC)</label><input class="input input-mono" id="oe-at" value="' + esc(GHOST.formatDate(new Date())) + '"/></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="oe-label">Label</label><input class="input" id="oe-label" placeholder="WORKSTATION-07 memory image"/></div>' +
        '<div class="field"><label class="field-label" for="oe-hash">SHA-256 Hash</label><input class="input input-mono" id="oe-hash" placeholder="a3f1d2c9…"/></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="oe-loc">Location / Ticket</label><input class="input" id="oe-loc" placeholder="JIRA-4412 or evidence share"/></div>' +
          '<div class="field"><label class="field-label" for="oe-by">Acquired By</label><input class="input" id="oe-by" value="' + esc((st.meta && st.meta.analyst) || '') + '"/></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="oe-notes">Chain of Custody Notes</label><textarea class="textarea" id="oe-notes" rows="2"></textarea></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="oe-ok">Add Item</button>',
      520
    );
    document.getElementById('oe-ok').onclick = function() {
      var label = document.getElementById('oe-label').value.trim();
      if (!label) return;
      st.evidence.push({
        id: genId(),
        type: document.getElementById('oe-type').value,
        label: label,
        hash: document.getElementById('oe-hash').value.trim(),
        location: document.getElementById('oe-loc').value.trim(),
        acquiredAt: document.getElementById('oe-at').value.trim() || GHOST.formatDate(new Date()),
        acquiredBy: document.getElementById('oe-by').value.trim(),
        notes: document.getElementById('oe-notes').value.trim()
      });
      save(); refresh(); res.close();
      GHOST.toast('Evidence logged', 'ok');
    };
    document.getElementById('oe-label').focus();
  };

  // ── 10. Custom Containment Task Modal ──

  GHOST.showCustomTaskModal = function() {
    var st = S();
    if (!st) return;
    if (GHOST.ensureContainmentState) GHOST.ensureContainmentState();
    var res = mountModal(
      'Add Containment Task',
      null,
      '<div class="form-stack">' +
        '<div class="field"><label class="field-label" for="ct-t-lbl">Task Description</label><input class="input" id="ct-t-lbl" placeholder="Reset krbtgt twice (10h apart)"/></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="ct-t-cat">Phase</label><select class="select" id="ct-t-cat" style="width:100%">' +
            '<option>Triage</option><option selected>Containment</option><option>Eradication</option><option>Recovery</option><option>Post-IR</option>' +
          '</select></div>' +
          '<div class="field"><label class="field-label" for="ct-t-scope">Target</label><select class="select" id="ct-t-scope" style="width:100%">' +
            '<option value="global">Case-Wide</option>' +
            st.devices.map(function(d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="ct-t-ok">Add Task</button>'
    );
    document.getElementById('ct-t-ok').onclick = function() {
      var label = document.getElementById('ct-t-lbl').value.trim();
      if (!label) return;
      var scope = document.getElementById('ct-t-scope').value;
      var task = { id: genId(), label: label, category: document.getElementById('ct-t-cat').value, done: false, ts: null };
      if (scope === 'global') st.containment.global.tasks.push(task);
      else if (st.containment.devices[scope]) st.containment.devices[scope].tasks.push(task);
      save(); refresh(); res.close();
      GHOST.toast('Task added', 'ok');
    };
    document.getElementById('ct-t-lbl').focus();
  };

  // ── 11. New Hypothesis Modal ──

  GHOST.showTheoryModal = function() {
    var st = S();
    if (!st) return;
    var res = mountModal(
      'New Hypothesis',
      null,
      '<div class="form-stack">' +
        '<div class="field"><label class="field-label" for="nt-title">Hypothesis</label><input class="input" id="nt-title" placeholder="Initial access via spearphish + Quick Assist"/></div>' +
        '<div class="field"><label class="field-label" for="nt-conf">Confidence</label><select class="select" id="nt-conf" style="width:100%">' +
          '<option>Possible</option><option>Likely</option><option>Confirmed</option><option>Ruled Out</option>' +
        '</select></div>' +
        '<div class="field"><label class="field-label" for="nt-body">Supporting Analysis</label><textarea class="textarea" id="nt-body" rows="4" placeholder="Explain what supports or challenges this theory…"></textarea></div>' +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="nt-ok">Create</button>'
    );
    document.getElementById('nt-ok').onclick = function() {
      var title = document.getElementById('nt-title').value.trim();
      if (!title) return;
      var th = { id: genId(), title: title, confidence: document.getElementById('nt-conf').value, body: document.getElementById('nt-body').value.trim(), evidence: [] };
      if (!st.theories) st.theories = [];
      st.theories.push(th);
      save();
      if (GHOST.selectTheory) GHOST.selectTheory(th.id);
      refresh(); res.close();
      GHOST.toast('Hypothesis created', 'ok');
    };
    document.getElementById('nt-title').focus();
  };

  // ── 12. Link Evidence to Hypothesis Modal ──

  GHOST.showEvidenceLinkModal = function(theory, onSave) {
    var st = S();
    if (!st) return;
    var all = [];
    st.devices.forEach(function(d) { (d.events || []).forEach(function(ev) { all.push({ ev: ev, dev: d }); }); });
    all.sort(function(a, b) { return (a.ev.ts || '').localeCompare(b.ev.ts || ''); });
    var linked = new Set(theory.evidence || []);

    var res = mountModal(
      'Link Supporting Evidence',
      theory.title,
      '<div class="ioc-link-list" style="max-height:300px">' +
        (all.length
          ? all.map(function(item) {
              return '<label class="ioc-link-item"><input type="checkbox" value="' + esc(item.ev.id) + '"' + (linked.has(item.ev.id) ? ' checked' : '') + '/>' +
                '<span class="ev-dev">' + esc(item.dev.name) + '</span>' +
                '<span class="ev-ts">' + esc((item.ev.ts || '').slice(11)) + '</span>' +
                '<span class="flex-1" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(item.ev.action) + '</span></label>';
            }).join('')
          : '<span class="muted-meta">No timeline events available</span>') +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="le-ok">Apply</button>',
      560
    );
    document.getElementById('le-ok').onclick = function() {
      theory.evidence = Array.from(res.ov.querySelectorAll('input:checked')).map(function(cb) { return cb.value; });
      res.close();
      if (onSave) onSave();
      GHOST.toast('Evidence linked', 'ok');
    };
  };

  // ── 13. Auto-Link IOC to Events Modal ──

  GHOST.showIOCAutoLinkModal = function(ioc) {
    var st = S();
    if (!st) return;
    var matches = [];
    st.devices.forEach(function(d) {
      (d.events || []).forEach(function(ev) {
        if ((ev.action || '').toLowerCase().indexOf((ioc.value || '').toLowerCase()) !== -1) matches.push({ ev: ev, dev: d });
      });
    });
    if (!matches.length) { GHOST.toast('No timeline events mention this IOC'); return; }

    var res = mountModal(
      'Auto-Link Indicator',
      'Found ' + matches.length + ' event(s) mentioning ' + ioc.value,
      '<div class="ioc-link-list" style="max-height:280px">' +
        matches.map(function(m) {
          return '<label class="ioc-link-item"><input type="checkbox" value="' + esc(m.ev.id) + '"' + ((m.ev.iocs || []).indexOf(ioc.id) !== -1 ? ' checked' : '') + '/>' +
            '<span class="ev-dev">' + esc(m.dev.name) + '</span>' +
            '<span class="ev-ts">' + esc((m.ev.ts || '').slice(11)) + '</span>' +
            '<span class="flex-1" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(m.ev.action) + '</span></label>';
        }).join('') +
      '</div>',
      '<button type="button" class="btn btn-ghost" data-m-close="1">Cancel</button><button type="button" class="btn btn-primary" id="al-ok">Apply Links</button>',
      560
    );
    document.getElementById('al-ok').onclick = function() {
      res.ov.querySelectorAll('input[type="checkbox"]').forEach(function(cb) {
        var eid = cb.value;
        st.devices.forEach(function(d) {
          var ev = (d.events || []).find(function(e) { return e.id === eid; });
          if (!ev) return;
          if (!ev.iocs) ev.iocs = [];
          if (cb.checked && ev.iocs.indexOf(ioc.id) === -1) ev.iocs.push(ioc.id);
          if (!cb.checked) ev.iocs = ev.iocs.filter(function(id) { return id !== ioc.id; });
        });
      });
      save(); refresh(); res.close();
      GHOST.toast('IOC links updated', 'ok');
    };
  };

  // ── 14. Shortcuts Help Modal ──

  GHOST.showShortcutsModal = function() {
    mountModal(
      'Keyboard & Canvas Shortcuts',
      'Speed up live incident triage',
      '<div class="shortcut-grid">' +
        '<kbd>E</kbd><span>Quick-log an event from anywhere</span>' +
        '<kbd>Ctrl+Shift+S</kbd><span>Open Screenshot OCR intake modal</span>' +
        '<kbd>Ctrl+V</kbd><span>Paste screenshot image onto canvas (auto-OCR) or text as a note</span>' +
        '<kbd>V</kbd><span>Canvas Select &amp; Move mode</span>' +
        '<kbd>C</kbd><span>Canvas Connect two nodes</span>' +
        '<kbd>D</kbd><span>Canvas Freehand Draw mode</span>' +
        '<kbd>N</kbd><span>Add new Note card on canvas</span>' +
        '<kbd>Space + Drag</kbd><span>Pan canvas viewport</span>' +
        '<kbd>Delete</kbd><span>Delete selected canvas node, note, screenshot, or stroke</span>' +
        '<kbd>Ctrl + / -</kbd><span>Adjust UI scale</span>' +
      '</div>',
      '<button type="button" class="btn btn-primary" data-m-close="1">Got it</button>',
      460
    );
  };

  // ── 15. Alert Intake Modal (JSON / Syslog / CEF) ──

  function parseAlertJSON(raw) {
    var st = S();
    var events = [], iocs = [];
    var jsonObj = null;
    try { jsonObj = JSON.parse(raw); } catch (e) {}
    var records = jsonObj ? (Array.isArray(jsonObj) ? jsonObj : [jsonObj]) : [];

    var tsF = ['TimeGenerated', 'timestamp', 'EventTime', 'time', 'CreatedTime', 'DetectionTime', 'IncidentCreationTime', '@timestamp', 'eventTime', 'event_time', 'SystemTime'];
    var actF = ['Activity', 'Description', 'Title', 'AlertDisplayName', 'description', 'activity', 'EventData', 'message', 'msg', 'CommandLine', 'ProcessCommandLine', 'Details', 'RuleName', 'AlertTitle'];
    var hostF = ['Computer', 'DeviceName', 'HostName', 'hostname', 'ComputerName', 'WorkstationName', 'host', 'device', 'AffectedDevice', 'InitiatingProcessMachineName'];
    var sevF = ['AlertSeverity', 'Severity', 'severity', 'Priority', 'RiskScore', 'sev'];
    var ipF = ['IpAddress', 'RemoteIP', 'SourceIP', 'DestinationIP', 'RemoteUrl', 'ip', 'src_ip', 'dest_ip', 'ClientIP', 'InitiatingProcessRemoteIP'];
    var srcF = ['Provider', 'SourceSystem', 'DataSource', 'Category', 'source', 'product', 'LogSource'];
    var hashF = ['SHA256', 'SHA1', 'MD5', 'FileHash', 'InitiatingProcessSHA256', 'FileHashSHA256'];
    var fileF = ['FileName', 'ProcessName', 'InitiatingProcessFileName', 'ImageLoaded', 'TargetFilename', 'file_name'];

    var pick = function(obj, fields) {
      for (var i = 0; i < fields.length; i++) {
        var f = fields[i];
        if (obj[f] !== undefined && obj[f] !== null && obj[f] !== '') return String(obj[f]);
      }
      return null;
    };

    if (records.length) {
      records.forEach(function(obj) {
        var flat = {};
        Object.keys(obj).forEach(function(k) {
          if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
            Object.keys(obj[k]).forEach(function(k2) { flat[k + '_' + k2] = obj[k][k2]; });
          }
          flat[k] = obj[k];
        });
        var ts = (pick(flat, tsF) || new Date().toISOString()).replace('T', ' ').slice(0, 19);
        var act = pick(flat, actF) || 'Alert — see raw data';
        var host = pick(flat, hostF);
        var sev = (pick(flat, sevF) || 'medium').toLowerCase().replace('informational', 'info');
        var src = pick(flat, srcF) || 'Alert Intake';
        var ip = pick(flat, ipF), hash = pick(flat, hashF), file = pick(flat, fileF);

        events.push({
          id: genId(), ts: ts, action: act, severity: sev, source: src,
          mitre: GHOST.suggestMitre ? GHOST.suggestMitre(act) : [], iocs: [], _host: host
        });

        var addIoc = function(type, val) {
          if (!val) return;
          if (st.iocs.some(function(i) { return i.value === val; }) || iocs.some(function(i) { return i.value === val; })) return;
          iocs.push({ id: genId(), type: type, value: val, notes: 'Extracted from alert', intel: null, status: 'suspicious' });
        };
        if (ip && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|0\.0\.0\.0)/.test(ip)) addIoc('ip', ip);
        addIoc('hash', hash);
        addIoc('file', file);
      });
    } else {
      events = GHOST.parseText(raw);
      iocs = GHOST.extractIOCs(raw, st ? st.iocs : [], { files: true, emails: true });
    }
    return { events: events, iocs: iocs };
  }

  function populateIntakeDevSel() {
    var st = S(), sel = document.getElementById('intake-dev-sel');
    if (!st || !sel) return;
    sel.innerHTML = '<option value="">— assign to device —</option>' +
      st.devices.map(function(d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + '</option>'; }).join('');
    if (parsedIntakeEvents.length && parsedIntakeEvents[0]._host) {
      var hint = parsedIntakeEvents[0]._host.toLowerCase();
      var match = st.devices.find(function(d) { return d.name.toLowerCase().indexOf(hint) !== -1 || hint.indexOf(d.name.toLowerCase()) !== -1; });
      if (match) sel.value = match.id;
    }
  }

  function renderIntakePreview(events, iocs) {
    var el = document.getElementById('intake-preview');
    var commit = document.getElementById('intake-commit');
    if (!events.length && !iocs.length) {
      el.innerHTML = '<div style="color:var(--danger);font-size:0.86rem;padding:12px">Could not parse any events. Try JSON or syslog lines.</div>';
      commit.disabled = true;
      return;
    }
    var h = '';
    if (events.length) {
      h += '<div class="field-label" style="margin-bottom:8px">' + events.length + ' Event' + (events.length === 1 ? '' : 's') + ' Parsed</div>';
      events.forEach(function(ev) {
        h += '<div class="intake-ev-card ' + esc(ev.severity) + '">' +
          '<div class="intake-field"><span class="intake-field-key">Timestamp</span><span class="intake-field-val input-mono">' + esc(ev.ts) + '</span></div>' +
          '<div class="intake-field"><span class="intake-field-key">Action</span><span class="intake-field-val">' + esc(ev.action) + '</span></div>' +
          '<div class="intake-field"><span class="intake-field-key">Severity</span><span class="intake-field-val">' + esc(ev.severity) + '</span></div>' +
          (ev._host ? '<div class="intake-field"><span class="intake-field-key">Host hint</span><span class="intake-field-val" style="color:var(--warning)">' + esc(ev._host) + '</span></div>' : '') +
        '</div>';
      });
    }
    if (iocs.length) {
      h += '<div class="field-label" style="margin:12px 0 8px">' + iocs.length + ' IOC' + (iocs.length === 1 ? '' : 's') + ' Extracted</div>';
      iocs.forEach(function(i) {
        var m = GHOST.TYPE_META[i.type] || { label: i.type };
        h += '<div class="bar-group" style="margin-bottom:6px"><span class="type-tag">' + esc(m.label) + '</span><span class="input-mono" style="font-size:0.78rem;word-break:break-all">' + esc(i.value) + '</span></div>';
      });
    }
    el.innerHTML = h;
    commit.disabled = false;
  }

  GHOST.openIntakeModal = function() {
    var modal = document.getElementById('intake-modal');
    if (!modal) return;
    populateIntakeDevSel();
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    setTimeout(function() { document.getElementById('intake-raw').focus(); }, 30);
  };

  GHOST.closeIntakeModal = function() {
    var modal = document.getElementById('intake-modal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  };

  GHOST.wireIntakeModal = function() {
    var modal = document.getElementById('intake-modal');
    if (!modal) return;
    modal.onclick = function(e) { if (e.target === modal) GHOST.closeIntakeModal(); };
    document.getElementById('intake-modal-x').onclick = GHOST.closeIntakeModal;
    document.getElementById('intake-parse').onclick = function() {
      var raw = document.getElementById('intake-raw').value.trim();
      if (!raw) { GHOST.toast('Paste alert data first', 'err'); return; }
      var parsed = parseAlertJSON(raw);
      parsedIntakeEvents = parsed.events;
      parsedIntakeIOCs = parsed.iocs;
      renderIntakePreview(parsed.events, parsed.iocs);
      populateIntakeDevSel();
    };
    document.getElementById('intake-clear').onclick = function() {
      document.getElementById('intake-raw').value = '';
      document.getElementById('intake-preview').innerHTML = '<div class="empty-state empty-compact"><div class="empty-desc">Paste raw alert JSON or log lines and click Parse</div></div>';
      document.getElementById('intake-commit').disabled = true;
      parsedIntakeEvents = []; parsedIntakeIOCs = [];
    };
    document.getElementById('intake-commit').onclick = function() {
      var st = S(), devId = document.getElementById('intake-dev-sel').value;
      if (!st || !devId) { GHOST.toast('Select a target device', 'err'); return; }
      var dev = st.devices.find(function(d) { return d.id === devId; });
      if (!dev) return;
      var cleaned = parsedIntakeEvents.map(function(ev) { var c = Object.assign({}, ev); delete c._host; return c; });
      dev.events.push.apply(dev.events, cleaned);
      var newIocs = parsedIntakeIOCs.filter(function(i) { return !st.iocs.some(function(x) { return x.value === i.value; }); });
      st.iocs.push.apply(st.iocs, newIocs);
      newIocs.forEach(function(ioc) { if (GHOST.autoLinkIOC) GHOST.autoLinkIOC(ioc, cleaned); });
      save(); refresh();
      GHOST.toast('+' + cleaned.length + ' event(s), +' + newIocs.length + ' IOC(s) added to ' + dev.name, 'ok');
      document.getElementById('intake-commit').disabled = true;
      parsedIntakeEvents = []; parsedIntakeIOCs = [];
      GHOST.closeIntakeModal();
    };
  };
})();
