/* Screenshot evidence: images live in IndexedDB (localStorage is too small for them),
   OCR runs in one reused Tesseract worker, and the text is mined for IOCs, timestamps and hosts. */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  // ---------------------------------------------------------------- image store
  var DB_NAME = 'ir_ghost_images', STORE = 'img';
  var dbPromise = null;

  function db() {
    if (!dbPromise) {
      dbPromise = new Promise(function(resolve, reject) {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function() { req.result.createObjectStore(STORE); };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error); };
      });
    }
    return dbPromise;
  }

  function tx(mode, fn) {
    return db().then(function(d) {
      return new Promise(function(resolve, reject) {
        var t = d.transaction(STORE, mode);
        var r = fn(t.objectStore(STORE));
        t.oncomplete = function() { resolve(r && 'result' in r ? r.result : undefined); };
        t.onerror = function() { reject(t.error); };
      });
    });
  }

  GHOST.images = {
    put: function(key, blob) { return tx('readwrite', function(s) { return s.put(blob, key); }); },
    get: function(key) { return tx('readonly', function(s) { return s.get(key); }); },
    del: function(key) { return tx('readwrite', function(s) { return s.delete(key); }); }
  };

  // Same picture, same key: duplicated or re-imported cases share the blob safely.
  function keyFor(blob) {
    if (window.crypto && crypto.subtle && blob.arrayBuffer) {
      return blob.arrayBuffer().then(function(buf) { return crypto.subtle.digest('SHA-256', buf); }).then(function(h) {
        return 'sha256:' + Array.from(new Uint8Array(h)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
      }).catch(function() { return 'img:' + GHOST.genId(); });
    }
    return Promise.resolve('img:' + GHOST.genId());
  }

  function loadImage(blob) {
    return new Promise(function(resolve, reject) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function() { resolve({ img: img, url: url }); };
      img.onerror = function() { URL.revokeObjectURL(url); reject(new Error('Not an image')); };
      img.src = url;
    });
  }

  // Stored copy: at most 1600px wide, WebP. The full-size original is only used for OCR.
  function shrink(img) {
    var scale = Math.min(1, 1600 / img.naturalWidth);
    var c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function(resolve) {
      c.toBlob(function(b) { resolve(b); }, 'image/webp', 0.85);
    });
  }

  // ---------------------------------------------------------------- OCR
  var workerPromise = null, queue = Promise.resolve();

  function worker() {
    if (typeof Tesseract === 'undefined') return Promise.reject(new Error('OCR library did not load (offline?)'));
    if (!workerPromise) workerPromise = Tesseract.createWorker('eng');
    return workerPromise;
  }

  // One image at a time through one worker; dropping ten screenshots queues them.
  GHOST.ocrQueued = function(source) {
    var job = queue.then(function() {
      return worker().then(function(w) { return w.recognize(source); }).then(function(r) { return r.data.text || ''; });
    });
    queue = job.catch(function() {});
    return job;
  };

  // ---------------------------------------------------------------- parsing
  GHOST.refang = function(t) {
    return String(t || '')
      .replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]/gi, '.')
      .replace(/\bhxxp(s?)/gi, 'http$1')
      .replace(/\[:\]/g, ':')
      .replace(/\[@\]|\[at\]/gi, '@');
  };

  var TS_RE = /\b\d{4}[-\/.]\d{2}[-\/.]\d{2}[ T]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?\b|\b\d{1,2}\/\d{1,2}\/\d{4},? \d{1,2}:\d{2}(?::\d{2})?(?: ?[AP]M)?\b/g;
  var HOST_RE = /\b(?:Computer|ComputerName|DeviceName|Device name|Host|Hostname|Workstation)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9_.-]{1,62})/gi;

  /** Everything worth offering from one screenshot's text. */
  GHOST.parseShotText = function(text, existingIocs) {
    var clean = GHOST.refang(text);
    var iocs = GHOST.extractIOCs(clean, existingIocs || [], { files: true, emails: true });
    var ts = (clean.match(TS_RE) || []).filter(function(v, i, a) { return a.indexOf(v) === i; });
    var hosts = [], m;
    HOST_RE.lastIndex = 0;
    while ((m = HOST_RE.exec(clean))) {
      var h = m[1].replace(/[.,;]+$/, '').toUpperCase();
      if (hosts.indexOf(h) < 0) hosts.push(h);
    }
    return { iocs: iocs, timestamps: ts, hosts: hosts };
  };

  // ---------------------------------------------------------------- shot lifecycle
  /** Store an image and return a new shot record (not yet in the case). */
  GHOST.createShotFromBlob = function(blob, at) {
    return loadImage(blob).then(function(loaded) {
      return shrink(loaded.img).then(function(small) {
        var stored = small || blob;
        return keyFor(stored).then(function(key) {
          return GHOST.images.put(key, stored).then(function() {
            var w = 280, h = Math.max(90, Math.round(w * loaded.img.naturalHeight / loaded.img.naturalWidth));
            var shot = {
              id: GHOST.genId(), img: key, x: at.x - w / 2, y: at.y - h / 2, w: w, h: Math.min(h, 420),
              caption: '', ocr: '', ocrStatus: 'pending', found: null, added: false,
              created: new Date().toISOString().slice(0, 19).replace('T', ' ')
            };
            return { shot: shot, ocrSource: loaded.url };
          });
        });
      });
    });
  };

  /** Images referenced by any saved case, so a blob is only removed when nothing uses it. */
  GHOST.releaseImage = function(key) {
    try {
      var index = GHOST.getIndex();
      var used = (index.cases || []).some(function(c) {
        var raw = localStorage.getItem('ir_ghost_v5_case_' + c.id);
        return raw && raw.indexOf('"' + key + '"') >= 0;
      });
      if (!used) GHOST.images.del(key);
    } catch (e) {}
  };

  function blobToDataUrl(blob) {
    return new Promise(function(resolve) {
      var r = new FileReader();
      r.onload = function() { resolve(r.result); };
      r.readAsDataURL(blob);
    });
  }

  /** Case JSON with its screenshots embedded, so a handoff file is complete. */
  GHOST.caseJSONWithImages = function(state) {
    var keys = (state.shots || []).map(function(s) { return s.img; }).filter(Boolean);
    return Promise.all(keys.map(function(k) {
      return GHOST.images.get(k).then(function(b) { return b ? blobToDataUrl(b).then(function(d) { return [k, d]; }) : null; });
    })).then(function(pairs) {
      var out = JSON.parse(JSON.stringify(state));
      out._images = {};
      pairs.forEach(function(p) { if (p) out._images[p[0]] = p[1]; });
      if (!Object.keys(out._images).length) delete out._images;
      return JSON.stringify(out, null, 2);
    });
  };

  /** Put embedded screenshots from an imported file back into the image store. */
  GHOST.restoreImages = function(images) {
    if (!images || typeof images !== 'object') return Promise.resolve(0);
    var keys = Object.keys(images).filter(function(k) {
      return /^(sha256:[0-9a-f]{64}|img:x[a-z0-9]+)$/.test(k) && /^data:image\/(png|jpeg|webp|gif);base64,/.test(images[k]);
    });
    return Promise.all(keys.map(function(k) {
      return fetch(images[k]).then(function(r) { return r.blob(); }).then(function(b) { return GHOST.images.put(k, b); });
    })).then(function() { return keys.length; });
  };
})();
