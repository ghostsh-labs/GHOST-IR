window.GHOST = window.GHOST || {};

GHOST.genId = function() {
  return 'x' + Math.random().toString(36).slice(2, 9);
};

GHOST.toast = function(msg, type) {
  type = type || '';
  const root = document.getElementById('app') || document.body;
  const ex = document.querySelector('.toast');
  if (ex) ex.remove();
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  root.appendChild(t);
  setTimeout(function() { t.remove(); }, 2500);
};

GHOST.parseText = function(txt) {
  const tsRe = /(\d{4}[-\/]\d{2}[-\/]\d{2}[\sT]\d{2}:\d{2}(?::\d{2})?)/;
  const sevRe = /(critical|high|medium|low|info)/i;
  const srcRe = /(sentinel|defender|sysmon|eventlog|event log|firewall|crowdstrike|splunk|siem|edr|winevt|zeek|suricata)/i;
  return txt.split('\n').map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 4; }).map(function(line) {
    const tsM = line.match(tsRe), sevM = line.match(sevRe), srcM = line.match(srcRe);
    const ts = tsM ? tsM[1].replace('T', ' ').slice(0, 19) : new Date().toISOString().slice(0, 19).replace('T', ' ');
    const clean = line.replace(tsRe, '').replace(sevRe, '').replace(srcRe, '').replace(/[|\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
    const action = clean || line;
    const mitre = GHOST.suggestMitre ? GHOST.suggestMitre(action) : [];
    return {
      id: GHOST.genId(), ts: ts, action: action,
      severity: sevM ? sevM[1].toLowerCase() : 'info',
      source: srcM ? srcM[1] : 'Screenshot',
      mitre: mitre, iocs: []
    };
  });
};

GHOST.extractIOCs = function(txt, existing) {
  existing = existing || [];
  const ipRe = /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g;
  const urlRe = /https?:\/\/[^\s"'<>]+/gi;
  const sha256 = /\b[a-fA-F0-9]{64}\b/g;
  const sha1 = /\b[a-fA-F0-9]{40}\b/g;
  const md5 = /\b[a-fA-F0-9]{32}\b/g;
  const domRe = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|io|ru|cn|xyz|info|biz|top|cc|tk|pw)\b/gi;
  const found = [];
  const seen = new Set(existing.map(function(i) { return i.value; }));
  function addU(type, val, notes) {
    notes = notes || 'Auto-extracted';
    if (!seen.has(val) && val.length < 300) {
      seen.add(val);
      found.push({ id: GHOST.genId(), type: type, value: val, notes: notes, intel: null, status: 'suspicious' });
    }
  }
  (txt.match(sha256) || []).forEach(function(v) { addU('hash', v, 'SHA-256'); });
  (txt.match(sha1) || []).forEach(function(v) { addU('hash', v, 'SHA-1'); });
  (txt.match(md5) || []).forEach(function(v) { addU('hash', v, 'MD5'); });
  (txt.match(urlRe) || []).forEach(function(v) { addU('url', v); });
  (txt.match(ipRe) || []).filter(function(v) {
    return !v.startsWith('192.168.') && !v.startsWith('10.') && !v.startsWith('172.') && v !== '0.0.0.0';
  }).forEach(function(v) { addU('ip', v); });
  (txt.match(domRe) || []).forEach(function(v) { addU('domain', v); });
  return found;
};

GHOST.TYPE_META = {
  ip: { label: 'IP', cls: 'type-ip' },
  url: { label: 'URL', cls: 'type-url' },
  hash: { label: 'HASH', cls: 'type-hash' },
  file: { label: 'FILE', cls: 'type-file' },
  domain: { label: 'DOMAIN', cls: 'type-domain' }
};

GHOST.sevClass = function(s) {
  return s === 'high' ? 'sh' : s === 'medium' ? 'sm' : s === 'low' ? 'sl' : 'si';
};

GHOST.tagClass = function(s) {
  return s === 'high' ? 't-h' : s === 'medium' ? 't-m' : s === 'low' ? 't-l' : 't-i';
};

GHOST.timeDiff = function(ts1, ts2) {
  try {
    const d1 = new Date(ts1.replace(' ', 'T') + 'Z');
    const d2 = new Date(ts2.replace(' ', 'T') + 'Z');
    const diff = Math.abs(d2 - d1) / 1000;
    const h = Math.floor(diff / 3600), mm = Math.floor((diff % 3600) / 60), ss = Math.floor(diff % 60);
    if (h > 0) return h + 'h ' + mm + 'm';
    if (mm > 0) return mm + 'm ' + ss + 's';
    return ss + 's';
  } catch (e) { return '?'; }
};

GHOST.formatDate = function(d) {
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

GHOST.nextCaseId = function() {
  const year = new Date().getFullYear();
  const n = String(Math.floor(Math.random() * 900) + 100);
  return 'IR-' + year + '-' + n;
};

window._toast = GHOST.toast;