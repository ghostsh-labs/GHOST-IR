window.GHOST = window.GHOST || {};

GHOST.readClipboardImage = async function() {
  if (!navigator.clipboard || !navigator.clipboard.read) {
    throw new Error('Clipboard image API not available — use Chrome/Edge and allow clipboard access');
  }
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find(function(t) { return t.startsWith('image/'); });
    if (type) {
      const blob = await item.getType(type);
      return { blob: blob, url: URL.createObjectURL(blob) };
    }
  }
  throw new Error('No image on clipboard — capture with Win+Shift+S, then press Ctrl+Shift+S');
};

GHOST.ocrImage = async function(url, onProgress) {
  if (typeof Tesseract === 'undefined') throw new Error('Tesseract not loaded');
  const result = await Tesseract.recognize(url, 'eng', {
    logger: function(m) {
      if (onProgress && m.status === 'recognizing text') onProgress(Math.round((m.progress || 0) * 100));
    }
  });
  return result.data.text || '';
};

GHOST.openScreenshotModal = function(opts) {
  opts = opts || {};
  const onCommit = opts.onCommit || function() {};
  const presetText = opts.text || '';

  const ov = document.createElement('div');
  ov.className = 'modal-ov screenshot-modal';
  ov.innerHTML =
    '<div class="modal" style="width:520px">' +
      '<div class="modal-title">Screenshot Intake <button class="modal-close" id="ss-x">×</button></div>' +
      '<div class="ocr-status" id="ss-st">Win+Shift+S to capture · Ctrl+Shift+S or Paste to load image</div>' +
      '<div class="ocr-area ss-preview" id="ss-area" tabindex="0"><span style="color:var(--text-dim)">Waiting for screenshot…</span></div>' +
      '<div class="row2" style="margin-bottom:8px">' +
        '<div><div class="f-label">Assign to device</div><select class="f-sel" id="ss-dev"><option value="">— new from hostname —</option></select></div>' +
        '<div><div class="f-label">Or create device</div><input class="f-in" id="ss-new-dev" placeholder="WIN-HOST01"/></div>' +
      '</div>' +
      '<div class="f-label" style="margin-bottom:3px">Parsed events — edit before adding</div>' +
      '<textarea class="f-in" id="ss-txt" rows="6" style="margin-bottom:10px;resize:vertical;font-size:10px;line-height:1.5" placeholder="OCR text appears here…"></textarea>' +
      '<div class="modal-actions">' +
        '<button class="tb-btn" id="ss-clip">⟳ Read Clipboard</button>' +
        '<button class="tb-btn" id="ss-c">Cancel</button>' +
        '<button class="tb-btn pri" id="ss-ok">Add to Case</button>' +
      '</div>' +
    '</div>';
  document.getElementById('app').appendChild(ov);

  const sel = document.getElementById('ss-dev');
  const state = GHOST.workspaceState;
  if (state && state.devices) {
    state.devices.forEach(function(d) {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = d.name;
      sel.appendChild(o);
    });
    if (state.selDev) sel.value = state.selDev;
  }

  let imageUrl = null;
  const close = function() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    ov.remove();
  };

  async function loadImageFromBlob(blob) {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(blob);
    document.getElementById('ss-area').innerHTML = '<img src="' + imageUrl + '" style="max-width:100%;max-height:120px;border-radius:3px;opacity:.85"/>';
    document.getElementById('ss-st').innerHTML = '<span class="spin">↻</span> Running OCR…';
    try {
      const text = await GHOST.ocrImage(imageUrl, function(pct) {
        document.getElementById('ss-st').textContent = 'OCR ' + pct + '%…';
      });
      document.getElementById('ss-txt').value = text;
      document.getElementById('ss-st').textContent = 'OCR complete — review parsed events below';
      if (!document.getElementById('ss-new-dev').value) {
        const hostMatch = text.match(/\b(?:Computer|Host|Device|Hostname)[:\s]+([A-Za-z0-9_-]+)/i);
        if (hostMatch) document.getElementById('ss-new-dev').value = hostMatch[1].toUpperCase();
      }
    } catch (e) {
      document.getElementById('ss-st').textContent = 'OCR failed — paste or type text manually';
      GHOST.toast('OCR failed', 'err');
    }
  }

  async function readClipboard() {
    try {
      const img = await GHOST.readClipboardImage();
      await loadImageFromBlob(img.blob);
    } catch (e) {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          document.getElementById('ss-txt').value = text;
          document.getElementById('ss-st').textContent = 'Text loaded from clipboard';
          document.getElementById('ss-area').innerHTML = '<span style="color:var(--text);font-size:10px">' + text.slice(0, 300) + '</span>';
        } else {
          GHOST.toast(e.message || 'Clipboard empty', 'err');
        }
      } catch (e2) {
        GHOST.toast(e.message || 'Clipboard access denied', 'err');
      }
    }
  }

  document.getElementById('ss-x').onclick = close;
  document.getElementById('ss-c').onclick = close;
  document.getElementById('ss-clip').onclick = readClipboard;
  document.getElementById('ss-ok').onclick = function() {
    const text = document.getElementById('ss-txt').value.trim();
    if (!text) { GHOST.toast('Nothing to add', 'err'); return; }
    onCommit({
      text: text,
      devId: document.getElementById('ss-dev').value,
      newDevName: document.getElementById('ss-new-dev').value.trim()
    });
    close();
  };

  ov.addEventListener('paste', function(e) {
    const items = (e.clipboardData || {}).items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        e.preventDefault();
        loadImageFromBlob(items[i].getAsFile());
        return;
      }
      if (items[i].type === 'text/plain') {
        items[i].getAsString(function(t) {
          document.getElementById('ss-txt').value = t;
          document.getElementById('ss-st').textContent = 'Text pasted';
        });
        return;
      }
    }
  });

  if (presetText) document.getElementById('ss-txt').value = presetText;
  else if (opts.autoRead !== false) readClipboard();

  setTimeout(function() { document.getElementById('ss-area').focus(); }, 60);
};

GHOST._screenshotHandler = null;
GHOST.bindScreenshotHotkey = function(handler) {
  GHOST._screenshotHandler = handler;
  if (GHOST._screenshotHotkeyBound) return;
  GHOST._screenshotHotkeyBound = true;
  document.addEventListener('keydown', function(e) {
    if (!GHOST.currentCaseId || !GHOST._screenshotHandler) return;
    if (e.ctrlKey && e.shiftKey && (e.key === 'S' || e.key === 's')) {
      e.preventDefault();
      GHOST._screenshotHandler();
    }
  });
};