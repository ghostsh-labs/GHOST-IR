/**
 * GHOST//IR — Shared utilities, parsing, IOC extraction & semantic helpers
 */
window.GHOST = window.GHOST || {};

/** Escape HTML special chars for safe text or attribute interpolation. */
GHOST.esc = function(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

GHOST.genId = function() {
  return 'x' + Math.random().toString(36).slice(2, 9);
};

GHOST.toast = function(msg, type) {
  type = type || '';
  var ex = document.querySelector('.toast');
  if (ex) ex.remove();
  var t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(function() { t.remove(); }, 2550);
};

GHOST.parseText = function(txt) {
  var tsRe = /(\d{4}[-\/]\d{2}[-\/]\d{2}[\sT]\d{2}:\d{2}(?::\d{2})?)/;
  var sevRe = /(critical|high|medium|low|info)/i;
  var srcRe = /(sentinel|defender|sysmon|eventlog|event log|firewall|crowdstrike|splunk|siem|edr|winevt|zeek|suricata)/i;
  return String(txt || '').split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 4; }).map(function(line) {
    var tsM = line.match(tsRe), sevM = line.match(sevRe), srcM = line.match(srcRe);
    var ts = tsM ? tsM[1].replace('T', ' ').slice(0, 19) : new Date().toISOString().slice(0, 19).replace('T', ' ');
    var clean = line.replace(tsRe, '').replace(sevRe, '').replace(srcRe, '').replace(/[|\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
    var action = clean || line;
    var mitre = GHOST.suggestMitre ? GHOST.suggestMitre(action) : [];
    return {
      id: GHOST.genId(),
      ts: ts,
      action: action,
      severity: sevM ? sevM[1].toLowerCase() : 'info',
      source: srcM ? srcM[1] : 'Manual',
      mitre: mitre,
      iocs: []
    };
  });
};

// File extensions that look like TLDs in OCR text and are not domains.
var NOT_TLDS = /^(exe|dll|sys|ps1|psm1|bat|cmd|vbs|vbe|js|jse|hta|msi|lnk|scr|jar|zip|rar|7z|iso|img|txt|log|csv|json|xml|html?|php|aspx?|jsp|py|sh|pdf|docx?|xlsx?|pptx?|rtf|png|jpe?g|gif|bmp|webp|tmp|dat|bin|db|ini|cfg|conf|yml|yaml|evtx|pf|cab|dmp|vmdk|ova)$/i;

/** Pull IOCs out of free text. opts.files / opts.emails include those types. */
GHOST.extractIOCs = function(txt, existing, opts) {
  existing = existing || [];
  opts = opts || {};
  txt = GHOST.refang ? GHOST.refang(txt) : String(txt || '');
  var ipRe = /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g;
  var urlRe = /https?:\/\/[^\s"'<>\])}]+/gi;
  var sha256 = /\b[a-fA-F0-9]{64}\b/g;
  var sha1 = /\b[a-fA-F0-9]{40}\b/g;
  var md5 = /\b[a-fA-F0-9]{32}\b/g;
  var domRe = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24})\b/gi;
  var emailRe = /\b[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,24}\b/g;
  var fileRe = /\b[\w.-]{1,120}\.(?:exe|dll|ps1|bat|cmd|vbs|hta|msi|lnk|scr|jar|js|iso|zip|7z|rar)\b/gi;

  var found = [];
  var seen = new Set(existing.map(function(i) { return (i.value || '').toLowerCase(); }));

  function addU(type, val, notes) {
    notes = notes || 'Auto-extracted';
    var key = val.toLowerCase();
    if (!seen.has(key) && val.length < 300) {
      seen.add(key);
      found.push({ id: GHOST.genId(), type: type, value: val, notes: notes, intel: null, status: 'suspicious' });
    }
  }
  function isPrivate(ip) {
    var p = ip.split('.').map(Number);
    return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) ||
      (p[0] === 169 && p[1] === 254) || p[0] >= 224;
  }

  (txt.match(sha256) || []).forEach(function(v) { addU('hash', v.toLowerCase(), 'SHA-256'); });
  (txt.match(sha1) || []).forEach(function(v) { addU('hash', v.toLowerCase(), 'SHA-1'); });
  (txt.match(md5) || []).forEach(function(v) { addU('hash', v.toLowerCase(), 'MD5'); });
  (txt.match(urlRe) || []).map(function(v) { return v.replace(/[.,;:]+$/, ''); }).forEach(function(v) { addU('url', v); });
  if (opts.emails) (txt.match(emailRe) || []).forEach(function(v) { addU('email', v.toLowerCase()); });
  (txt.match(ipRe) || []).filter(function(v) { return !isPrivate(v); }).forEach(function(v) { addU('ip', v); });

  var emailDomains = new Set((txt.match(emailRe) || []).map(function(e) { return e.split('@')[1].toLowerCase(); }));
  var m;
  domRe.lastIndex = 0;
  while ((m = domRe.exec(txt))) {
    var v = m[0].toLowerCase(), tld = m[1];
    if (NOT_TLDS.test(tld) || /^\d+(\.\d+)+$/.test(v) || v.split('.').length < 2) continue;
    if (txt[m.index - 1] === '@' && !opts.emails) continue;
    if (emailDomains.has(v) && opts.emails) continue;
    addU('domain', v);
  }
  if (opts.files) (txt.match(fileRe) || []).forEach(function(v) {
    if (!/^https?:/i.test(v)) addU('file', v);
  });
  return found;
};

