(function() {
  'use strict';
  const button = document.getElementById('vt-mode');
  let session;
  let nextRequest = 0;
  GHOST.localLauncher = location.origin === 'http://127.0.0.1:8765';

  if (!GHOST.localLauncher) {
    const fonts = document.getElementById('web-fonts');
    fonts.href = fonts.dataset.src;
  }

  GHOST.startReputationSession = function(state) {
    session = { state, enabled: false, seen: new Set(state.iocs), queue: [] };
    button.textContent = 'VirusTotal · Off';
    button.setAttribute('aria-pressed', 'false');
  };

  button.onclick = async function() {
    const current = session;
    if (current.enabled) {
      GHOST.startReputationSession(current.state);
      return;
    }
    try {
      if (!GHOST.localLauncher || !(await (await fetch('/api/status')).json()).vt) {
        GHOST.toast('Set VT_API_KEY and run python ghost.py to enable reports.', 'err');
        return;
      }
    } catch {
      GHOST.toast('Local launcher unavailable', 'err');
      return;
    }
    if (current !== session || !confirm('Send new domains, full URLs, IPs and hashes in this case to VirusTotal until you leave the case? Queried values can become public.')) return;
    current.enabled = true;
    button.textContent = 'VirusTotal · On';
    button.setAttribute('aria-pressed', 'true');
  };

  async function runQueue(current) {
    current.running = true;
    while (current.queue.length && session === current && GHOST.workspaceState === current.state) {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRequest - Date.now())));
      const item = current.queue.shift();
      if (session !== current || GHOST.workspaceState !== current.state || !current.state.iocs.includes(item)) continue;
      nextRequest = Date.now() + 16000;
      let message;
      try {
        const response = await fetch('/api/report', {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({type: item.type, value: item.value})
        });
        if (response.ok) {
          const data = await response.json();
          message = data.malicious + ' of ' + data.total + ' malicious · ' + data.suspicious + ' suspicious';
        } else {
          message = ({400: 'Skipped local or unsupported value', 404: 'No report', 429: 'Rate limited'})[response.status] || 'Lookup unavailable';
        }
      } catch { message = 'Lookup unavailable'; }
      if (session !== current || GHOST.workspaceState !== current.state || !current.state.iocs.includes(item)) continue;
      item.vtReport = message;
      GHOST.saveActiveCase();
      if (current.state.selIoc === item.id) {
        const label = document.getElementById('vt-result');
        if (label) label.textContent = 'VirusTotal · ' + message;
      }
    }
    current.running = false;
  }

  GHOST.checkNewIndicators = function(state) {
    if (!session || state !== session.state) return;
    for (const item of state.iocs) {
      if (session.seen.has(item)) continue;
      session.seen.add(item);
      if (session.enabled && ['ip','domain','url','hash'].includes(item.type)) session.queue.push(item);
    }
    if (!session.running && session.queue.length) runQueue(session);
  };
})();
