/**
 * GHOST//IR — Entities Views: Devices, IOCs & Accounts
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var LOOKUPS = {
    ip: [
      ['VirusTotal', 'https://www.virustotal.com/gui/ip-address/'],
      ['AbuseIPDB', 'https://www.abuseipdb.com/check/'],
      ['Shodan', 'https://www.shodan.io/host/'],
      ['GreyNoise', 'https://viz.greynoise.io/ip/'],
      ['OTX', 'https://otx.alienvault.com/indicator/ip/']
    ],
    domain: [
      ['VirusTotal', 'https://www.virustotal.com/gui/domain/'],
      ['urlscan', 'https://urlscan.io/search/#domain:'],
      ['crt.sh', 'https://crt.sh/?q='],
      ['OTX', 'https://otx.alienvault.com/indicator/domain/']
    ],
    hash: [
      ['VirusTotal', 'https://www.virustotal.com/gui/file/'],
      ['MalwareBazaar', 'https://bazaar.abuse.ch/browse.php?search=sha256%3A'],
      ['Hybrid Analysis', 'https://www.hybrid-analysis.com/search?query=']
    ],
    file: [
      ['VirusTotal Search', 'https://www.virustotal.com/gui/search/']
    ]
  };

  function S() { return GHOST.workspaceState; }
  function esc(s) { return GHOST.esc(s); }
  function save() { if (GHOST.saveActiveCase) GHOST.saveActiveCase(); }

  // ═══════════════════ DEVICES VIEW ═══════════════════

  function renderDevices() {
    var st = S();
    if (!st) return;
    var list = document.getElementById('dv-list');
    var tl = document.getElementById('dv-tl');
    if (!list || !tl) return;

    var q = ((document.getElementById('dv-search') || {}).value || '').trim().toLowerCase();
    var devs = (st.devices || []).filter(function(d) {
      return !q || (d.name + ' ' + d.type + ' ' + (d.scope || '')).toLowerCase().indexOf(q) !== -1;
    });

    list.innerHTML = '';
    if (!devs.length) {
      list.innerHTML = '<div class="muted-meta" style="padding:14px;text-align:center">' +
        (st.devices.length ? 'No matching hosts' : 'No hosts yet') + '</div>';
    }

    devs.forEach(function(d) {
      var meta = GHOST.DEVICE_META[d.type] || GHOST.DEVICE_META.workstation;
      var row = document.createElement('div');
      row.className = 'list-row' + (d.id === st.selDev ? ' sel' : '');
      row.innerHTML =
        '<div class="list-row-top">' +
          '<span style="color:' + meta.color + ';display:flex">' + GHOST.icon(meta.icon, 15) + '</span>' +
          '<span class="list-row-title mono">' + esc(d.name) + '</span>' +
          '<span class="count-pill">' + (d.events || []).length + '</span>' +
        '</div>' +
        '<div class="list-row-meta">' +
          '<span class="muted-meta" style="font-size:0.72rem;text-transform:capitalize">' + esc(d.type) + '</span>' +
          GHOST.scopeBadgeHtml(d.scope) +
        '</div>';
      row.onclick = function() { st.selDev = d.id; renderDevices(); };
      list.appendChild(row);
    });

    var dev = st.devices.find(function(d) { return d.id === st.selDev; });
    if (!dev) {
      tl.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('devices', 26) + '</div>' +
          '<div class="empty-title">Select a host</div>' +
          '<div class="empty-desc">Choose a device from the left sidebar or add a new host to inspect and log its timeline.</div>' +
        '</div>';
      return;
    }

    var meta = GHOST.DEVICE_META[dev.type] || GHOST.DEVICE_META.workstation;
    var sorted = (dev.events || []).slice().sort(function(a, b) { return (a.ts || '').localeCompare(b.ts || ''); });

    tl.innerHTML =
      '<div class="content-narrow">' +
        '<div class="detail-header">' +
          '<div>' +
            '<div class="detail-title">' +
              '<span style="color:' + meta.color + ';display:flex">' + GHOST.icon(meta.icon, 20) + '</span>' +
              '<span>' + esc(dev.name) + '</span>' +
              '<span class="pill pill-muted">' + esc(meta.label) + '</span>' +
            '</div>' +
            '<div class="muted-meta" style="margin-top:4px">' + sorted.length + ' event' + (sorted.length === 1 ? '' : 's') + ' logged</div>' +
          '</div>' +
          '<div class="bar-group">' +
            '<label class="field-label" for="dv-scope-sel">Scope</label>' +
            '<select class="select select-sm" id="dv-scope-sel">' +
              GHOST.SCOPE_OPTS.map(function(o) {
                return '<option value="' + o.id + '"' + ((dev.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="timeline-rail" id="dv-ev-rail"></div>' +
      '</div>';

    document.getElementById('dv-scope-sel').onchange = function(e) {
      dev.scope = e.target.value;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast(dev.name + ' scope → ' + dev.scope, 'ok');
    };

    var rail = document.getElementById('dv-ev-rail');
    if (!sorted.length) {
      rail.innerHTML =
        '<div class="empty-state empty-compact">' +
          '<div class="empty-desc">No events logged on ' + esc(dev.name) + ' yet. Paste events, run OCR, or use Manual Line above.</div>' +
        '</div>';
    } else {
      sorted.forEach(function(ev) {
        rail.appendChild(GHOST.buildEventCard(ev, true, dev, false));
      });
    }
  }

  // ═══════════════════ IOCs VIEW ═══════════════════

  function lookupLinksHtml(ioc) {
    var links = (LOOKUPS[ioc.type] || []).map(function(pair) {
      return [pair[0], pair[1] + encodeURIComponent(ioc.value)];
    });
    if (ioc.type === 'url') {
      try {
        var b64 = btoa(unescape(encodeURIComponent(ioc.value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
        links = [
          ['urlscan', 'https://urlscan.io/search/#' + encodeURIComponent(JSON.stringify(ioc.value))],
          ['VirusTotal', 'https://www.virustotal.com/gui/url/' + b64]
        ];
      } catch (e) {}
    }
    if (!links.length) return '';
    return '<div class="section-kicker">Pivot Links</div>' +
      '<div class="lookup-links">' +
        links.map(function(pair) {
          return '<a class="lookup-link" href="' + esc(pair[1]) + '" target="_blank" rel="noopener noreferrer">' +
            '<span>' + esc(pair[0]) + '</span>' + GHOST.icon('externalLink', 13) + '</a>';
        }).join('') +
      '</div>' +
      '<div class="intel-note">Links open in a new tab.</div>';
  }

  function renderIOCs() {
    var st = S();
    if (!st) return;
    var list = document.getElementById('ioc-list');
    var detail = document.getElementById('ioc-detail');
    var queryBtn = document.getElementById('ioc-query');
    if (!list || !detail) return;

    var q = ((document.getElementById('ioc-search') || {}).value || '').trim().toLowerCase();
    var rows = (st.iocs || []).filter(function(i) {
      return !q || (i.value + ' ' + i.type + ' ' + (i.notes || '') + ' ' + (i.status || '')).toLowerCase().indexOf(q) !== -1;
    });

    list.innerHTML = '';
    if (!rows.length) {
      list.innerHTML = '<div class="muted-meta" style="padding:14px;text-align:center">' +
        (st.iocs.length ? 'No matching IOCs' : 'No IOCs yet') + '</div>';
    }

    rows.forEach(function(ioc) {
      var meta = GHOST.TYPE_META[ioc.type] || { label: ioc.type, pill: 'pill-primary' };
      var row = document.createElement('div');
      row.className = 'list-row' + (ioc.id === st.selIoc ? ' sel' : '');
      row.innerHTML =
        '<div class="list-row-top">' +
          '<span class="type-tag">' + esc(meta.label) + '</span>' +
          '<span class="list-row-title mono">' + esc(ioc.value) + '</span>' +
        '</div>' +
        '<div class="list-row-meta">' +
          GHOST.iocStatusBadgeHtml(ioc.status) +
          (ioc.notes ? '<span class="list-row-sub">' + esc(ioc.notes) + '</span>' : '') +
        '</div>';
      row.onclick = function() { st.selIoc = ioc.id; renderIOCs(); };
      list.appendChild(row);
    });

    var ioc = (st.iocs || []).find(function(i) { return i.id === st.selIoc; });
    if (queryBtn) queryBtn.disabled = !ioc;

    if (!ioc) {
      detail.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('iocs', 26) + '</div>' +
          '<div class="empty-title">Select an indicator</div>' +
          '<div class="empty-desc">Pick an IOC from the registry, add one manually, or scan your clipboard for IPs, hashes, URLs, and domains.</div>' +
        '</div>';
      return;
    }

    var meta = GHOST.TYPE_META[ioc.type] || { label: ioc.type, pill: 'pill-primary' };
    var linkedEvs = [];
    st.devices.forEach(function(d) {
      (d.events || []).forEach(function(ev) {
        if (ev.iocs && ev.iocs.indexOf(ioc.id) !== -1) linkedEvs.push({ ev: ev, dev: d });
      });
    });

    var intelCards = '';
    if (ioc.intel && typeof ioc.intel === 'object' && !ioc.intel.error) {
      intelCards = '<div class="intel-grid">' +
        (ioc.intel.country ? '<div class="intel-card"><div class="ic-label">Location</div><div class="ic-val">' + esc((ioc.intel.city ? ioc.intel.city + ', ' : '') + ioc.intel.country) + '</div></div>' : '') +
        (ioc.intel.isp ? '<div class="intel-card"><div class="ic-label">ISP / Org</div><div class="ic-val">' + esc(ioc.intel.isp) + '</div></div>' : '') +
        (ioc.intel.as ? '<div class="intel-card"><div class="ic-label">ASN</div><div class="ic-val input-mono">' + esc(ioc.intel.as) + '</div></div>' : '') +
      '</div>';
    } else if (typeof ioc.intel === 'string' && ioc.intel) {
      intelCards = '<div class="intel-card" style="margin-bottom:14px"><div class="ic-label">Intel Note</div><div class="ic-val">' + esc(ioc.intel) + '</div></div>';
    }

    detail.innerHTML =
      '<div class="content-narrow">' +
        '<div class="surface-card">' +
          '<div class="detail-header">' +
            '<div style="min-width:0;flex:1">' +
              '<div class="bar-group" style="margin-bottom:6px">' +
                '<span class="type-tag">' + esc(meta.label) + '</span>' +
                GHOST.iocStatusBadgeHtml(ioc.status) +
              '</div>' +
              '<div class="detail-mono-val">' + esc(ioc.value) + '</div>' +
              '<div class="muted-meta" style="margin-top:4px;font-family:var(--font-mono);font-size:0.76rem">Defanged: ' + esc(GHOST.defang(ioc)) + '</div>' +
            '</div>' +
            '<div class="field" style="min-width:150px">' +
              '<label class="field-label" for="ioc-status-sel">Lifecycle Status</label>' +
              '<select class="select select-sm" id="ioc-status-sel">' +
                GHOST.IOC_STATUS_OPTS.map(function(o) {
                  return '<option value="' + o.id + '"' + ((ioc.status || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +

          '<div class="intel-note" id="vt-result">' + (ioc.vtReport ? 'VirusTotal · ' + esc(ioc.vtReport) : '') + '</div>' +
          intelCards +

          '<div class="field" style="margin-bottom:14px">' +
            '<label class="field-label" for="ioc-notes-in">Analyst Notes</label>' +
            '<textarea class="textarea" id="ioc-notes-in" rows="2" placeholder="Context, campaign attribution, block ticket…">' + esc(ioc.notes || '') + '</textarea>' +
          '</div>' +

          lookupLinksHtml(ioc) +

          '<div class="section-kicker">Linked Timeline Events (' + linkedEvs.length + ')</div>' +
          (linkedEvs.length
            ? '<div class="form-stack">' + linkedEvs.map(function(item) {
                return '<div class="th-evidence-item" style="cursor:pointer" data-jump-dev="' + esc(item.dev.id) + '">' +
                  '<span class="ev-ts">' + esc(item.ev.ts) + '</span>' +
                  '<span class="ev-dev">' + esc(item.dev.name) + '</span>' +
                  '<span class="flex-1" style="font-size:0.86rem;color:var(--text)">' + esc(item.ev.action) + '</span>' +
                '</div>';
              }).join('') + '</div>'
            : '<div class="muted-meta">Not linked to any events yet. Click Auto-Link Events above to scan timeline mentions.</div>') +
        '</div>' +
      '</div>';

    document.getElementById('ioc-status-sel').onchange = function(e) {
      ioc.status = e.target.value;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('IOC status → ' + ioc.status, 'ok');
    };
    document.getElementById('ioc-notes-in').onblur = function(e) {
      if (ioc.notes !== e.target.value.trim()) {
        ioc.notes = e.target.value.trim();
        save();
        renderIOCs();
      }
    };
    detail.querySelectorAll('[data-jump-dev]').forEach(function(el) {
      el.onclick = function() {
        st.selDev = el.getAttribute('data-jump-dev');
        if (GHOST.switchView) GHOST.switchView('dev');
      };
    });
  }

  // ═══════════════════ ACCOUNTS VIEW ═══════════════════

  function renderAccounts() {
    var st = S();
    if (!st) return;
    if (GHOST.normalizeCaseState) GHOST.normalizeCaseState(st);
    var list = document.getElementById('acct-list');
    var detail = document.getElementById('acct-detail');
    var countEl = document.getElementById('acct-count');
    if (!list || !detail) return;

    var fScope = (document.getElementById('acct-filter-scope') || {}).value || '';
    var fStatus = (document.getElementById('acct-filter-status') || {}).value || '';
    var q = ((document.getElementById('acct-search') || {}).value || '').trim().toLowerCase();

    var rows = (st.accounts || []).filter(function(a) {
      if (fScope && (a.scope || 'unknown') !== fScope) return false;
      if (fStatus && (a.status || 'clean') !== fStatus) return false;
      if (q && (a.name + ' ' + (a.upn || '') + ' ' + (a.notes || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    if (countEl) countEl.textContent = rows.length + ' account' + (rows.length === 1 ? '' : 's');

    list.innerHTML = '';
    if (!rows.length) {
      list.innerHTML = '<div class="muted-meta" style="padding:14px;text-align:center">' +
        (st.accounts.length ? 'No matching accounts' : 'No accounts yet') + '</div>';
    }

    rows.forEach(function(a) {
      var row = document.createElement('div');
      row.className = 'list-row' + (a.id === st.selAccount ? ' sel' : '');
      row.innerHTML =
        '<div class="list-row-top">' +
          '<span class="list-row-title mono">' + esc(a.name) + '</span>' +
          (a.privileged ? '<span class="pill pill-danger" title="Privileged">PRIV</span>' : '') +
        '</div>' +
        '<div class="list-row-meta">' +
          GHOST.scopeBadgeHtml(a.scope) +
          GHOST.acctStatusBadgeHtml(a.status) +
        '</div>';
      row.onclick = function() { st.selAccount = a.id; renderAccounts(); };
      list.appendChild(row);
    });

    var acct = (st.accounts || []).find(function(a) { return a.id === st.selAccount; });
    if (!acct) {
      detail.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-icon">' + GHOST.icon('accounts', 26) + '</div>' +
          '<div class="empty-title">Select an identity</div>' +
          '<div class="empty-desc">Track compromised users, service accounts, privileged admins, and cloud identities.</div>' +
        '</div>';
      return;
    }

    detail.innerHTML =
      '<div class="content-narrow">' +
        '<div class="surface-card">' +
          '<div class="detail-header">' +
            '<div>' +
              '<div class="detail-title">' +
                '<span class="input-mono" style="font-size:1.15rem">' + esc(acct.name) + '</span>' +
                (acct.privileged ? '<span class="pill pill-danger">Privileged</span>' : '') +
              '</div>' +
              '<div class="bar-group" style="margin-top:8px">' +
                GHOST.scopeBadgeHtml(acct.scope) +
                GHOST.acctStatusBadgeHtml(acct.status) +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="ad-save">Save Changes</button>' +
          '</div>' +

          '<div class="form-stack">' +
            '<div class="form-grid-2">' +
              '<div class="field"><label class="field-label" for="ad-name">Name / SAM</label><input class="input input-mono" id="ad-name" value="' + esc(acct.name) + '"/></div>' +
              '<div class="field"><label class="field-label" for="ad-type">Identity Type</label><select class="select" id="ad-type" style="width:100%">' +
                GHOST.ACCT_TYPE_OPTS.map(function(t) { return '<option value="' + t.id + '"' + (acct.type === t.id ? ' selected' : '') + '>' + t.label + '</option>'; }).join('') +
              '</select></div>' +
            '</div>' +
            '<div class="form-grid-2">' +
              '<div class="field"><label class="field-label" for="ad-upn">UPN / Email</label><input class="input input-mono" id="ad-upn" value="' + esc(acct.upn || '') + '" placeholder="user@corp.local"/></div>' +
              '<div class="field"><label class="field-label" for="ad-sid">SID / Object ID</label><input class="input input-mono" id="ad-sid" value="' + esc(acct.sid || '') + '" placeholder="S-1-5-21-…"/></div>' +
            '</div>' +
            '<div class="form-grid-2">' +
              '<div class="field"><label class="field-label" for="ad-scope">Scope</label><select class="select" id="ad-scope" style="width:100%">' +
                GHOST.SCOPE_OPTS.map(function(o) { return '<option value="' + o.id + '"' + ((acct.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="field"><label class="field-label" for="ad-status">Status</label><select class="select" id="ad-status" style="width:100%">' +
                GHOST.ACCT_STATUS_OPTS.map(function(o) { return '<option value="' + o.id + '"' + ((acct.status || 'clean') === o.id ? ' selected' : '') + '>' + o.label + '</option>'; }).join('') +
              '</select></div>' +
            '</div>' +
            '<label class="checkbox-row"><input type="checkbox" id="ad-priv"' + (acct.privileged ? ' checked' : '') + '/><span>Privileged / high-value identity (Domain Admin, Tier-0, Global Admin)</span></label>' +
            '<div class="field"><label class="field-label" for="ad-notes">Notes</label><textarea class="textarea" id="ad-notes" rows="4" placeholder="Session revocations, MFA state, password reset timestamp…">' + esc(acct.notes || '') + '</textarea></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('ad-save').onclick = function() {
      acct.name = document.getElementById('ad-name').value.trim() || acct.name;
      acct.type = document.getElementById('ad-type').value;
      acct.upn = document.getElementById('ad-upn').value.trim();
      acct.sid = document.getElementById('ad-sid').value.trim();
      acct.scope = document.getElementById('ad-scope').value;
      acct.status = document.getElementById('ad-status').value;
      acct.privileged = document.getElementById('ad-priv').checked;
      acct.notes = document.getElementById('ad-notes').value.trim();
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('Account saved', 'ok');
    };
  }

  // ── Auto-link helper ──

  GHOST.autoLinkIOC = function(ioc, eventsToScan) {
    var st = S();
    if (!st || !ioc) return [];
    var targets = eventsToScan || [];
    if (!targets.length) st.devices.forEach(function(d) { targets.push.apply(targets, d.events || []); });
    var val = (ioc.value || '').toLowerCase();
    if (!val) return [];
    const literal = val.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    const match = ['ip', 'domain', 'hash'].includes(ioc.type)
      ? new RegExp('(?:^|[^a-z0-9_.-])' + literal + '(?![a-z0-9_-]|\\.[a-z0-9])', 'i')
      : new RegExp(literal, 'i');
    const matches = targets.filter(event => match.test(GHOST.refang(event.action)));
    matches.forEach(function(ev) {
      if (!ev.iocs) ev.iocs = [];
      if (ev.iocs.indexOf(ioc.id) === -1) ev.iocs.push(ioc.id);
    });
    return matches;
  };

  // ── Exports & Wiring ──

  GHOST.renderDevView = renderDevices;
  GHOST.renderIOCView = renderIOCs;
  GHOST.renderAccountsView = renderAccounts;

  GHOST.wireEntitiesViews = function() {
    // Devices controls
    document.getElementById('dv-search').oninput = renderDevices;
    document.getElementById('dv-add').onclick = function() { if (GHOST.showDevModal) GHOST.showDevModal(); };
    document.getElementById('dv-clip').onclick = async function() {
      var st = S();
      if (!st || !st.selDev) { GHOST.toast('Select a device first'); return; }
      try {
        var txt = await navigator.clipboard.readText();
        var evs = GHOST.parseText(txt);
        if (!evs.length) { GHOST.toast('No parseable lines on clipboard'); return; }
        GHOST.addEventsToDevice(st.selDev, evs);
        GHOST.toast('Added ' + evs.length + ' event(s)', 'ok');
      } catch (e) { GHOST.toast('Clipboard access denied', 'err'); }
    };
    document.getElementById('dv-ocr').onclick = function() {
      GHOST.openScreenshotModal({
        onCommit: function(opts) { return GHOST.commitScreenshot(opts); }
      });
    };
    document.getElementById('dv-man-tog').onclick = function() {
      var bar = document.getElementById('dv-man');
      bar.hidden = !bar.hidden;
      if (!bar.hidden) document.getElementById('dv-man-in').focus();
    };
    var submitMan = function() {
      var st = S();
      if (!st || !st.selDev) { GHOST.toast('Select a device first'); return; }
      var inp = document.getElementById('dv-man-in');
      var v = inp.value.trim();
      if (!v) return;
      GHOST.addEventsToDevice(st.selDev, GHOST.parseText(v));
      inp.value = '';
    };
    document.getElementById('dv-man-add').onclick = submitMan;
    document.getElementById('dv-man-in').onkeydown = function(e) { if (e.key === 'Enter') submitMan(); };
    document.getElementById('dv-del').onclick = function() {
      var st = S();
      if (!st || !st.selDev) { GHOST.toast('Select a device first'); return; }
      var dev = st.devices.find(function(d) { return d.id === st.selDev; });
      if (!dev || !confirm('Delete host "' + dev.name + '" and its events?')) return;
      var rid = dev.id;
      st.devices = st.devices.filter(function(d) { return d.id !== rid; });
      st.edges = st.edges.filter(function(e) { return e.a !== rid && e.b !== rid; });
      st.canvasLinks = (st.canvasLinks || []).filter(function(l) {
        return !(l.aType === 'dev' && l.aId === rid) && !(l.bType === 'dev' && l.bId === rid);
      });
      st.selDev = null;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('Host deleted');
    };

    // IOC controls
    document.getElementById('ioc-search').oninput = renderIOCs;
    document.getElementById('ioc-add').onclick = function() { if (GHOST.showIOCModal) GHOST.showIOCModal(); };
    document.getElementById('ioc-query').onclick = async function() {
      var st = S();
      var ioc = st && st.iocs.find(function(i) { return i.id === st.selIoc; });
      if (!ioc) return;
      var df = GHOST.defang(ioc);
      try {
        await navigator.clipboard.writeText(df);
        GHOST.toast('Copied defanged: ' + df, 'ok');
      } catch (e) { GHOST.toast('Clipboard blocked', 'err'); }
    };
    document.getElementById('ioc-clip-scan').onclick = async function() {
      var st = S();
      if (!st) return;
      try {
        var t = await navigator.clipboard.readText();
        var found = GHOST.extractIOCs(t, st.iocs, { files: true, emails: true });
        if (!found.length) { GHOST.toast('No new IOCs found in clipboard'); return; }
        st.iocs.push.apply(st.iocs, found);
        var linked = 0;
        found.forEach(function(ioc) { linked += GHOST.autoLinkIOC(ioc, null).length; });
        save();
        if (GHOST.refreshAllViews) GHOST.refreshAllViews();
        GHOST.toast('+' + found.length + ' IOC(s) extracted · ' + linked + ' event(s) linked', 'ok');
      } catch (e) { GHOST.toast('Clipboard access denied', 'err'); }
    };
    document.getElementById('ioc-autolink').onclick = function() {
      var st = S();
      var ioc = st && st.iocs.find(function(i) { return i.id === st.selIoc; });
      if (!ioc) { GHOST.toast('Select an IOC first'); return; }
      if (GHOST.showIOCAutoLinkModal) GHOST.showIOCAutoLinkModal(ioc);
    };
    document.getElementById('ioc-del').onclick = function() {
      var st = S();
      if (!st || !st.selIoc) { GHOST.toast('Select an IOC first'); return; }
      var rid = st.selIoc;
      st.iocs = st.iocs.filter(function(i) { return i.id !== rid; });
      st.devices.forEach(function(d) {
        (d.events || []).forEach(function(ev) {
          if (ev.iocs) ev.iocs = ev.iocs.filter(function(id) { return id !== rid; });
        });
      });
      st.canvasLinks = (st.canvasLinks || []).filter(function(l) {
        return !(l.aType === 'ioc' && l.aId === rid) && !(l.bType === 'ioc' && l.bId === rid);
      });
      st.selIoc = null;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('IOC removed');
    };

    // Accounts controls
    document.getElementById('acct-search').oninput = renderAccounts;
    document.getElementById('acct-filter-scope').onchange = renderAccounts;
    document.getElementById('acct-filter-status').onchange = renderAccounts;
    document.getElementById('acct-add').onclick = function() { if (GHOST.showAccountModal) GHOST.showAccountModal(); };
    document.getElementById('acct-del').onclick = function() {
      var st = S();
      if (!st || !st.selAccount) { GHOST.toast('Select an account first'); return; }
      if (!confirm('Remove this account?')) return;
      st.accounts = st.accounts.filter(function(a) { return a.id !== st.selAccount; });
      st.selAccount = null;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('Account removed');
    };
  };
})();