GHOST.TYPE_META = {
  ip:     { label: 'IP',     pill: 'type-tag', color: '#0099cc' },
  url:    { label: 'URL',    pill: 'type-tag', color: '#0099cc' },
  hash:   { label: 'HASH',   pill: 'type-tag', color: '#0099cc' },
  file:   { label: 'FILE',   pill: 'type-tag', color: '#0099cc' },
  domain: { label: 'DOMAIN', pill: 'type-tag', color: '#0099cc' },
  email:  { label: 'EMAIL',  pill: 'type-tag', color: '#0099cc' }
};

GHOST.iocStatusColor = function(status) {
  var s = status || 'unknown';
  if (s === 'malicious') return '#f26386';
  if (s === 'suspicious') return '#e2a93b';
  if (s === 'blocked') return '#7ea8f8';
  if (s === 'hunting') return '#00d4ff';
  if (s === 'benign') return '#36dca2';
  return '#586980';
};

GHOST.SCOPE_OPTS = [
  { id: 'confirmed', label: 'Confirmed', pill: 'pill-danger', color: '#ff3366' },
  { id: 'suspected', label: 'Suspected', pill: 'pill-warn', color: '#ffaa00' },
  { id: 'unknown', label: 'Unknown', pill: 'pill-primary', color: '#00d4ff' },
  { id: 'out', label: 'Out of scope', pill: 'pill-muted', color: '#586980' }
];

GHOST.IOC_STATUS_OPTS = [
  { id: 'malicious', label: 'Malicious', pill: 'pill-danger' },
  { id: 'suspicious', label: 'Suspicious', pill: 'pill-warn' },
  { id: 'hunting', label: 'Hunting', pill: 'pill-primary' },
  { id: 'blocked', label: 'Blocked', pill: 'pill-purple' },
  { id: 'benign', label: 'Benign', pill: 'pill-success' },
  { id: 'noise', label: 'Noise', pill: 'pill-muted' },
  { id: 'unknown', label: 'Unknown', pill: 'pill-muted' }
];

GHOST.ACCT_STATUS_OPTS = [
  { id: 'compromised', label: 'Compromised', pill: 'pill-danger' },
  { id: 'suspected', label: 'Suspected', pill: 'pill-warn' },
  { id: 'rotated', label: 'Rotated', pill: 'pill-success' },
  { id: 'disabled', label: 'Disabled', pill: 'pill-purple' },
  { id: 'clean', label: 'Clean', pill: 'pill-primary' }
];

