/**
 * GHOST//IR — Screenshot / OCR Intake Modal (Ctrl+Shift+S)
 */
window.GHOST = window.GHOST || {};

GHOST.readClipboardImage = async function() {
  if (!navigator.clipboard || !navigator.clipboard.read) {
    throw new Error('Clipboard image API unavailable — use Chrome/Edge and allow clipboard access');
  }
  var items = await navigator.clipboard.read();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var type = item.types.find(function(t) { return t.startsWith('image/'); });
    if (type) {
      var blob = await item.getType(type);
      return { blob: blob, url: URL.createObjectURL(blob) };
    }
  }
  throw new Error('No image on clipboard — capture with Win+Shift+S, then press Ctrl+Shift+S');
};

GHOST.ocrImage = async function(url, onProgress) {
  if (typeof Tesseract === 'undefined') throw new Error('Tesseract not loaded');
  var result = await Tesseract.recognize(url, 'eng', {
    logger: function(m) {
      if (onProgress && m.status === 'recognizing text') onProgress(Math.round((m.progress || 0) * 100));
    }
  });
  return result.data.text || '';
};

GHOST.openScreenshotModal = function(opts) {
  opts = opts || {};
  var onCommit = opts.onCommit || function() {};
  var presetText = opts.text || '';

  var ov = document.createElement('div');
  ov.className = 'modal-ov';
  ov.innerHTML =
    '<div class="modal" style="width:560px">' +
      '<div class="modal-hdr">' +
        '<div><h2 class="modal-title">Screenshot OCR Intake</h2><p class="modal-sub">Capture with Win+Shift+S, then press Ctrl+V or Read Clipboard</p></div>' +
        '<button type="button" class="icon-btn" id="ss-x">' + GHOST.icon('x', 16) + '</button>' +
      '</div>' +
      '<div class="ocr-status" id="ss-st">Ready — paste an image (Ctrl+V) or read from clipboard</div>' +
      '<div class="ocr-area" id="ss-area" tabindex="0"><span class="muted-meta">Waiting for screenshot…</span></div>' +
      '<div class="form-stack">' +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="ss-dev">Assign to Device</label><select class="select" id="ss-dev" style="width:100%"><option value="">— detect / create —</option></select></div>' +
          '<div class="field"><label class="field-label" for="ss-new-dev">Or Create Host</label><input class="input input-mono" id="ss-new-dev" placeholder="WIN-HOST01"/></div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="ss-txt">Extracted Events (editable)</label>' +
          '<textarea class="textarea input-mono" id="ss-txt" rows="6" placeholder="OCR text appears here…"></textarea>' +
        '</div>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" id="ss-clip">' + GHOST.icon('clipboard', 14) + '<span>Read Clipboard</span></button>' +
        '<button type="button" class="btn btn-ghost" id="ss-c">Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="ss-ok">Add to Case</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);

  var sel = document.getElementById('ss-dev');
  var state = GHOST.workspaceState;
  if (state && state.devices) {
    state.devices.forEach(function(d) {
      var o = document.createElement('option');
      o.value = d.id;
      o.textContent = d.name;
      sel.appendChild(o);
    });
    if (state.selDev) sel.value = state.selDev;
  }

  var imageUrl = null;
  var close = function() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    ov.remove();
  };
  ov.onclick = function(e) { if (e.target === ov) close(); };

  async function loadImageFromBlob(blob) {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(blob);
    document.getElementById('ss-area').innerHTML = '<img src="' + imageUrl + '" style="max-width:100%;max-height:126px;border-radius:6px"/>';
    document.getElementById('ss-st').innerHTML = '<span class="spin">' + GHOST.icon('refresh', 13) + '</span> Running OCR…';
    try {
      var text = await GHOST.ocrImage(imageUrl, function(pct) {
        document.getElementById('ss-st').textContent = 'Running OCR… ' + pct + '%';
      });
      document.getElementById('ss-txt').value = text;
      document.getElementById('ss-st').textContent = 'OCR complete — review and edit lines before adding';
      if (!document.getElementById('ss-new-dev').value) {
        var hostMatch = text.match(/\b(?:Computer|Host|Device|Hostname)[:\s]+([A-Za-z0-9_-]+)/i);
        if (hostMatch) document.getElementById('ss-new-dev').value = hostMatch[1].toUpperCase();
      }
    } catch (e) {
      document.getElementById('ss-st').textContent = 'OCR failed — paste or type text manually';
      GHOST.toast('OCR failed', 'err');
    }
  }

  async function readClipboard() {
    try {
      var img = await GHOST.readClipboardImage();
      await loadImageFromBlob(img.blob);
    } catch (e) {
      try {
        var text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          document.getElementById('ss-txt').value = text;
          document.getElementById('ss-st').textContent = 'Text loaded from clipboard';
          document.getElementById('ss-area').innerHTML = '<span class="input-mono" style="font-size:0.78rem;color:var(--text-body)">' + GHOST.esc(text.slice(0, 280)) + '</span>';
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
    var text = document.getElementById('ss-txt').value.trim();
    if (!text) { GHOST.toast('Nothing to add', 'err'); return; }
    onCommit({
      text: text,
      devId: document.getElementById('ss-dev').value,
      newDevName: document.getElementById('ss-new-dev').value.trim()
    });
    close();
  };

  ov.addEventListener('paste', function(e) {
    var items = (e.clipboardData || {}).items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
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
