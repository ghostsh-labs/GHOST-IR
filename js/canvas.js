/**
 * GHOST//IR — Overhauled HiDPI Interactive Attack Canvas
 * Glass device cards · Bezier edges · HTML IOC blast-radius drawer · Slide-over Inspector · Floating Dock
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  var NW = 192, NH = 74;
  var NW_NOTE = 196, NH_NOTE = 108;

  var cam = { x: 0, y: 0, z: 1 };
  var cvMode = 'select'; // 'select' | 'connect' | 'draw'
  var dragNode = null, dragNote = null, dragShot = null, panState = null;
  var connectSrc = null, drawing = null;
  var selNote = null, selShot = null, selStroke = null;
  var hoverIocId = null, pinnedIocId = null, hoverNode = null;
  var spaceDown = false;
  var shotImgs = new Map();
  var cvEl = null, ctx = null, dpr = 1;
  var cssW = 0, cssH = 0;

  function S() { return GHOST.workspaceState; }
  function esc(s) { return GHOST.esc(s); }
  function genId() { return GHOST.genId(); }
  function save() { if (GHOST.saveActiveCase) GHOST.saveActiveCase(); }
  function fonts() {
    return GHOST.getDisplayFonts
      ? GHOST.getDisplayFonts()
      : { mono: "'JetBrains Mono', monospace", heading: "'Inter', system-ui, sans-serif" };
  }

  function ensureLinks() {
    var st = S();
    if (st && !st.canvasLinks) st.canvasLinks = [];
  }

  function w2s(wx, wy) {
    return { x: (wx + cam.x) * cam.z + cssW / 2, y: (wy + cam.y) * cam.z + cssH / 2 };
  }
  function s2w(sx, sy) {
    return { x: (sx - cssW / 2) / cam.z - cam.x, y: (sy - cssH / 2) / cam.z - cam.y };
  }

  function updateZoomLabel() {
    var el = document.getElementById('cv-zoom-label');
    if (el) el.textContent = Math.round(cam.z * 100) + '%';
  }

  function resizeCV() {
    if (!cvEl) return;
    var p = cvEl.parentElement;
    if (!p) return;
    var rect = p.getBoundingClientRect();
    cssW = Math.max(1, Math.floor(rect.width));
    cssH = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cvEl.width = Math.floor(cssW * dpr);
    cvEl.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderCanvas();
  }

  function fitCanvasToContent() {
    var st = S();
    if (!st || !cssW || !cssH) return;
    var pts = [];
    (st.devices || []).forEach(function(d) {
      pts.push({ x: d.x, y: d.y }, { x: d.x + NW, y: d.y + NH });
    });
    (st.notes || []).forEach(function(n) {
      pts.push({ x: n.x, y: n.y }, { x: n.x + NW_NOTE, y: n.y + NH_NOTE });
    });
    (st.shots || []).forEach(function(sh) {
      pts.push({ x: sh.x, y: sh.y }, { x: sh.x + (sh.w || 280), y: sh.y + (sh.h || 180) });
    });
    if (!pts.length) {
      cam = { x: 0, y: 0, z: 1 };
      updateZoomLabel();
      renderCanvas();
      return;
    }
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(function(pt) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    });
    var bw = Math.max(240, maxX - minX);
    var bh = Math.max(160, maxY - minY);
    var drawerEl = document.getElementById('cv-ioc-drawer');
    var leftMargin = (drawerEl && !drawerEl.classList.contains('hidden') && cssW > 780) ? 280 : 48;
    var rightMargin = cssW > 960 ? 52 : 36;
    var topMargin = 48;
    var bottomMargin = 92;
    var availW = Math.max(240, cssW - leftMargin - rightMargin);
    var availH = Math.max(180, cssH - topMargin - bottomMargin);
    cam.z = Math.max(0.4, Math.min(1.05, Math.min(availW / bw, availH / bh)));
    var targetScreenCenterX = leftMargin + availW / 2;
    var targetScreenCenterY = topMargin + availH / 2;
    cam.x = (targetScreenCenterX - cssW / 2) / cam.z - (minX + maxX) / 2;
    cam.y = (targetScreenCenterY - cssH / 2) / cam.z - (minY + maxY) / 2;
    updateZoomLabel();
    renderCanvas();
  }

  // ── Relationships & Blast Radius Tracing ──

  function nodeCenter(type, obj) {
    if (type === 'dev') return { x: obj.x + NW / 2, y: obj.y + NH / 2 };
    if (type === 'note') return { x: obj.x + NW_NOTE / 2, y: obj.y + NH_NOTE / 2 };
    if (type === 'shot') return { x: obj.x + (obj.w || 280) / 2, y: obj.y + (obj.h || 180) / 2 };
    return { x: 0, y: 0 };
  }

  function getIocLinkedDevs(ioc) {
    var st = S();
    if (!st || !ioc) return [];
    ensureLinks();
    var ids = new Set();
    st.devices.forEach(function(d) {
      if ((d.events || []).some(function(e) { return e.iocs && e.iocs.indexOf(ioc.id) !== -1; })) ids.add(d.id);
    });
    st.canvasLinks.forEach(function(l) {
      if (l.aType === 'ioc' && l.aId === ioc.id && l.bType === 'dev') ids.add(l.bId);
      if (l.bType === 'ioc' && l.bId === ioc.id && l.aType === 'dev') ids.add(l.aId);
    });
    return st.devices.filter(function(d) { return ids.has(d.id); });
  }

  function getActiveIocId() {
    var st = S();
    return hoverIocId || pinnedIocId || (st && st.selIoc) || null;
  }

  function getIocContext(iocId) {
    var st = S();
    var ioc = st && st.iocs.find(function(i) { return i.id === iocId; });
    if (!ioc) return null;
    ensureLinks();
    var devIds = new Set(getIocLinkedDevs(ioc).map(function(d) { return d.id; }));
    var edgeIds = new Set();
    var linkIds = new Set();
    var noteIds = new Set();

    st.edges.forEach(function(e) {
      if (devIds.has(e.a) && devIds.has(e.b)) edgeIds.add(e.id);
    });
    st.canvasLinks.forEach(function(l) {
      if ((l.aType === 'ioc' && l.aId === iocId) || (l.bType === 'ioc' && l.bId === iocId)) {
        linkIds.add(l.id);
        if (l.aType === 'note') noteIds.add(l.aId);
        if (l.bType === 'note') noteIds.add(l.bId);
      } else if ((l.aType === 'dev' && devIds.has(l.aId)) || (l.bType === 'dev' && devIds.has(l.bId))) {
        if (l.aType === 'note' || l.bType === 'note') {
          linkIds.add(l.id);
          if (l.aType === 'note') noteIds.add(l.aId);
          if (l.bType === 'note') noteIds.add(l.bId);
        }
      }
    });
    return { ioc: ioc, devIds: devIds, edgeIds: edgeIds, linkIds: linkIds, noteIds: noteIds };
  }

  function focusSet() {
    var st = S();
    if (!hoverNode || !st) return null;
    var k = hoverNode.type + ':' + hoverNode.id;
    var set = new Set([k]);
    if (hoverNode.type === 'dev') {
      st.edges.forEach(function(e) {
        if (e.a === hoverNode.id) set.add('dev:' + e.b);
        if (e.b === hoverNode.id) set.add('dev:' + e.a);
      });
    }
    ensureLinks();
    st.canvasLinks.forEach(function(l) {
      var ak = l.aType + ':' + l.aId, bk = l.bType + ':' + l.bId;
      if (ak === k) set.add(bk);
      if (bk === k) set.add(ak);
    });
    return set;
  }

  function focusAlpha(fset, type, id) {
    return !fset || fset.has(type + ':' + id) ? 1 : 0.22;
  }

  // ── Drawing Helpers ──

  function drawCurvedEdge(ax, ay, bx, by, color, lw, highlight, dashed) {
    var dx = bx - ax, dy = by - ay;
    var dist = Math.hypot(dx, dy) || 1;
    var offset = Math.min(48 * cam.z, dist * 0.22);
    // Gentle horizontal-biased bezier curve
    var cx1, cy1, cx2, cy2;
    if (Math.abs(dx) >= Math.abs(dy)) {
      cx1 = ax + Math.sign(dx || 1) * offset;
      cy1 = ay;
      cx2 = bx - Math.sign(dx || 1) * offset;
      cy2 = by;
    } else {
      cx1 = ax;
      cy1 = ay + Math.sign(dy || 1) * offset;
      cx2 = bx;
      cy2 = by - Math.sign(dy || 1) * offset;
    }

    ctx.save();
    if (highlight) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12 * cam.z;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([5 * cam.z, 5 * cam.z]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, bx, by);
    ctx.stroke();

    // Subtle midpoint dot/chevron
    var mx = 0.125 * ax + 0.375 * cx1 + 0.375 * cx2 + 0.125 * bx;
    var my = 0.125 * ay + 0.375 * cy1 + 0.375 * cy2 + 0.125 * by;
    var tx = 0.75 * (cx2 - cx1) + 0.25 * (bx - ax);
    var ty = 0.75 * (cy2 - cy1) + 0.25 * (by - ay);
    var ang = Math.atan2(ty, tx);
    var sz = Math.max(4, 5.5 * cam.z);

    ctx.setLineDash([]);
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(sz, 0);
    ctx.lineTo(-sz * 0.75, -sz * 0.65);
    ctx.lineTo(-sz * 0.35, 0);
    ctx.lineTo(-sz * 0.75, sz * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDeviceGlyph(type, x, y, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, 1.5 * cam.z);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var r = size / 2;
    if (type === 'server') {
      ctx.strokeRect(x - r, y - r * 0.85, size, size * 0.38);
      ctx.strokeRect(x - r, y + r * 0.08, size, size * 0.38);
    } else if (type === 'network') {
      ctx.beginPath();
      ctx.arc(x, y - r * 0.5, r * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - r * 0.55, y + r * 0.45, r * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + r * 0.55, y + r * 0.45, r * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.2);
      ctx.lineTo(x - r * 0.4, y + r * 0.25);
      ctx.moveTo(x, y - r * 0.2);
      ctx.lineTo(x + r * 0.4, y + r * 0.25);
      ctx.stroke();
    } else if (type === 'external') {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      ctx.moveTo(x - r * 0.85, y);
      ctx.lineTo(x + r * 0.85, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.4, r * 0.85, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // workstation monitor
      ctx.strokeRect(x - r * 0.9, y - r * 0.75, size * 0.9, size * 0.62);
      ctx.beginPath();
      ctx.moveTo(x - r * 0.4, y + r * 0.75);
      ctx.lineTo(x + r * 0.4, y + r * 0.75);
      ctx.moveTo(x, y + r * 0.48);
      ctx.lineTo(x, y + r * 0.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── Screenshots on Canvas ──

  function getShotImage(shot) {
    if (!shot || !shot.img) return null;
    var cached = shotImgs.get(shot.img);
    if (cached) return cached.complete && cached.naturalWidth ? cached : null;
    var img = new Image();
    shotImgs.set(shot.img, img);
    if (GHOST.images) {
      GHOST.images.get(shot.img).then(function(blob) {
        if (!blob) return;
        img.onload = function() { renderCanvas(); };
        img.src = URL.createObjectURL(blob);
      });
    }
    return null;
  }

  function shotStatusText(shot) {
    if (activeJobs.has(shot)) return 'Running OCR…';
    if (shot.ocrStatus === 'pending' || shot.ocrStatus === 'running') return 'OCR interrupted · retry';
    if (shot.ocrStatus === 'error') return 'OCR unavailable';
    var n = shot.found ? shot.found.iocs.length : 0;
    if (!n) return 'OCR complete · 0 IOCs';
    return shot.added ? (shot.addedCount ?? n) + ' IOCs added' : n + ' IOC' + (n === 1 ? '' : 's') + ' found';
  }

  function drawShot(shot) {
    var s = w2s(shot.x, shot.y);
    var sw = (shot.w || 280) * cam.z, sh = (shot.h || 180) * cam.z;
    if (s.x + sw < -20 || s.x > cssW + 20 || s.y + sh < -20 || s.y > cssH + 20) return;
    var isSel = selShot === shot.id;
    var isCSrc = connectSrc && connectSrc.type === 'shot' && connectSrc.obj.id === shot.id;
    var col = '#00ffaa';
    var rad = 10 * cam.z;
    var hh = 24 * cam.z, fh = 22 * cam.z, pad = 6 * cam.z;

    ctx.save();
    ctx.shadowColor = isSel ? 'rgba(0, 255, 170, 0.35)' : 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = isSel ? 20 : 14;
    ctx.shadowOffsetY = isSel ? 0 : 4;
    ctx.fillStyle = 'rgba(11, 16, 26, 0.96)';
    ctx.strokeStyle = isCSrc ? '#00ffaa' : isSel ? '#00ffaa' : 'rgba(0, 255, 170, 0.3)';
    ctx.lineWidth = isSel || isCSrc ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, sw, sh, rad);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Header band
    ctx.fillStyle = 'rgba(0, 255, 170, 0.08)';
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, sw, hh, [rad, rad, 0, 0]);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.font = '600 ' + Math.max(9, 11 * cam.z) + 'px ' + fonts().heading;
    ctx.textBaseline = 'middle';
    ctx.fillText(shot.caption || 'Screenshot Evidence', s.x + pad * 1.6, s.y + hh / 2, sw - pad * 3.2);

    // Image body
    var ix = s.x + pad, iy = s.y + hh + pad * 0.6, iw = sw - pad * 2, ih = sh - hh - fh - pad * 1.2;
    var img = getShotImage(shot);
    if (img && ih > 8) {
      var scale = Math.min(iw / img.naturalWidth, ih / img.naturalHeight);
      var dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(ix, iy, iw, ih, 5 * cam.z);
      ctx.clip();
      ctx.fillStyle = '#05070d';
      ctx.fillRect(ix, iy, iw, ih);
      ctx.drawImage(img, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
      ctx.restore();
    } else if (ih > 8) {
      ctx.fillStyle = 'rgba(0, 212, 255, 0.04)';
      ctx.beginPath();
      ctx.roundRect(ix, iy, iw, ih, 5 * cam.z);
      ctx.fill();
    }

    // Footer status
    ctx.fillStyle = shot.ocrStatus === 'done' && shot.found && shot.found.iocs.length ? '#7df9ff' : '#8a9bb3';
    ctx.font = Math.max(8, 10 * cam.z) + 'px ' + fonts().mono;
    ctx.fillText(shotStatusText(shot), s.x + pad * 1.6, s.y + sh - fh / 2, sw - pad * 3.2);
  }

  function drawStroke(st) {
    if (!st.pts || st.pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = st.color || '#7df9ff';
    ctx.lineWidth = Math.max(1.5, (st.w || 2.4) * cam.z);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (selStroke === st.id) {
      ctx.shadowColor = st.color || '#7df9ff';
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    var p0 = w2s(st.pts[0][0], st.pts[0][1]);
    ctx.moveTo(p0.x, p0.y);
    for (var i = 1; i < st.pts.length - 1; i++) {
      var a = w2s(st.pts[i][0], st.pts[i][1]);
      var b = w2s(st.pts[i + 1][0], st.pts[i + 1][1]);
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    var pl = w2s(st.pts[st.pts.length - 1][0], st.pts[st.pts.length - 1][1]);
    ctx.lineTo(pl.x, pl.y);
    ctx.stroke();
    ctx.restore();
  }

  // ── Main Canvas Render Loop ──

  function renderCanvas() {
    var st = S();
    if (!st || !ctx || !cssW || !cssH) return;

    ctx.clearRect(0, 0, cssW, cssH);

    // Base fill + ghostinthe.sh radial ambient halo
    ctx.fillStyle = '#060910';
    ctx.fillRect(0, 0, cssW, cssH);

    var halo = ctx.createRadialGradient(cssW * 0.5, cssH * 0.08, 20, cssW * 0.5, cssH * 0.3, Math.max(cssW, cssH) * 0.75);
    halo.addColorStop(0, 'rgba(0, 212, 255, 0.075)');
    halo.addColorStop(0.5, 'rgba(0, 102, 255, 0.025)');
    halo.addColorStop(1, 'rgba(6, 9, 16, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, cssW, cssH);

    // Clean adaptive dot grid
    var gs = 32 * cam.z;
    if (gs >= 10) {
      var ox = ((cam.x * cam.z + cssW / 2) % gs + gs) % gs;
      var oy = ((cam.y * cam.z + cssH / 2) % gs + gs) % gs;
      var r = Math.max(0.85, 1.15 * Math.min(cam.z, 1.3));
      ctx.fillStyle = 'rgba(0, 212, 255, 0.14)';
      for (var gx = ox; gx < cssW; gx += gs) {
        for (var gy = oy; gy < cssH; gy += gs) {
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    var fset = focusSet();
    var activeIocId = getActiveIocId();
    var iocCtx = activeIocId ? getIocContext(activeIocId) : null;
    var dimLines = !!iocCtx;

    // 1. Device-to-device edges
    (st.edges || []).forEach(function(e) {
      var da = st.devices.find(function(d) { return d.id === e.a; });
      var db = st.devices.find(function(d) { return d.id === e.b; });
      if (!da || !db) return;
      var a = w2s(da.x + NW / 2, da.y + NH / 2);
      var b = w2s(db.x + NW / 2, db.y + NH / 2);
      var hi = iocCtx && iocCtx.edgeIds.has(e.id);
      var col = hi ? 'rgba(255, 170, 0, 0.95)' : dimLines ? 'rgba(148, 163, 184, 0.13)' : 'rgba(0, 212, 255, 0.34)';
      var lw = hi ? Math.max(2.6, 3.2 * cam.z) : Math.max(1.5, 1.9 * cam.z);
      ctx.globalAlpha = fset && !(fset.has('dev:' + e.a) && fset.has('dev:' + e.b)) ? 0.14 : 1;
      drawCurvedEdge(a.x, a.y, b.x, b.y, col, lw, hi, false);
      ctx.globalAlpha = 1;
    });

    // 2. Canvas links (notes / shots / cross-node links)
    ensureLinks();
    st.canvasLinks.forEach(function(l) {
      if (l.aType === 'ioc' || l.bType === 'ioc') return;
      var getObj = function(t, id) {
        if (t === 'dev') return st.devices.find(function(d) { return d.id === id; });
        if (t === 'note') return (st.notes || []).find(function(n) { return n.id === id; });
        if (t === 'shot') return (st.shots || []).find(function(n) { return n.id === id; });
        return null;
      };
      var oa = getObj(l.aType, l.aId), ob = getObj(l.bType, l.bId);
      if (!oa || !ob) return;
      var ca = nodeCenter(l.aType, oa), cb = nodeCenter(l.bType, ob);
      var a = w2s(ca.x, ca.y), b = w2s(cb.x, cb.y);
      var isNote = l.aType === 'note' || l.bType === 'note';
      var hi = iocCtx && iocCtx.linkIds.has(l.id);
      var col = hi ? 'rgba(255, 170, 0, 0.9)' : dimLines ? 'rgba(148, 163, 184, 0.1)' : (isNote ? 'rgba(167, 139, 250, 0.45)' : 'rgba(0, 255, 170, 0.4)');
      ctx.globalAlpha = fset && !(fset.has(l.aType + ':' + l.aId) && fset.has(l.bType + ':' + l.bId)) ? 0.14 : 1;
      drawCurvedEdge(a.x, a.y, b.x, b.y, col, Math.max(1.4, 1.7 * cam.z), hi, true);
      ctx.globalAlpha = 1;
    });

    // 3. Screenshot cards
    (st.shots || []).forEach(function(shot) {
      ctx.globalAlpha = focusAlpha(fset, 'shot', shot.id);
      drawShot(shot);
      ctx.globalAlpha = 1;
    });

    // 4. Note cards
    (st.notes || []).forEach(function(note) {
      var noteDim = iocCtx && !iocCtx.noteIds.has(note.id) ? 0.35 : 1;
      ctx.globalAlpha = Math.min(focusAlpha(fset, 'note', note.id), noteDim);
      var s = w2s(note.x, note.y);
      var sw = NW_NOTE * cam.z, sh = NH_NOTE * cam.z;
      if (s.x + sw < -20 || s.x > cssW + 20 || s.y + sh < -20 || s.y > cssH + 20) {
        ctx.globalAlpha = 1;
        return;
      }
      var isSel = selNote === note.id;
      var isCSrc = connectSrc && connectSrc.type === 'note' && connectSrc.obj.id === note.id;
      var rad = 10 * cam.z;

      ctx.save();
      ctx.shadowColor = isSel ? 'rgba(167, 139, 250, 0.38)' : 'rgba(0, 0, 0, 0.42)';
      ctx.shadowBlur = isSel ? 18 : 12;
      ctx.shadowOffsetY = isSel ? 0 : 4;
      ctx.fillStyle = 'rgba(17, 20, 34, 0.94)';
      ctx.strokeStyle = isCSrc ? '#00ffaa' : isSel ? '#c4b5fd' : 'rgba(167, 139, 250, 0.34)';
      ctx.lineWidth = isSel || isCSrc ? 2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, sw, sh, rad);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Subtle top violet bar
      ctx.fillStyle = 'rgba(167, 139, 250, 0.16)';
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, sw, 20 * cam.z, [rad, rad, 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#c4b5fd';
      ctx.font = '600 ' + Math.max(8, 9.5 * cam.z) + 'px ' + fonts().mono;
      ctx.textBaseline = 'middle';
      ctx.fillText('NOTE', s.x + 10 * cam.z, s.y + 10 * cam.z);

      var fs = Math.max(9, 11 * cam.z);
      ctx.fillStyle = '#e4ecf5';
      ctx.font = fs + 'px ' + fonts().heading;
      ctx.textBaseline = 'top';
      var lines = (note.text || 'Double-click to edit…').split('\n').slice(0, 4);
      lines.forEach(function(ln, i) {
        ctx.fillText(ln.slice(0, 28), s.x + 10 * cam.z, s.y + 27 * cam.z + i * fs * 1.4, sw - 20 * cam.z);
      });
      ctx.globalAlpha = 1;
    });

    // 5. Modern Glass Device Cards
    (st.devices || []).forEach(function(dev) {
      var isSel = dev.id === st.selDev;
      var isCSrc = connectSrc && connectSrc.type === 'dev' && connectSrc.obj.id === dev.id;
      var isIocHov = iocCtx && iocCtx.devIds.has(dev.id);
      var iocDim = iocCtx && !isIocHov ? 0.28 : 1;
      ctx.globalAlpha = Math.min(focusAlpha(fset, 'dev', dev.id), iocDim);

      var s = w2s(dev.x, dev.y);
      var sw = NW * cam.z, sh = NH * cam.z;
      if (s.x + sw < -20 || s.x > cssW + 20 || s.y + sh < -20 || s.y > cssH + 20) {
        ctx.globalAlpha = 1;
        return;
      }

      var meta = GHOST.DEVICE_META[dev.type] || GHOST.DEVICE_META.workstation;
      var col = meta.color;
      var scope = dev.scope || 'unknown';
      var scopeCol = scope === 'confirmed' ? '#ff3366' : scope === 'suspected' ? '#ffaa00' : scope === 'out' ? '#586980' : null;
      var rad = 11 * cam.z;

      // Connect source dashed halo
      if (isCSrc) {
        ctx.save();
        ctx.strokeStyle = '#00ffaa';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.roundRect(s.x - 5, s.y - 5, sw + 10, sh + 10, rad + 4);
        ctx.stroke();
        ctx.restore();
      }

      // Main card surface + glow
      ctx.save();
      ctx.shadowColor = isIocHov ? 'rgba(255, 170, 0, 0.45)' : isSel ? 'rgba(0, 212, 255, 0.38)' : 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = isIocHov || isSel ? 22 : 14;
      ctx.shadowOffsetY = isIocHov || isSel ? 0 : 4;
      ctx.fillStyle = isSel ? 'rgba(16, 25, 40, 0.98)' : 'rgba(12, 18, 29, 0.94)';
      ctx.strokeStyle = isIocHov ? '#ffaa00' : isSel ? '#00d4ff' : (scopeCol ? scopeCol + '99' : 'rgba(0, 212, 255, 0.24)');
      ctx.lineWidth = isSel || isIocHov ? 2 : 1.25;
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, sw, sh, rad);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Subtle inner top gradient sheen
      var sheen = ctx.createLinearGradient(s.x, s.y, s.x, s.y + sh * 0.5);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.roundRect(s.x + 1, s.y + 1, sw - 2, sh * 0.5, [rad, rad, 0, 0]);
      ctx.fill();

      // Left accent pill bar
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(s.x + 5 * cam.z, s.y + 12 * cam.z, 3.5 * cam.z, sh - 24 * cam.z, 3 * cam.z);
      ctx.fill();

      // Icon container badge
      var iconBox = 28 * cam.z;
      var ix = s.x + 16 * cam.z;
      var iy = s.y + (sh - iconBox) / 2;
      ctx.fillStyle = col + '1c';
      ctx.strokeStyle = col + '44';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(ix, iy, iconBox, iconBox, 7 * cam.z);
      ctx.fill();
      ctx.stroke();
      drawDeviceGlyph(dev.type, ix + iconBox / 2, iy + iconBox / 2, 14 * cam.z, col);

      // Text content
      var tx = ix + iconBox + 10 * cam.z;
      var tw = sw - (tx - s.x) - 18 * cam.z;

      // Hostname
      ctx.fillStyle = isSel ? '#ffffff' : '#e4ecf5';
      ctx.font = '600 ' + Math.max(9.5, 12 * cam.z) + 'px ' + fonts().heading;
      ctx.textBaseline = 'middle';
      ctx.fillText(dev.name, tx, s.y + sh * 0.36, tw);

      // Meta line
      var iocCount = (st.iocs || []).filter(function(i) {
        return (dev.events || []).some(function(e) { return e.iocs && e.iocs.indexOf(i.id) !== -1; });
      }).length;
      var metaText = (dev.events || []).length + ' evt · ' + dev.type + (iocCount ? ' · ' + iocCount + ' IOC' : '');
      ctx.fillStyle = '#8a9bb3';
      ctx.font = Math.max(8, 9.5 * cam.z) + 'px ' + fonts().mono;
      ctx.fillText(metaText, tx, s.y + sh * 0.67, tw);

      // Scope status indicator dot (top right)
      if (scopeCol) {
        ctx.save();
        ctx.fillStyle = scopeCol;
        ctx.shadowColor = scopeCol;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x + sw - 12 * cam.z, s.y + 13 * cam.z, 4 * cam.z, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.globalAlpha = 1;
    });

    // 6. Freehand strokes
    (st.strokes || []).forEach(drawStroke);
  }

  // ── Hit Testing ──

  function hitNode(sx, sy) {
    var st = S();
    for (var i = st.devices.length - 1; i >= 0; i--) {
      var d = st.devices[i], s = w2s(d.x, d.y);
      if (sx >= s.x && sx <= s.x + NW * cam.z && sy >= s.y && sy <= s.y + NH * cam.z) return d;
    }
    return null;
  }

  function hitNote(sx, sy) {
    var st = S();
    for (var i = (st.notes || []).length - 1; i >= 0; i--) {
      var n = st.notes[i], s = w2s(n.x, n.y);
      if (sx >= s.x && sx <= s.x + NW_NOTE * cam.z && sy >= s.y && sy <= s.y + NH_NOTE * cam.z) return n;
    }
    return null;
  }

  function hitShot(sx, sy) {
    var st = S();
    for (var i = (st.shots || []).length - 1; i >= 0; i--) {
      var sh = st.shots[i], s = w2s(sh.x, sh.y);
      if (sx >= s.x && sx <= s.x + (sh.w || 280) * cam.z && sy >= s.y && sy <= s.y + (sh.h || 180) * cam.z) return sh;
    }
    return null;
  }

  function strokeHit(sx, sy) {
    var st = S();
    var hit = null, best = 10;
    (st.strokes || []).forEach(function(stroke) {
      var pts = stroke.pts || [];
      for (var i = 1; i < pts.length; i++) {
        var a = w2s(pts[i - 1][0], pts[i - 1][1]), b = w2s(pts[i][0], pts[i][1]);
        var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
        var t = l2 ? Math.max(0, Math.min(1, ((sx - a.x) * dx + (sy - a.y) * dy) / l2)) : 0;
        var d = Math.hypot(sx - (a.x + t * dx), sy - (a.y + t * dy));
        if (d < best) { best = d; hit = stroke; }
      }
    });
    return hit;
  }

  function pickNode(sx, sy) {
    var d = hitNode(sx, sy); if (d) return { type: 'dev', obj: d };
    var n = hitNote(sx, sy); if (n) return { type: 'note', obj: n };
    var sh = hitShot(sx, sy); if (sh) return { type: 'shot', obj: sh };
    return null;
  }

  function addCanvasLink(aType, aId, bType, bId) {
    var st = S();
    ensureLinks();
    var exists = st.canvasLinks.some(function(l) {
      return (l.aType === aType && l.aId === aId && l.bType === bType && l.bId === bId) ||
             (l.aType === bType && l.aId === bId && l.bType === aType && l.bId === aId);
    });
    if (exists) {
      st.canvasLinks = st.canvasLinks.filter(function(l) {
        return !((l.aType === aType && l.aId === aId && l.bType === bType && l.bId === bId) ||
                 (l.aType === bType && l.aId === bId && l.bType === aType && l.bId === aId));
      });
      GHOST.toast('Link removed');
    } else {
      st.canvasLinks.push({ id: genId(), aType: aType, aId: aId, bType: bType, bId: bId });
      GHOST.toast('Nodes linked', 'ok');
    }
    save();
    renderInspector();
    renderCanvas();
  }

  // ── HTML Floating IOC Drawer ──

  function renderIocDrawer() {
    var st = S();
    var list = document.getElementById('cv-ioc-list');
    var cnt = document.getElementById('cv-ioc-count');
    var cntMini = document.getElementById('cv-ioc-count-mini');
    if (!list || !st) return;

    var q = ((document.getElementById('cv-ioc-filter') || {}).value || '').trim().toLowerCase();
    var all = st.iocs || [];
    if (cnt) cnt.textContent = all.length;
    if (cntMini) cntMini.textContent = all.length;

    var filtered = all.filter(function(i) {
      if (!q) return true;
      return (i.value + ' ' + i.type + ' ' + (i.notes || '')).toLowerCase().indexOf(q) !== -1;
    });

    if (!filtered.length) {
      list.innerHTML = '<div class="muted-meta" style="padding:14px 8px;text-align:center">' +
        (all.length ? 'No matching IOCs' : 'No IOCs yet') + '</div>';
      return;
    }

    list.innerHTML = filtered.map(function(ioc) {
      var meta = GHOST.TYPE_META[ioc.type] || { label: ioc.type, color: '#0099cc' };
      var barCol = GHOST.iocStatusColor ? GHOST.iocStatusColor(ioc.status) : meta.color;
      var devs = getIocLinkedDevs(ioc).length;
      var active = pinnedIocId === ioc.id || st.selIoc === ioc.id;
      return '<div class="cv-ioc-row' + (active ? ' active' : '') + '" data-cv-ioc="' + esc(ioc.id) + '">' +
        '<span class="cv-ioc-bar" style="background:' + barCol + '"></span>' +
        '<div class="cv-ioc-body">' +
          '<div class="cv-ioc-val" title="' + esc(ioc.value) + '">' + esc(ioc.value) + '</div>' +
          '<div class="cv-ioc-meta"><span>' + esc(meta.label) + '</span><span>·</span><span>' + devs + ' host' + (devs === 1 ? '' : 's') + '</span></div>' +
        '</div>' +
      '</div>';
    }).join('');

    list.querySelectorAll('[data-cv-ioc]').forEach(function(row) {
      var id = row.getAttribute('data-cv-ioc');
      row.onmouseenter = function() { hoverIocId = id; renderCanvas(); };
      row.onmouseleave = function() { if (hoverIocId === id) hoverIocId = null; renderCanvas(); };
      row.onclick = function() {
        var ioc = st.iocs.find(function(x) { return x.id === id; });
        if (!ioc) return;
        if (pinnedIocId === id) {
          pinnedIocId = null;
          st.selIoc = null;
        } else {
          pinnedIocId = id;
          setSelection('ioc', ioc);
        }
        renderIocDrawer();
        renderInspector();
        renderCanvas();
      };
    });
  }

  // ── Selection & Right Glass Inspector ──

  function clearSelection() {
    var st = S();
    if (st) { st.selDev = null; st.selIoc = null; }
    selNote = null; selShot = null; selStroke = null; pinnedIocId = null;
    renderIocDrawer();
    renderInspector();
    renderCanvas();
  }

  function setSelection(type, obj) {
    var st = S();
    if (!st) return;
    st.selDev = type === 'dev' ? obj.id : null;
    st.selIoc = type === 'ioc' ? obj.id : null;
    selNote = type === 'note' ? obj.id : null;
    selShot = type === 'shot' ? obj.id : null;
    selStroke = type === 'stroke' ? obj.id : null;
    if (type !== 'ioc') pinnedIocId = null;
    renderIocDrawer();
    renderInspector();
    renderCanvas();
  }

  function renderShotInspector(body, shot) {
    var st = S();
    var existing = new Set((st.iocs || []).map(function(i) { return (i.value || '').toLowerCase(); }));
    var found = shot.found || { iocs: [], timestamps: [], hosts: [] };
    var img = getShotImage(shot);

    var h = '<div class="field" style="margin-bottom:10px">' +
      '<label class="field-label" for="shot-cap">Caption</label>' +
      '<input class="input input-sm" id="shot-cap" value="' + esc(shot.caption || '') + '" placeholder="e.g. Sentinel alert detail"/>' +
    '</div>';

    if (img) {
      h += '<a class="shot-thumb" id="shot-open-full" href="' + img.src + '" target="_blank" title="Open full image">' +
        '<img src="' + img.src + '" alt="Screenshot"/></a>';
    }

    h += '<div class="insp-sub">' + esc(shotStatusText(shot)) + '</div>';

    if (found.iocs.length) {
      h += '<div class="insp-sec">Detected IOCs</div><div class="shot-iocs">';
      found.iocs.forEach(function(ioc, idx) {
        var dup = existing.has((ioc.value || '').toLowerCase());
        var meta = GHOST.TYPE_META[ioc.type] || { label: ioc.type, pill: 'pill-primary' };
        h += '<label class="shot-ioc' + (dup ? ' dup' : '') + '">' +
          '<input type="checkbox" data-shot-ioc="' + idx + '"' + (dup ? ' disabled' : ' checked') + '/>' +
          '<span class="type-tag">' + esc(meta.label) + '</span>' +
          '<span class="shot-ioc-val">' + esc(ioc.value) + '</span>' +
          (dup ? '<span class="muted-meta">exists</span>' : '') +
        '</label>';
      });
      h += '</div>';
    }

    if (found.timestamps.length) {
      h += '<div class="insp-sec">Timestamps</div><div class="shot-ts">' +
        found.timestamps.slice(0, 6).map(function(t) { return '<span class="mono-chip">' + esc(t) + '</span>'; }).join('') +
      '</div>';
    }

    h += '<div class="field" style="margin:10px 0">' +
      '<label class="field-label" for="shot-dev">Assign Events to Host</label>' +
      '<select class="select select-sm" id="shot-dev" style="width:100%">' +
        '<option value="">— pick or create host —</option>' +
        st.devices.map(function(d) {
          var match = found.hosts.length === 1 && found.hosts.indexOf(d.name.toUpperCase()) !== -1;
          return '<option value="' + esc(d.id) + '"' + (match ? ' selected' : '') + '>' + esc(d.name) + '</option>';
        }).join('') +
        found.hosts.filter(function(hn) {
          return !st.devices.some(function(d) { return d.name.toUpperCase() === hn; });
        }).map(function(hn) {
          return '<option value="__new__:' + esc(hn) + '">+ Create ' + esc(hn) + '</option>';
        }).join('') +
      '</select>' +
    '</div>';

    h += '<div class="bar-group" style="margin-bottom:12px">' +
      '<button type="button" class="btn btn-primary btn-sm flex-1" id="shot-add-case">' + GHOST.icon('plus', 14) + '<span>Add to Case</span></button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="shot-rerun" title="Re-run OCR">' + GHOST.icon('refresh', 14) + '</button>' +
      '<button type="button" class="btn btn-danger btn-sm" id="shot-del" title="Remove screenshot">' + GHOST.icon('trash', 14) + '</button>' +
    '</div>';

    h += '<div class="field">' +
      '<label class="field-label" for="shot-ocr">OCR Text</label>' +
      '<textarea class="textarea input-mono" id="shot-ocr" rows="5" placeholder="Extracted text…">' + esc(shot.ocr || '') + '</textarea>' +
    '</div>';

    body.innerHTML = h;

    const submit = document.getElementById('shot-add-case');
    const running = activeJobs.has(shot);
    submit.disabled = shot.added || running;
    if (!shot.added && found.hosts.length === 1 && !document.getElementById('shot-dev').value) {
      document.getElementById('shot-dev').value = '__new__:' + found.hosts[0];
    }
    const hostSelect = document.getElementById('shot-dev');
    const updateLabel = () => {
      submit.querySelector('span').textContent = hostSelect.value ? 'Add to case' : 'Add indicators only';
    };
    if (!shot.added) {
      hostSelect.onchange = updateLabel;
      updateLabel();
    }
    if (shot.added) submit.querySelector('span').textContent = 'Added to case';
    document.getElementById('shot-rerun').disabled = running;
    document.getElementById('shot-ocr').readOnly = running;
    document.getElementById('shot-cap').onchange = function(e) {
      shot.caption = e.target.value.trim();
      save(); renderCanvas();
    };
    document.getElementById('shot-ocr').onchange = function(e) {
      shot.ocr = e.target.value;
      reparseShot(shot);
    };
    document.getElementById('shot-del').onclick = deleteSelection;
    document.getElementById('shot-rerun').onclick = function() {
      if (!GHOST.images || !shot.img) return;
      GHOST.images.get(shot.img).then(function(blob) {
        if (!blob) { GHOST.toast('Image blob missing', 'err'); return; }
        runShotOCR(shot, URL.createObjectURL(blob));
      });
    };
    document.getElementById('shot-add-case').onclick = function() {
      var picked = [];
      body.querySelectorAll('[data-shot-ioc]:checked').forEach(function(cb) {
        var ioc = found.iocs[parseInt(cb.getAttribute('data-shot-ioc'), 10)];
        if (ioc) picked.push(ioc);
      });
      const value = document.getElementById('shot-dev').value;
      const create = value.startsWith('__new__:');
      GHOST.commitScreenshot({
        text: shot.ocr, shot, picked,
        devId: create ? '' : value,
        newDevName: create ? value.slice(8) : ''
      });
    };
  }

  function renderInspector() {
    var st = S();
    var panel = document.getElementById('cv-sidebar');
    var hdr = document.getElementById('cv-sidebar-hdr');
    var body = document.getElementById('cv-sidebar-body');
    if (!panel || !body || !st) return;

    panel.classList.remove('wide', 'is-empty');
    ensureLinks();

    // Screenshot selected
    if (selShot) {
      var shot = (st.shots || []).find(function(x) { return x.id === selShot; });
      if (shot) {
        panel.classList.add('wide');
        hdr.textContent = 'Screenshot Evidence';
        renderShotInspector(body, shot);
        return;
      }
    }

    // Freehand stroke selected
    if (selStroke) {
      var stroke = (st.strokes || []).find(function(x) { return x.id === selStroke; });
      if (stroke) {
        hdr.textContent = 'Annotation';
        var colors = ['#7df9ff', '#ff3366', '#ffaa00', '#00ffaa', '#a78bfa'];
        body.innerHTML =
          '<div class="insp-title">Freehand Stroke</div>' +
          '<div class="insp-sub">' + (stroke.pts || []).length + ' points</div>' +
          '<div class="insp-sec">Ink Color</div>' +
          '<div class="bar-group" style="margin-bottom:14px">' +
            colors.map(function(c) {
              return '<button type="button" class="icon-btn" data-stroke-col="' + c + '" style="background:' + c + ';width:24px;height:24px;border-radius:50%;border:2px solid ' + (stroke.color === c ? '#fff' : 'transparent') + '"></button>';
            }).join('') +
          '</div>' +
          '<button type="button" class="btn btn-danger btn-sm" id="insp-del-stroke" style="width:100%">' + GHOST.icon('trash', 14) + '<span>Delete Stroke</span></button>';
        body.querySelectorAll('[data-stroke-col]').forEach(function(b) {
          b.onclick = function() {
            stroke.color = b.getAttribute('data-stroke-col');
            save(); renderInspector(); renderCanvas();
          };
        });
        document.getElementById('insp-del-stroke').onclick = deleteSelection;
        return;
      }
    }

    // Device selected
    if (st.selDev) {
      var dev = st.devices.find(function(d) { return d.id === st.selDev; });
      if (dev) {
        panel.classList.add('wide');
        hdr.textContent = 'Host Inspector';
        var evs = (dev.events || []).slice().sort(function(a, b) { return b.ts.localeCompare(a.ts); });
        var iocs = (st.iocs || []).filter(function(i) {
          return (dev.events || []).some(function(e) { return e.iocs && e.iocs.indexOf(i.id) !== -1; });
        });
        var linkedDevs = st.edges.filter(function(e) { return e.a === dev.id || e.b === dev.id; }).map(function(e) {
          return st.devices.find(function(d) { return d.id === (e.a === dev.id ? e.b : e.a); });
        }).filter(Boolean);

        var h = '<div class="insp-title">' + esc(dev.name) + '</div>' +
          '<div class="insp-sub">' + esc(dev.type) + ' · ' + evs.length + ' event' + (evs.length === 1 ? '' : 's') + '</div>' +
          '<div class="field" style="margin-bottom:10px">' +
            '<label class="field-label" for="cv-dev-scope">Scope Status</label>' +
            '<select class="select select-sm" id="cv-dev-scope" style="width:100%">' +
              GHOST.SCOPE_OPTS.map(function(o) {
                return '<option value="' + o.id + '"' + ((dev.scope || 'unknown') === o.id ? ' selected' : '') + '>' + o.label + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="insp-sec">Quick Log Event</div>' +
          '<div class="cv-quick-ev">' +
            '<input class="input input-sm" id="cv-qe-act" placeholder="What happened? (Enter to log)"/>' +
            '<div class="cv-quick-ev-row">' +
              '<select class="select select-sm flex-1" id="cv-qe-sev">' +
                '<option value="critical">Critical</option><option value="high" selected>High</option>' +
                '<option value="medium">Medium</option><option value="low">Low</option><option value="info">Info</option>' +
              '</select>' +
              '<button type="button" class="btn btn-primary btn-sm" id="cv-qe-add">' + GHOST.icon('plus', 14) + '<span>Add</span></button>' +
            '</div>' +
          '</div>';

        h += '<div class="insp-sec">Recent Events (' + evs.length + ')</div>';
        if (evs.length) {
          h += '<div class="cv-ev-list">' + evs.slice(0, 5).map(function(ev) {
            return '<div class="cv-ev-item">' +
              '<span class="cv-ev-dot" style="background:' + GHOST.sevColor(ev.severity) + '"></span>' +
              '<div class="flex-1">' +
                '<div class="cv-ev-meta">' + esc((ev.ts || '').slice(5, 16)) + ' · ' + esc(ev.severity || 'info') + '</div>' +
                '<div class="cv-ev-text">' + esc(ev.action.slice(0, 100)) + '</div>' +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        } else {
          h += '<div class="muted-meta" style="margin-bottom:8px">No events logged on this host yet.</div>';
        }

        h += '<button type="button" class="btn btn-ghost btn-sm" id="cv-open-dev" style="width:100%;margin-bottom:6px">' +
          GHOST.icon('devices', 14) + '<span>Open Full Host Timeline</span></button>';

        if (iocs.length) {
          h += '<div class="insp-sec">Linked IOCs (' + iocs.length + ')</div>' +
            iocs.map(function(i) {
              return '<button type="button" class="insp-chip ioc-chip" data-jump-ioc="' + esc(i.id) + '">' + esc(i.value) + '</button>';
            }).join('');
        }
        if (linkedDevs.length) {
          h += '<div class="insp-sec">Connected Hosts (' + linkedDevs.length + ')</div>' +
            linkedDevs.map(function(d) {
              return '<button type="button" class="insp-chip" data-focus-dev="' + esc(d.id) + '">' + GHOST.icon('devices', 13) + '<span>' + esc(d.name) + '</span></button>';
            }).join('');
        }

        h += '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border-subtle)">' +
          '<button type="button" class="btn btn-danger btn-sm" id="cv-del-dev" style="width:100%">' + GHOST.icon('trash', 14) + '<span>Remove Host</span></button>' +
        '</div>';

        body.innerHTML = h;

        document.getElementById('cv-dev-scope').onchange = function(e) {
          dev.scope = e.target.value;
          save();
          if (GHOST.renderOpsView) GHOST.renderOpsView();
          renderCanvas();
          GHOST.toast(dev.name + ' scope → ' + dev.scope, 'ok');
        };
        var submitEv = function() {
          var inp = document.getElementById('cv-qe-act');
          var act = inp.value.trim();
          if (!act) return;
          if (GHOST.quickAddEvent) {
            GHOST.quickAddEvent({ devId: dev.id, action: act, severity: document.getElementById('cv-qe-sev').value, source: 'Manual' });
          }
          inp.value = '';
          renderInspector();
        };
        document.getElementById('cv-qe-add').onclick = submitEv;
        document.getElementById('cv-qe-act').onkeydown = function(e) { if (e.key === 'Enter') submitEv(); };
        document.getElementById('cv-open-dev').onclick = function() {
          st.selDev = dev.id;
          if (GHOST.switchView) GHOST.switchView('dev');
        };
        document.getElementById('cv-del-dev').onclick = deleteSelection;

        body.querySelectorAll('[data-jump-ioc]').forEach(function(b) {
          b.onclick = function() {
            st.selIoc = b.getAttribute('data-jump-ioc');
            if (GHOST.switchView) GHOST.switchView('ioc');
          };
        });
        body.querySelectorAll('[data-focus-dev]').forEach(function(b) {
          b.onclick = function() {
            var target = st.devices.find(function(d) { return d.id === b.getAttribute('data-focus-dev'); });
            if (target) setSelection('dev', target);
          };
        });
        return;
      }
    }

    // Note selected
    if (selNote) {
      var note = (st.notes || []).find(function(n) { return n.id === selNote; });
      if (note) {
        hdr.textContent = 'Note Inspector';
        body.innerHTML =
          '<div class="field" style="margin-bottom:12px">' +
            '<label class="field-label" for="insp-note-txt">Note Content</label>' +
            '<textarea class="textarea" id="insp-note-txt" rows="7" placeholder="Analyst observation…">' + esc(note.text || '') + '</textarea>' +
          '</div>' +
          '<button type="button" class="btn btn-danger btn-sm" id="insp-del-note" style="width:100%">' + GHOST.icon('trash', 14) + '<span>Delete Note</span></button>';
        document.getElementById('insp-note-txt').oninput = function(e) {
          note.text = e.target.value;
          save(); renderCanvas();
        };
        document.getElementById('insp-del-note').onclick = deleteSelection;
        return;
      }
    }

    // IOC selected
    if (st.selIoc) {
      var ioc = st.iocs.find(function(i) { return i.id === st.selIoc; });
      if (ioc) {
        hdr.textContent = 'IOC Trace';
        var meta = GHOST.TYPE_META[ioc.type] || { label: ioc.type, pill: 'pill-primary' };
        var linked = getIocLinkedDevs(ioc);
        body.innerHTML =
          '<div class="bar-group" style="margin-bottom:8px">' +
            '<span class="type-tag">' + esc(meta.label) + '</span>' +
            GHOST.iocStatusBadgeHtml(ioc.status) +
          '</div>' +
          '<div class="insp-title input-mono" style="font-size:0.86rem">' + esc(ioc.value) + '</div>' +
          (ioc.notes ? '<div class="insp-sub" style="margin-top:4px">' + esc(ioc.notes) + '</div>' : '') +
          '<div class="bar-group" style="margin:10px 0">' +
            '<button type="button" class="btn btn-primary btn-sm flex-1" id="insp-copy-defang">' + GHOST.icon('copy', 13) + '<span>Defang</span></button>' +
            '<button type="button" class="btn btn-ghost btn-sm flex-1" id="insp-open-ioc">Open Registry</button>' +
          '</div>' +
          '<div class="insp-sec">Observed On (' + linked.length + ' host' + (linked.length === 1 ? '' : 's') + ')</div>' +
          (linked.length
            ? linked.map(function(d) {
                return '<button type="button" class="insp-chip" data-focus-dev="' + esc(d.id) + '">' + GHOST.icon('devices', 13) + '<span>' + esc(d.name) + '</span></button>';
              }).join('')
            : '<div class="muted-meta">Not linked to any host events yet.</div>');

        document.getElementById('insp-copy-defang').onclick = function() {
          var df = GHOST.defang(ioc);
          navigator.clipboard.writeText(df).then(function() { GHOST.toast('Copied: ' + df, 'ok'); }).catch(function() { GHOST.toast('Clipboard blocked', 'err'); });
        };
        document.getElementById('insp-open-ioc').onclick = function() {
          if (GHOST.switchView) GHOST.switchView('ioc');
        };
        body.querySelectorAll('[data-focus-dev]').forEach(function(b) {
          b.onclick = function() {
            var target = st.devices.find(function(d) { return d.id === b.getAttribute('data-focus-dev'); });
            if (target) setSelection('dev', target);
          };
        });
        return;
      }
    }

    // Empty selection state
    panel.classList.add('is-empty');
    hdr.textContent = 'Inspector';
    body.innerHTML = '<div class="muted-meta" style="line-height:1.55">Click any host, note, screenshot, or IOC to inspect &amp; log events. Paste (<kbd>Ctrl+V</kbd>) or drop screenshots directly onto the board.</div>';
  }

  function deleteSelection() {
    var st = S();
    if (!st) return;
    ensureLinks();
    if (selStroke) {
      st.strokes = (st.strokes || []).filter(function(x) { return x.id !== selStroke; });
      selStroke = null;
      save(); renderInspector(); renderCanvas();
      GHOST.toast('Stroke removed');
      return;
    }
    if (selShot) {
      var shot = (st.shots || []).find(function(x) { return x.id === selShot; });
      st.shots = (st.shots || []).filter(function(x) { return x.id !== selShot; });
      st.canvasLinks = st.canvasLinks.filter(function(l) {
        return !(l.aType === 'shot' && l.aId === selShot) && !(l.bType === 'shot' && l.bId === selShot);
      });
      selShot = null;
      save();
      if (shot && shot.img && GHOST.releaseImage) GHOST.releaseImage(shot.img);
      renderInspector(); renderCanvas();
      GHOST.toast('Screenshot removed');
      return;
    }
    if (selNote) {
      st.notes = (st.notes || []).filter(function(n) { return n.id !== selNote; });
      st.canvasLinks = st.canvasLinks.filter(function(l) {
        return !(l.aType === 'note' && l.aId === selNote) && !(l.bType === 'note' && l.bId === selNote);
      });
      selNote = null;
      save(); renderInspector(); renderCanvas();
      GHOST.toast('Note removed');
      return;
    }
    if (st.selDev) {
      var dev = st.devices.find(function(d) { return d.id === st.selDev; });
      if (!dev || !confirm('Remove host "' + dev.name + '" and its ' + (dev.events || []).length + ' event(s)?')) return;
      var rid = dev.id;
      st.devices = st.devices.filter(function(d) { return d.id !== rid; });
      st.edges = st.edges.filter(function(e) { return e.a !== rid && e.b !== rid; });
      st.canvasLinks = st.canvasLinks.filter(function(l) {
        return !(l.aType === 'dev' && l.aId === rid) && !(l.bType === 'dev' && l.bId === rid);
      });
      st.selDev = null;
      save();
      if (GHOST.refreshAllViews) GHOST.refreshAllViews();
      GHOST.toast('Host removed');
    }
  }

  // ── Screenshot Drop / Paste + OCR Queue ──

  const activeJobs = new WeakSet();
  async function runShotOCR(shot, source, autoAdd = false) {
    const state = S();
    activeJobs.add(shot);
    shot.ocrStatus = 'running';
    renderCanvas();
    if (selShot === shot.id) renderInspector();
    try {
      const text = await GHOST.ocrQueued(source);
      if (S() !== state || !state.shots.includes(shot)) return;
      shot.ocr = text;
      shot.found = GHOST.parseShotText(text);
      shot.ocrStatus = 'done';
    } catch {
      shot.ocrStatus = 'error';
    } finally {
      URL.revokeObjectURL(source);
      activeJobs.delete(shot);
    }
    if (S() !== state || !state.shots.includes(shot)) return;
    if (autoAdd && shot.ocrStatus === 'done' && shot.found.hosts.length === 1 && shot.found.hasTimedEvents) {
      GHOST.commitScreenshot({text: shot.ocr, shot, newDevName: shot.found.hosts[0], auto: true});
    } else {
      save();
      GHOST.renderMap();
      renderCanvas();
      if (selShot === shot.id) renderInspector();
    }
  }

  function reparseShot(shot) {
    shot.found = GHOST.parseShotText(shot.ocr || '');
    save(); renderCanvas();
    if (selShot === shot.id) renderInspector();
  }

  function pinImageFiles(blobs, worldPoint) {
    var st = S();
    if (!st || !GHOST.createShotFromBlob) return;
    const fromMap = GHOST.activeView === 'map';
    const autoAdd = document.getElementById('shot-auto').checked;
    if (!fromMap && GHOST.activeView !== 'canvas') GHOST.switchView('canvas');
    var base = worldPoint || (fromMap ? {x: 0, y: 0} : s2w(cssW / 2, cssH / 2));
    Array.from(blobs).forEach(function(blob, i) {
      if (!blob || !blob.type || blob.type.indexOf('image/') !== 0) return;
      GHOST.createShotFromBlob(blob, { x: base.x + i * 36, y: base.y + i * 36 }).then(function(res) {
        if (S() !== st) {
          URL.revokeObjectURL(res.ocrSource);
          GHOST.releaseImage(res.shot.img);
          return;
        }
        if (!st.shots) st.shots = [];
        const duplicate = st.shots.find(shot => shot.img === res.shot.img);
        if (duplicate) {
          URL.revokeObjectURL(res.ocrSource);
          if (GHOST.activeView === 'canvas') setSelection('shot', duplicate);
          GHOST.toast('Screenshot already pinned');
          return;
        }
        if (fromMap) {
          const left = Math.min(0, ...st.devices.map(d => d.x), ...st.notes.map(n => n.x)) - 360;
          res.shot.x = left;
          res.shot.y = Math.max(0, ...st.shots.map(s => s.y + s.h + 24));
          needsFit = true;
        }
        st.shots.push(res.shot);
        if (GHOST.activeView === 'canvas') setSelection('shot', res.shot);
        save(); renderCanvas();
        runShotOCR(res.shot, res.ocrSource, autoAdd);
        GHOST.renderMap();
      }).catch(function() { GHOST.toast('Could not load image', 'err'); });
    });
  }

  function setTool(t) {
    cvMode = t;
    connectSrc = null;
    document.querySelectorAll('.dock-btn[data-tool]').forEach(function(b) {
      b.classList.toggle('active', b.getAttribute('data-tool') === t);
    });
    if (cvEl) {
      cvEl.classList.toggle('drawing', t === 'draw');
      cvEl.classList.toggle('connecting', t === 'connect');
    }
    renderCanvas();
  }

  function addNoteAtCenter(presetText) {
    var st = S();
    if (!st) return;
    if (!st.notes) st.notes = [];
    var pt = s2w(cssW / 2, cssH / 2);
    var note = {
      id: genId(),
      x: Math.round(pt.x - NW_NOTE / 2 + (Math.random() - 0.5) * 60),
      y: Math.round(pt.y - NH_NOTE / 2 + (Math.random() - 0.5) * 60),
      text: presetText || 'New note — edit in inspector or double-click'
    };
    st.notes.push(note);
    setSelection('note', note);
    save();
    renderCanvas();
  }

  // ── Wiring & Public API ──

  GHOST.renderCanvas = function() {
    renderIocDrawer();
    renderInspector();
    renderCanvas();
  };

  var needsFit = true;
  GHOST.rerequestCanvas = function() {
    if (GHOST.activeView === 'canvas') {
      resizeCV();
      if (needsFit) fitCanvasToContent();
      needsFit = false;
    }
  };

  GHOST.fitCanvas = fitCanvasToContent;
  GHOST.resetCanvasEphemeral = function() {
    dragNode = null; dragNote = null; dragShot = null; panState = null;
    connectSrc = null; drawing = null;
    selNote = null; selShot = null; selStroke = null;
    hoverIocId = null; pinnedIocId = null; hoverNode = null;
    needsFit = true;
    shotImgs.clear();
    setTool('select');
  };
  GHOST.reviewShot = function(shot) {
    GHOST.switchView('canvas');
    cam = { x: -shot.x - shot.w / 2, y: -shot.y - shot.h / 2, z: 1 };
    updateZoomLabel();
    setSelection('shot', shot);
  };
  GHOST.pinCanvasImages = pinImageFiles;
  GHOST.addCanvasNote = addNoteAtCenter;
  GHOST.deleteCanvasSelection = deleteSelection;
  GHOST.setCanvasTool = setTool;

  GHOST.wireCanvas = function() {
    cvEl = document.getElementById('cv');
    if (!cvEl) return;
    ctx = cvEl.getContext('2d');

    window.addEventListener('resize', function() {
      if (GHOST.activeView === 'canvas') resizeCV();
    });

    // Mouse interactions
    cvEl.onmousedown = function(e) {
      var st = S();
      if (!st) return;
      if (e.button === 1 || spaceDown) {
        panState = { mx: e.offsetX, my: e.offsetY, cx: cam.x, cy: cam.y };
        cvEl.classList.add('panning');
        e.preventDefault();
        return;
      }
      if (cvMode === 'draw') {
        var w = s2w(e.offsetX, e.offsetY);
        drawing = { id: genId(), color: '#7df9ff', w: 2.4, pts: [[Math.round(w.x), Math.round(w.y)]] };
        if (!st.strokes) st.strokes = [];
        st.strokes.push(drawing);
        return;
      }

      var picked = pickNode(e.offsetX, e.offsetY);
      if (cvMode === 'connect') {
        if (picked) {
          if (!connectSrc) {
            connectSrc = picked;
            renderCanvas();
          } else if (connectSrc.type === 'dev' && picked.type === 'dev' && connectSrc.obj.id !== picked.obj.id) {
            var exists = st.edges.find(function(ed) {
              return (ed.a === connectSrc.obj.id && ed.b === picked.obj.id) || (ed.a === picked.obj.id && ed.b === connectSrc.obj.id);
            });
            if (!exists) {
              st.edges.push({ id: genId(), a: connectSrc.obj.id, b: picked.obj.id });
              save(); GHOST.toast('Hosts connected', 'ok');
            } else {
              st.edges = st.edges.filter(function(ed) { return ed.id !== exists.id; });
              save(); GHOST.toast('Connection removed');
            }
            connectSrc = null;
            renderInspector(); renderCanvas();
          } else if (connectSrc.obj.id !== picked.obj.id || connectSrc.type !== picked.type) {
            addCanvasLink(connectSrc.type, connectSrc.obj.id, picked.type, picked.obj.id);
            connectSrc = null;
          }
        } else {
          connectSrc = null;
          renderCanvas();
        }
        return;
      }

      if (picked) {
        var drag = { obj: picked.obj, ox: e.offsetX, oy: e.offsetY, sx: picked.obj.x, sy: picked.obj.y };
        if (picked.type === 'dev') dragNode = drag;
        else if (picked.type === 'note') dragNote = drag;
        else if (picked.type === 'shot') dragShot = drag;
        setSelection(picked.type, picked.obj);
        cvEl.classList.add('dragging');
        return;
      }

      var hitS = strokeHit(e.offsetX, e.offsetY);
      if (hitS) { setSelection('stroke', hitS); return; }

      panState = { mx: e.offsetX, my: e.offsetY, cx: cam.x, cy: cam.y };
      clearSelection();
      cvEl.classList.add('panning');
    };

    cvEl.onmousemove = function(e) {
      if (drawing) {
        var w = s2w(e.offsetX, e.offsetY);
        var last = drawing.pts[drawing.pts.length - 1];
        if (Math.hypot(w.x - last[0], w.y - last[1]) * cam.z >= 2.5) {
          drawing.pts.push([Math.round(w.x), Math.round(w.y)]);
          renderCanvas();
        }
        return;
      }
      if (dragNode) {
        dragNode.obj.x = dragNode.sx + (e.offsetX - dragNode.ox) / cam.z;
        dragNode.obj.y = dragNode.sy + (e.offsetY - dragNode.oy) / cam.z;
        renderCanvas();
      } else if (dragNote) {
        dragNote.obj.x = dragNote.sx + (e.offsetX - dragNote.ox) / cam.z;
        dragNote.obj.y = dragNote.sy + (e.offsetY - dragNote.oy) / cam.z;
        renderCanvas();
      } else if (dragShot) {
        dragShot.obj.x = dragShot.sx + (e.offsetX - dragShot.ox) / cam.z;
        dragShot.obj.y = dragShot.sy + (e.offsetY - dragShot.oy) / cam.z;
        renderCanvas();
      } else if (panState) {
        cam.x = panState.cx + (e.offsetX - panState.mx) / cam.z;
        cam.y = panState.cy + (e.offsetY - panState.my) / cam.z;
        renderCanvas();
      } else {
        var p = pickNode(e.offsetX, e.offsetY);
        var hn = p ? { type: p.type, id: p.obj.id } : null;
        var prev = hoverNode ? hoverNode.type + hoverNode.id : '';
        var next = hn ? hn.type + hn.id : '';
        if (prev !== next) {
          hoverNode = hn;
          cvEl.style.cursor = cvMode === 'select' ? (hn ? 'pointer' : 'default') : '';
          renderCanvas();
        }
      }
    };

    function endGesture() {
      var st = S();
      if (drawing) {
        if (drawing.pts.length < 2 && st) st.strokes = st.strokes.filter(function(x) { return x !== drawing; });
        drawing = null;
        save(); renderCanvas();
      }
      if (dragNode || dragNote || dragShot) save();
      dragNode = null; dragNote = null; dragShot = null; panState = null;
      cvEl.classList.remove('dragging', 'panning');
    }
    cvEl.onmouseup = endGesture;
    cvEl.onmouseleave = function() {
      endGesture();
      if (hoverNode) { hoverNode = null; renderCanvas(); }
    };

    cvEl.ondblclick = function(e) {
      var note = hitNote(e.offsetX, e.offsetY);
      if (note && GHOST.showEditNoteModal) {
        GHOST.showEditNoteModal(note, function() { save(); renderInspector(); renderCanvas(); });
        return;
      }
      var dev = hitNode(e.offsetX, e.offsetY);
      if (dev && S()) {
        S().selDev = dev.id;
        if (GHOST.switchView) GHOST.switchView('dev');
      }
    };

    cvEl.onwheel = function(e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.1 : 0.91;
      var before = s2w(e.offsetX, e.offsetY);
      cam.z = Math.max(0.3, Math.min(2.6, cam.z * factor));
      var after = s2w(e.offsetX, e.offsetY);
      cam.x += after.x - before.x;
      cam.y += after.y - before.y;
      updateZoomLabel();
      renderCanvas();
    };

    // Drag-and-drop screenshots onto canvas
    var viewEl = document.getElementById('view-canvas');
    if (viewEl) {
      viewEl.addEventListener('dragover', function(e) {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) {
          e.preventDefault();
          viewEl.classList.add('drop-hover');
        }
      });
      viewEl.addEventListener('dragleave', function(e) {
        if (!viewEl.contains(e.relatedTarget)) viewEl.classList.remove('drop-hover');
      });
      viewEl.addEventListener('drop', function(e) {
        viewEl.classList.remove('drop-hover');
        if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
        e.preventDefault();
        var rect = cvEl.getBoundingClientRect();
        pinImageFiles(e.dataTransfer.files, s2w(e.clientX - rect.left, e.clientY - rect.top));
      });
    }

    // Floating dock buttons
    document.querySelectorAll('.dock-btn[data-tool]').forEach(function(btn) {
      btn.onclick = function() { setTool(btn.getAttribute('data-tool')); };
    });
    document.getElementById('cv-add-dev').onclick = function() {
      if (GHOST.showDevModal) GHOST.showDevModal();
    };
    document.getElementById('cv-add-note').onclick = function() { addNoteAtCenter(); };
    document.getElementById('cv-add-ioc').onclick = function() {
      if (GHOST.showIOCModal) GHOST.showIOCModal();
    };
    document.getElementById('cv-add-shot').onclick = function() {
      document.getElementById('cv-shot-file').click();
    };
    document.getElementById('cv-shot-file').onchange = function(e) {
      if (e.target.files && e.target.files.length) pinImageFiles(e.target.files);
      e.target.value = '';
    };
    document.getElementById('cv-zoom-in').onclick = function() {
      cam.z = Math.min(2.6, cam.z * 1.18); updateZoomLabel(); renderCanvas();
    };
    document.getElementById('cv-zoom-out').onclick = function() {
      cam.z = Math.max(0.3, cam.z * 0.85); updateZoomLabel(); renderCanvas();
    };
    document.getElementById('cv-reset').onclick = fitCanvasToContent;
    document.getElementById('cv-help').onclick = function() {
      if (GHOST.showShortcutsModal) GHOST.showShortcutsModal();
    };

    // IOC drawer collapse / filter
    var drawer = document.getElementById('cv-ioc-drawer');
    var reopen = document.getElementById('cv-ioc-reopen');
    document.getElementById('cv-ioc-toggle').onclick = function() {
      drawer.classList.add('hidden');
      reopen.hidden = false;
    };
    reopen.onclick = function() {
      drawer.classList.remove('hidden');
      reopen.hidden = true;
    };
    document.getElementById('cv-ioc-filter').oninput = renderIocDrawer;
    document.getElementById('cv-inspector-close').onclick = clearSelection;

    // Spacebar pan
    document.addEventListener('keydown', function(e) {
      if (e.code === 'Space' && GHOST.activeView === 'canvas' && !GHOST.isTypingTarget(e.target)) {
        spaceDown = true;
        cvEl.classList.add('space-pan');
        e.preventDefault();
      }
    });
    document.addEventListener('keyup', function(e) {
      if (e.code === 'Space') {
        spaceDown = false;
        cvEl.classList.remove('space-pan');
      }
    });
  };
})();