GHOST.ACCT_TYPE_OPTS = [
  { id: 'user', label: 'User' },
  { id: 'service', label: 'Service' },
  { id: 'admin', label: 'Admin / Privileged' },
  { id: 'cloud', label: 'Cloud / Entra' }
];

GHOST.DEVICE_META = {
  workstation: { label: 'Workstation', icon: 'workstation', color: '#00d4ff' },
  dc: { label: 'Domain controller', icon: 'server', color: '#e2ad55' },
  server: { label: 'Server', icon: 'server', color: '#a78bfa' },
  network: { label: 'Network', icon: 'network', color: '#00ffaa' },
  external: { label: 'External', icon: 'external', color: '#ff3366' }
};

GHOST.sevClass = function(s) {
  return (s === 'critical' || s === 'high') ? 'sh' : s === 'medium' ? 'sm' : s === 'low' ? 'sl' : 'si';
};

GHOST.sevPill = function(s) {
  return (s === 'critical' || s === 'high') ? 'pill-danger' : s === 'medium' ? 'pill-warn' : s === 'low' ? 'pill-success' : 'pill-muted';
};

GHOST.sevColor = function(s) {
  return (s === 'critical' || s === 'high') ? '#ff3366' : s === 'medium' ? '#ffaa00' : s === 'low' ? '#00ffaa' : '#00d4ff';
};

GHOST.scopeBadgeHtml = function(scope) {
  var o = GHOST.SCOPE_OPTS.find(function(x) { return x.id === (scope || 'unknown'); }) || GHOST.SCOPE_OPTS[2];
  return '<span class="pill ' + o.pill + '">' + GHOST.esc(o.label) + '</span>';
};

GHOST.iocStatusBadgeHtml = function(status) {
  var o = GHOST.IOC_STATUS_OPTS.find(function(x) { return x.id === (status || 'unknown'); }) || GHOST.IOC_STATUS_OPTS[6];
  return '<span class="pill ' + o.pill + '">' + GHOST.esc(o.label) + '</span>';
};

GHOST.acctStatusBadgeHtml = function(status) {
  var o = GHOST.ACCT_STATUS_OPTS.find(function(x) { return x.id === (status || 'clean'); }) || GHOST.ACCT_STATUS_OPTS[4];
  return '<span class="pill ' + o.pill + '">' + GHOST.esc(o.label) + '</span>';
};

GHOST.defang = function(ioc) {
  var v = ioc.value || '';
  if (ioc.type === 'ip' || ioc.type === 'domain') return v.replace(/\.(?=[^.]*$)/, '[.]');
  if (ioc.type === 'url') {
    try {
      var u = new URL(v);
      var host = u.hostname.replace(/\.(?=[^.]*$)/, '[.]');
      return v.replace(/^http/i, 'hxxp').replace(u.hostname, host);
    } catch (e) {
      return v.replace(/^http/i, 'hxxp');
    }
  }
  if (ioc.type === 'email') return v.replace('@', '[@]');
  return v;
};

GHOST.timeDiff = function(ts1, ts2) {
  try {
    var d1 = new Date(ts1.replace(' ', 'T') + 'Z');
    var d2 = new Date(ts2.replace(' ', 'T') + 'Z');
    var diff = Math.abs(d2 - d1) / 1000;
    var h = Math.floor(diff / 3600), mm = Math.floor((diff % 3600) / 60), ss = Math.floor(diff % 60);
    if (h > 0) return h + 'h ' + mm + 'm';
    if (mm > 0) return mm + 'm ' + ss + 's';
    return ss + 's';
  } catch (e) { return '?'; }
};

GHOST.formatDate = function(d) {
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

GHOST.nextCaseId = function() {
  var year = new Date().getFullYear();
  var n = String(Math.floor(Math.random() * 900) + 100);
  return 'IR-' + year + '-' + n;
};

GHOST.downloadFile = function(filename, content, mime) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime || 'text/plain' }));
  a.download = filename;
  a.click();
  setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
};

window._toast = GHOST.toast;
