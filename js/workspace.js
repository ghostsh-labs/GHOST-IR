(function(){
'use strict';

const MITRE_TECHS = GHOST.MITRE_TECHS;
let S = null;
let curView = 'canvas';
const genId = GHOST.genId;
const toast = GHOST.toast;
const parseText = GHOST.parseText;
function extractIOCs(txt) { return GHOST.extractIOCs(txt, S ? S.iocs : []); }
const TYPE_META = GHOST.TYPE_META;
const sevClass = GHOST.sevClass;
const tagClass = GHOST.tagClass;
const timeDiff = GHOST.timeDiff;

function save() {
  if (!S || !GHOST.currentCaseId) return;
  try {
    GHOST.saveCase(GHOST.currentCaseId, S);
    var el = document.getElementById('save-status');
    if (el) el.textContent = 'SAVED';
  } catch (e) {
    var el2 = document.getElementById('save-status');
    if (el2) el2.textContent = 'ERR';
  }
}

function updateCaseBar(){
  if (!S) return;
  document.getElementById('cb-case').textContent=S.meta.title||S.meta.caseId||' - ';
  document.getElementById('cb-case-id').textContent=S.meta.caseId||'';
  document.getElementById('cb-analyst').textContent=S.meta.analyst||' - ';
  document.getElementById('cb-class').textContent=S.meta.classification||'UNCLASSIFIED';
  document.getElementById('cb-status').textContent=S.meta.status||'OPEN';
}

// ---
// VIEW SWITCHING
// ---
let tlMode = 'list';
let opsMode = 'case';
let reportMode = 'brief';

function setTlMode(mode) {
  tlMode = mode || 'list';
  document.querySelectorAll('#tl-mode-group .submode-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.tlMode === tlMode);
  });
  var listFilters = document.getElementById('tl-list-filters');
  var kcTools = document.getElementById('tl-kc-tools');
  var panelList = document.getElementById('tl-panel-list');
  var panelKc = document.getElementById('tl-panel-kc');
  if (listFilters) listFilters.style.display = tlMode === 'list' ? 'flex' : 'none';
  if (kcTools) kcTools.style.display = tlMode === 'kc' ? 'flex' : 'none';
  if (panelList) panelList.style.display = tlMode === 'list' ? 'block' : 'none';
  if (panelKc) panelKc.style.display = tlMode === 'kc' ? 'block' : 'none';
  if (tlMode === 'list') renderTL();
  else renderKillChain();
}

function setOpsMode(mode) {
  opsMode = mode || 'case';
  document.querySelectorAll('#ops-mode-group .submode-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.opsMode === opsMode);
  });
  var panelCase = document.getElementById('ops-panel-case');
  var panelCt = document.getElementById('ops-panel-contain');
  if (panelCase) panelCase.style.display = opsMode === 'case' ? 'block' : 'none';
  if (panelCt) {
    panelCt.style.display = opsMode === 'contain' ? 'flex' : 'none';
  }
  if (opsMode === 'case' && GHOST.renderOpsView) GHOST.renderOpsView();
  if (opsMode === 'contain') renderContainment();
}

function setReportMode(mode) {
  reportMode = mode || 'brief';
  document.querySelectorAll('#report-mode-group .submode-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.reportMode === reportMode);
  });
  var brief = document.getElementById('report-panel-brief');
  var exp = document.getElementById('report-panel-export');
  var det = document.getElementById('report-panel-detect');
  if (brief) brief.style.display = reportMode === 'brief' ? 'flex' : 'none';
  if (exp) exp.style.display = reportMode === 'export' ? 'block' : 'none';
  if (det) det.style.display = reportMode === 'detect' ? 'flex' : 'none';
  var genBtn = document.getElementById('narr-gen');
  var copyBtn = document.getElementById('narr-copy');
  var dlBtn = document.getElementById('narr-dl');
  if (genBtn) genBtn.style.display = reportMode === 'brief' ? '' : 'none';
  if (copyBtn) copyBtn.style.display = reportMode === 'brief' ? '' : 'none';
  if (dlBtn) dlBtn.style.display = reportMode === 'brief' ? '' : 'none';
}

function openIntakeModal() {
  var m = document.getElementById('intake-modal');
  if (!m) return;
  m.style.display = 'flex';
  m.setAttribute('aria-hidden', 'false');
  populateIntakeDevSel();
  var raw = document.getElementById('intake-raw');
  if (raw) setTimeout(function() { raw.focus(); }, 50);
}

function closeIntakeModal() {
  var m = document.getElementById('intake-modal');
  if (!m) return;
  m.style.display = 'none';
  m.setAttribute('aria-hidden', 'true');
}

document.querySelectorAll('.tab').forEach(t=>{
  t.onclick=()=>{
    curView=t.dataset.view;
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));
    var viewEl = document.getElementById('view-'+curView);
    if (viewEl) viewEl.classList.add('active');
    if(curView==='tl')setTlMode(tlMode);
    else if(curView==='dev')renderDevView();
    else if(curView==='ioc'){renderIOCView();renderIOCDetail();}
    else if(curView==='canvas'){renderCanvas();renderCvSidebar();}
    else if(curView==='theory'){renderTheoryList();renderTheoryDetail();}
    else if(curView==='accounts'){if(GHOST.renderAccountsView)GHOST.renderAccountsView();}
    else if(curView==='ops')setOpsMode(opsMode);
    else if(curView==='report'){setReportMode(reportMode);if(reportMode==='brief')buildLivingBrief();}
  };
});

document.querySelectorAll('#tl-mode-group .submode-btn').forEach(function(btn) {
  btn.onclick = function() { setTlMode(btn.dataset.tlMode); };
});
document.querySelectorAll('#ops-mode-group .submode-btn').forEach(function(btn) {
  btn.onclick = function() { setOpsMode(btn.dataset.opsMode); };
});
document.querySelectorAll('#report-mode-group .submode-btn').forEach(function(btn) {
  btn.onclick = function() { setReportMode(btn.dataset.reportMode); };
});

var intakeOpen = document.getElementById('btn-intake-open');
if (intakeOpen) intakeOpen.onclick = openIntakeModal;
var intakeOpenDev = document.getElementById('btn-intake-open-dev');
if (intakeOpenDev) intakeOpenDev.onclick = openIntakeModal;
var intakeX = document.getElementById('intake-modal-x');
if (intakeX) intakeX.onclick = closeIntakeModal;
var intakeModal = document.getElementById('intake-modal');
if (intakeModal) {
  intakeModal.addEventListener('click', function(e) {
    if (e.target === intakeModal) closeIntakeModal();
  });
}

// ---
// CANVAS
// ---
const cvEl=document.getElementById('cv');
const ctx=cvEl.getContext('2d');
let cam={x:0,y:0,z:1};
let dragNode=null,dragNote=null,dragIocPane=null,panState=null;
let connectSrc=null;
let selNote=null;
let hoverIocId=null;
let iocPaneScroll=0;
let cvMode='select';
const NW=142,NH=52,NW_NOTE=200,NH_NOTE=88;
const IOC_PANE_W=272,IOC_PANE_HDR=48,IOC_ROW_H=40,IOC_PANE_PAD=6,IOC_PANE_BODY_MAX=320;
const NCOL={server:'#00b4ff',workstation:'#a855f7',external:'#ff4040',network:'#ffaa00'};
const IOC_COL={ip:'#ff6060',domain:'#ffaa00',url:'#ff8c00',hash:'#a855f7',file:'#00b4ff'};

function canvasFonts(){
  return GHOST.getDisplayFonts ? GHOST.getDisplayFonts() : { mono:'Share Tech Mono,monospace', heading:'Rajdhani,sans-serif' };
}

function ensureCanvasLinks(){if(!S.canvasLinks)S.canvasLinks=[];}

function wobbleSeed(seed,t){let h=0;for(let i=0;i<(seed||'').length;i++)h=((h<<5)-h)+seed.charCodeAt(i);return Math.sin(h*0.17+t*1.3)*5*cam.z;}

function sketchLine(x1,y1,x2,y2,seed,color,lw){
  const mx=(x1+x2)/2,my=(y1+y2)/2,dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1;
  const nx=-dy/len,ny=dx/len,w1=wobbleSeed(seed,0),w2=wobbleSeed(seed,1);
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(x1,y1);
  ctx.quadraticCurveTo(mx+nx*w1,my+ny*w1,x2,y2);
  ctx.globalAlpha=0.92;ctx.stroke();
  ctx.globalAlpha=0.35;ctx.lineWidth=lw*0.55;
  ctx.beginPath();ctx.moveTo(x1,y1);
  ctx.quadraticCurveTo(mx+nx*w2*0.6,my+ny*w2*0.6,x2,y2);ctx.stroke();
  ctx.restore();
}

function ensureIocPane(){
  if(!S.iocPane)S.iocPane={x:-360,y:80};
}

function getIocPaneScrollMax(p){
  return Math.max(0,p.count*p.rowH-p.bodyH);
}

function clampIocPaneScroll(p){
  iocPaneScroll=Math.max(0,Math.min(iocPaneScroll,getIocPaneScrollMax(p)));
}

function getIocPaneLayout(){
  ensureIocPane();
  const count=S.iocs.length;
  const contentH=count*IOC_ROW_H;
  const bodyH=count?Math.min(contentH,IOC_PANE_BODY_MAX):0;
  return{
    x:S.iocPane.x,y:S.iocPane.y,
    w:IOC_PANE_W,h:IOC_PANE_HDR+bodyH+IOC_PANE_PAD,
    hdr:IOC_PANE_HDR,rowH:IOC_ROW_H,count:count,bodyH:bodyH,
    scrollMax:Math.max(0,contentH-bodyH)
  };
}

function getIocRowAnchorWorld(iocIdx){
  const p=getIocPaneLayout();
  clampIocPaneScroll(p);
  const rowY=p.y+p.hdr+iocIdx*p.rowH-iocPaneScroll+p.rowH/2;
  return{x:p.x+p.w,y:rowY};
}

function nodeCenter(type,obj){
  if(type==='dev')return{x:obj.x+NW/2,y:obj.y+NH/2,w:NW,h:NH};
  if(type==='note')return{x:obj.x+NW_NOTE/2,y:obj.y+NH_NOTE/2,w:NW_NOTE,h:NH_NOTE};
  if(type==='ioc'){
    const idx=S.iocs.findIndex(i=>i.id===obj.id);
    const a=idx>=0?getIocRowAnchorWorld(idx):{x:S.iocPane.x,y:S.iocPane.y};
    return{x:a.x,y:a.y,w:IOC_PANE_W,h:IOC_ROW_H};
  }
  return{x:0,y:0,w:0,h:0};
}

function getIocLinkedDevs(ioc){
  const ids=new Set();
  S.devices.forEach(d=>{
    if(d.events.some(ev=>(ev.iocs||[]).includes(ioc.id)))ids.add(d.id);
    if(hasCanvasLink('ioc',ioc.id,'dev',d.id))ids.add(d.id);
  });
  return[...ids].map(id=>S.devices.find(d=>d.id===id)).filter(Boolean);
}

function getActiveIocId(){
  return hoverIocId||S.selIoc||null;
}

function getIocInvestigationContext(iocId){
  const devIds=new Set();
  const ioc=S.iocs.find(i=>i.id===iocId);
  if(!ioc)return{devIds,edgeIds:new Set(),linkIds:new Set()};
  S.devices.forEach(d=>{
    if(d.events.some(ev=>(ev.iocs||[]).includes(iocId)))devIds.add(d.id);
    if(hasCanvasLink('ioc',iocId,'dev',d.id))devIds.add(d.id);
  });
  const edgeIds=new Set();
  S.edges.forEach(e=>{
    if(devIds.has(e.a)||devIds.has(e.b))edgeIds.add(e.id);
  });
  const linkIds=new Set();
  ensureCanvasLinks();
  S.canvasLinks.forEach(l=>{
    if(l.aType==='ioc'||l.bType==='ioc')return;
    if((l.aType==='dev'&&devIds.has(l.aId))||(l.bType==='dev'&&devIds.has(l.bId)))linkIds.add(l.id);
  });
  return{devIds,edgeIds,linkIds};
}

function drawIocPane(){
  if(!S.iocs.length)return;
  const p=getIocPaneLayout();
  clampIocPaneScroll(p);
  const s=w2s(p.x,p.y);
  const sw=p.w*cam.z,sh=p.h*cam.z;
  if(s.x+sw<0||s.x>cvEl.width||s.y+sh<0||s.y>cvEl.height)return;
  const hdrH=p.hdr*cam.z;
  const bodyH=p.bodyH*cam.z;
  const pad=10*cam.z;
  ctx.save();
  ctx.shadowColor='rgba(255,140,0,0.35)';ctx.shadowBlur=16*cam.z;
  ctx.fillStyle='rgba(8,10,18,0.98)';ctx.strokeStyle='rgba(255,140,0,0.45)';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(s.x,s.y,sw,sh,8*cam.z);ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;
  ctx.fillStyle='rgba(255,140,0,0.12)';ctx.beginPath();ctx.roundRect(s.x,s.y,sw,hdrH,8*cam.z);ctx.fill();
  ctx.strokeStyle='rgba(255,140,0,0.2)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(s.x+pad,s.y+hdrH);ctx.lineTo(s.x+sw-pad,s.y+hdrH);ctx.stroke();
  const titleFs=Math.max(10,12*cam.z);
  const hintFs=Math.max(7,8*cam.z);
  ctx.textBaseline='top';
  ctx.fillStyle='#ffaa44';ctx.font=`600 ${titleFs}px ${canvasFonts().heading}`;
  ctx.fillText('◈  IOC',s.x+pad,s.y+10*cam.z);
  const countLabel=String(S.iocs.length);
  ctx.font=`600 ${Math.max(8,9*cam.z)}px ${canvasFonts().mono}`;
  const badgeW=ctx.measureText(countLabel).width+14*cam.z;
  const badgeX=s.x+sw-pad-badgeW;
  ctx.fillStyle='rgba(255,140,0,0.2)';ctx.strokeStyle='rgba(255,140,0,0.35)';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(badgeX,s.y+9*cam.z,badgeW,titleFs+4*cam.z,4*cam.z);ctx.fill();ctx.stroke();
  ctx.fillStyle='#ffcc88';ctx.textAlign='center';
  ctx.fillText(countLabel,badgeX+badgeW/2,s.y+11*cam.z);
  ctx.textAlign='left';
  ctx.fillStyle='rgba(255,170,0,0.45)';ctx.font=`${hintFs}px ${canvasFonts().mono}`;
  ctx.fillText(p.scrollMax>0?'hover · scroll wheel':'hover to highlight paths',s.x+pad,s.y+28*cam.z);
  ctx.save();
  ctx.beginPath();ctx.rect(s.x,s.y+hdrH,sw,bodyH);ctx.clip();
  const scrollY=iocPaneScroll*cam.z;
  S.iocs.forEach((ioc,idx)=>{
    const rowY=s.y+hdrH+idx*p.rowH*cam.z-scrollY;
    const rowH=p.rowH*cam.z;
    if(rowY+rowH<s.y+hdrH||rowY>s.y+hdrH+bodyH)return;
    const col=IOC_COL[ioc.type]||'#ff8c00';
    const isHov=hoverIocId===ioc.id;
    const isSel=S.selIoc===ioc.id;
    if(idx>0){
      ctx.strokeStyle='rgba(255,140,0,0.07)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(s.x+pad,rowY);ctx.lineTo(s.x+sw-pad-(p.scrollMax>0?10*cam.z:0),rowY);ctx.stroke();
    }
    if(isHov||isSel){
      ctx.fillStyle=isHov?'rgba(255,140,0,0.16)':'rgba(255,140,0,0.08)';
      ctx.fillRect(s.x+6*cam.z,rowY+2*cam.z,sw-12*cam.z,rowH-4*cam.z);
      if(isHov){ctx.strokeStyle='rgba(255,200,80,0.55)';ctx.lineWidth=1;ctx.strokeRect(s.x+6*cam.z,rowY+2*cam.z,sw-12*cam.z,rowH-4*cam.z);}
    }
    ctx.fillStyle=col;ctx.fillRect(s.x+10*cam.z,rowY+10*cam.z,3*cam.z,rowH-20*cam.z);
    const m=TYPE_META[ioc.type]||{label:ioc.type.toUpperCase()};
    const typeFs=Math.max(7,8*cam.z);
    const valFs=Math.max(8,10*cam.z);
    const textLeft=s.x+18*cam.z;
    const textW=sw-30*cam.z-(p.scrollMax>0?12*cam.z:0);
    ctx.fillStyle=col;ctx.font=`600 ${typeFs}px ${canvasFonts().heading}`;
    ctx.fillText(m.label,textLeft,rowY+9*cam.z);
    ctx.fillStyle='#eef8ff';ctx.font=`${valFs}px ${canvasFonts().mono}`;
    const val=ioc.value.length>30?ioc.value.slice(0,28)+'…':ioc.value;
    ctx.fillText(val,textLeft,rowY+22*cam.z,textW);
  });
  ctx.restore();
  if(p.scrollMax>0){
    const trackX=s.x+sw-8*cam.z;
    const trackY=s.y+hdrH+4*cam.z;
    const trackH=bodyH-8*cam.z;
    const contentH=p.count*p.rowH*cam.z;
    const thumbH=Math.max(18*cam.z,trackH*(bodyH/contentH));
    const thumbY=trackY+(iocPaneScroll/p.scrollMax)*(trackH-thumbH);
    ctx.fillStyle='rgba(255,140,0,0.1)';ctx.beginPath();ctx.roundRect(trackX,trackY,4*cam.z,trackH,2*cam.z);ctx.fill();
    ctx.fillStyle='rgba(255,140,0,0.5)';ctx.beginPath();ctx.roundRect(trackX,thumbY,4*cam.z,thumbH,2*cam.z);ctx.fill();
  }
  ctx.restore();
}

function hitIocPaneHeader(sx,sy){
  if(!S.iocs.length)return false;
  const p=getIocPaneLayout();
  const s=w2s(p.x,p.y);
  const sw=p.w*cam.z,hh=p.hdr*cam.z;
  return sx>=s.x&&sx<=s.x+sw&&sy>=s.y&&sy<=s.y+hh;
}

function hitIocPaneBody(sx,sy){
  if(!S.iocs.length)return false;
  const p=getIocPaneLayout();
  clampIocPaneScroll(p);
  const s=w2s(p.x,p.y);
  const sw=p.w*cam.z,bodyTop=s.y+p.hdr*cam.z,bodyH=p.bodyH*cam.z;
  return sx>=s.x&&sx<=s.x+sw&&sy>=bodyTop&&sy<=bodyTop+bodyH;
}

function hitIocPaneRow(sx,sy){
  if(!hitIocPaneBody(sx,sy))return null;
  const p=getIocPaneLayout();
  const s=w2s(p.x,p.y);
  const bodyTop=s.y+p.hdr*cam.z;
  const relY=(sy-bodyTop)/cam.z+iocPaneScroll;
  const idx=Math.floor(relY/p.rowH);
  if(idx<0||idx>=S.iocs.length)return null;
  return S.iocs[idx];
}

function hasCanvasLink(aType,aId,bType,bId){
  ensureCanvasLinks();
  return S.canvasLinks.some(l=>
    (l.aType===aType&&l.aId===aId&&l.bType===bType&&l.bId===bId)||
    (l.aType===bType&&l.aId===bId&&l.bType===aType&&l.bId===aId)
  );
}

function addCanvasLink(aType,aId,bType,bId){
  if(aType===bType&&aId===bId)return;
  ensureCanvasLinks();
  if(hasCanvasLink(aType,aId,bType,bId)){
    S.canvasLinks=S.canvasLinks.filter(l=>!
      ((l.aType===aType&&l.aId===aId&&l.bType===bType&&l.bId===bId)||
       (l.aType===bType&&l.aId===bId&&l.bType===aType&&l.bId===aId)));
    toast('Link removed');
  }else{
    S.canvasLinks.push({id:genId(),aType,aId,bType,bId});
    toast('Link created','ok');
  }
  save();renderCanvas();
}

function pickCanvasNode(sx,sy){
  const dev=hitNode(sx,sy);if(dev)return{type:'dev',obj:dev};
  const note=hitNote(sx,sy);if(note)return{type:'note',obj:note};
  const ioc=hitIocPaneRow(sx,sy);if(ioc)return{type:'ioc',obj:ioc};
  return null;
}

function setCanvasSelection(type,obj){
  S.selDev=null;S.selIoc=null;selNote=null;
  if(type==='dev'){S.selDev=obj.id;}
  else if(type==='ioc'){S.selIoc=obj.id;}
  else if(type==='note'){selNote=obj.id;}
  renderCvSidebar();renderCanvas();
}

function isTypingTarget(el){
  if(!el)return false;
  const tag=el.tagName;
  return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||el.isContentEditable;
}

function deleteCanvasSelection(){
  if(!S||curView!=='canvas')return false;

  if(S.selDev){
    const dev=S.devices.find(d=>d.id===S.selDev);
    if(!dev)return false;
    const id=S.selDev,name=dev.name;
    S.devices=S.devices.filter(d=>d.id!==id);
    S.edges=S.edges.filter(e=>e.a!==id&&e.b!==id);
    ensureCanvasLinks();
    S.canvasLinks=S.canvasLinks.filter(l=>!(l.aType==='dev'&&l.aId===id)&&!(l.bType==='dev'&&l.bId===id));
    if(S.containment&&S.containment.devices)delete S.containment.devices[id];
    S.selDev=null;
    renderDevView();renderTL();renderCvSidebar();renderCanvas();save();
    toast('Deleted '+name,'ok');
    return true;
  }

  if(selNote){
    const id=selNote;
    S.notes=(S.notes||[]).filter(n=>n.id!==id);
    ensureCanvasLinks();
    S.canvasLinks=S.canvasLinks.filter(l=>!(l.aType==='note'&&l.aId===id)&&!(l.bType==='note'&&l.bId===id));
    selNote=null;
    renderCvSidebar();renderCanvas();save();
    toast('Note deleted','ok');
    return true;
  }

  if(S.selIoc){
    const rid=S.selIoc;
    const ioc=S.iocs.find(i=>i.id===rid);
    S.devices.forEach(d=>d.events.forEach(ev=>{
      if(ev.iocs)ev.iocs=ev.iocs.filter(iid=>iid!==rid);
    }));
    S.iocs=S.iocs.filter(i=>i.id!==rid);
    ensureCanvasLinks();
    S.canvasLinks=S.canvasLinks.filter(l=>!(l.aType==='ioc'&&l.aId===rid)&&!(l.bType==='ioc'&&l.bId===rid));
    S.selIoc=null;
    renderIOCView();renderIOCDetail();renderTL();renderCvSidebar();renderCanvas();save();
    toast('IOC deleted'+(ioc?' · '+ioc.value.slice(0,28):''),'ok');
    return true;
  }

  return false;
}

document.addEventListener('keydown',function(e){
  if(e.key!=='Delete'&&e.key!=='Backspace')return;
  if(!GHOST.currentCaseId||curView!=='canvas')return;
  if(isTypingTarget(document.activeElement))return;
  if(!S||(!S.selDev&&!S.selIoc&&!selNote))return;
  e.preventDefault();
  deleteCanvasSelection();
});

function renderCvSidebar(){
  const body=document.getElementById('cv-sidebar-body');
  if(!body||!S)return;
  let type=null,obj=null;
  if(S.selDev){type='dev';obj=S.devices.find(d=>d.id===S.selDev);}
  else if(S.selIoc){type='ioc';obj=S.iocs.find(i=>i.id===S.selIoc);}
  else if(selNote){type='note';obj=(S.notes||[]).find(n=>n.id===selNote);}
  if(!obj){body.innerHTML='<div class="cv-sidebar-empty">Select a device, note, or IOC on the canvas</div>';return;}

  let h='';
  if(type==='dev'){
    const sc=obj.scope||'unknown';
    h+=`<div class="cv-bl-title">${obj.name}</div><div class="cv-bl-sub">${obj.type} · ${obj.events.length} events</div>`;
    h+=`<div class="cv-bl-sec">Scope</div><select class="f-sel cv-scope-sel" id="cv-dev-scope" style="width:100%;margin-bottom:8px">
      <option value="unknown"${sc==='unknown'?' selected':''}>Unknown</option>
      <option value="confirmed"${sc==='confirmed'?' selected':''}>Confirmed</option>
      <option value="suspected"${sc==='suspected'?' selected':''}>Suspected</option>
      <option value="out"${sc==='out'?' selected':''}>Out of scope</option>
    </select>`;
    const linkedDevs=S.edges.filter(e=>e.a===obj.id||e.b===obj.id).map(e=>{const oid=e.a===obj.id?e.b:e.a;return S.devices.find(d=>d.id===oid);}).filter(Boolean);
    if(linkedDevs.length){h+=`<div class="cv-bl-sec">Connected devices</div>`;linkedDevs.forEach(d=>h+=`<span class="cv-bl-chip" data-jump="dev" data-id="${d.id}">${d.name}</span>`);}
    const linkedNotes=(S.notes||[]).filter(n=>hasCanvasLink('note',n.id,'dev',obj.id));
    if(linkedNotes.length){h+=`<div class="cv-bl-sec">Linked notes</div>`;linkedNotes.forEach(n=>h+=`<span class="cv-bl-chip note-chip" data-jump="note" data-id="${n.id}">${(n.text||'Note').slice(0,40)}</span>`);}
    const linkedIocs=S.iocs.filter(i=>hasCanvasLink('ioc',i.id,'dev',obj.id)||obj.events.some(ev=>(ev.iocs||[]).includes(i.id)));
    if(linkedIocs.length){h+=`<div class="cv-bl-sec">Linked IOCs</div>`;linkedIocs.forEach(i=>h+=`<span class="cv-bl-chip ioc-chip" data-jump="ioc" data-id="${i.id}">${i.value.slice(0,36)}</span>`);}
  }else if(type==='ioc'){
    const m=TYPE_META[obj.type]||{label:obj.type};
    h+=`<div class="cv-bl-title">${obj.value}</div><div class="cv-bl-sub">${m.label}${obj.notes?' · '+obj.notes:''}</div>`;
    const devs=getIocLinkedDevs(obj);
    if(devs.length){h+=`<div class="cv-bl-sec">Linked devices</div>`;devs.forEach(d=>h+=`<span class="cv-bl-chip" data-jump="dev" data-id="${d.id}">${d.name}</span>`);}
    const notes=(S.notes||[]).filter(n=>hasCanvasLink('note',n.id,'ioc',obj.id));
    if(notes.length){h+=`<div class="cv-bl-sec">Linked notes</div>`;notes.forEach(n=>h+=`<span class="cv-bl-chip note-chip" data-jump="note" data-id="${n.id}">${(n.text||'').slice(0,40)}</span>`);}
  }else if(type==='note'){
    h+=`<div class="cv-bl-title">Note</div><div class="cv-bl-sub">${(obj.text||'').slice(0,80)}</div>`;
    const devs=S.devices.filter(d=>hasCanvasLink('note',obj.id,'dev',d.id));
    if(devs.length){h+=`<div class="cv-bl-sec">Linked devices</div>`;devs.forEach(d=>h+=`<span class="cv-bl-chip" data-jump="dev" data-id="${d.id}">${d.name}</span>`);}
    const iocs=S.iocs.filter(i=>hasCanvasLink('note',obj.id,'ioc',i.id));
    if(iocs.length){h+=`<div class="cv-bl-sec">Linked IOCs</div>`;iocs.forEach(i=>h+=`<span class="cv-bl-chip ioc-chip" data-jump="ioc" data-id="${i.id}">${i.value.slice(0,36)}</span>`);}
  }
  if(!h.includes('cv-bl-sec'))h+='<div class="cv-bl-sub" style="margin-top:8px">Use Connect mode to link nodes</div>';
  body.innerHTML=h;
  const scopeSel=body.querySelector('#cv-dev-scope');
  if(scopeSel&&type==='dev'){
    scopeSel.onchange=()=>{
      obj.scope=scopeSel.value;
      save();renderCanvas();renderCvSidebar();
      if(GHOST.renderOpsView)GHOST.renderOpsView();
      toast('Scope → '+scopeSel.value,'ok');
    };
  }
  body.querySelectorAll('[data-jump]').forEach(el=>{
    el.onclick=()=>{
      const jt=el.dataset.jump,jid=el.dataset.id;
      if(jt==='dev'){const d=S.devices.find(x=>x.id===jid);if(d)setCanvasSelection('dev',d);}
      else if(jt==='ioc'){const i=S.iocs.find(x=>x.id===jid);if(i)setCanvasSelection('ioc',i);}
      else if(jt==='note'){const n=(S.notes||[]).find(x=>x.id===jid);if(n)setCanvasSelection('note',n);}
    };
  });
}

function resizeCV(){
  const r=document.getElementById('view-canvas').getBoundingClientRect();
  if(r.width===0)return;
  cvEl.width=r.width;cvEl.height=r.height;renderCanvas();
}
function w2s(wx,wy){return{x:(wx+cam.x)*cam.z+cvEl.width/2,y:(wy+cam.y)*cam.z+cvEl.height/2};}
function s2w(sx,sy){return{x:(sx-cvEl.width/2)/cam.z-cam.x,y:(sy-cvEl.height/2)/cam.z-cam.y};}

function renderCanvas(){
  if(!S||!cvEl.width||!cvEl.height)return;
  ctx.clearRect(0,0,cvEl.width,cvEl.height);
  ctx.fillStyle='#05080e';ctx.fillRect(0,0,cvEl.width,cvEl.height);
  // grid
  const gs=40*cam.z,ox=(cam.x*cam.z+cvEl.width/2)%gs,oy=(cam.y*cam.z+cvEl.height/2)%gs;
  ctx.strokeStyle='rgba(0,180,255,0.04)';ctx.lineWidth=1;
  for(let x=ox-gs;x<cvEl.width+gs;x+=gs){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,cvEl.height);ctx.stroke();}
  for(let y=oy-gs;y<cvEl.height+gs;y+=gs){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(cvEl.width,y);ctx.stroke();}
  const activeIocId=getActiveIocId();
  const iocCtx=activeIocId?getIocInvestigationContext(activeIocId):null;
  const dimLines=!!iocCtx;
  const edgeLw=Math.max(2.8,3.4*cam.z);
  S.edges.forEach(e=>{
    const da=S.devices.find(d=>d.id===e.a),db=S.devices.find(d=>d.id===e.b);
    if(!da||!db)return;
    const a=w2s(da.x+NW/2,da.y+NH/2),b=w2s(db.x+NW/2,db.y+NH/2);
    const hi=iocCtx&&iocCtx.edgeIds.has(e.id);
    const col=hi?'rgba(255,200,80,0.95)':dimLines?'rgba(0,180,255,0.1)':'rgba(0,180,255,0.5)';
    const lw=hi?Math.max(4.2,5.2*cam.z):edgeLw;
    sketchLine(a.x,a.y,b.x,b.y,e.id,col,lw);
  });
  ensureCanvasLinks();
  S.canvasLinks.forEach(l=>{
    if(l.aType==='ioc'||l.bType==='ioc')return;
    const getObj=(t,id)=>{
      if(t==='dev')return S.devices.find(d=>d.id===id);
      if(t==='note')return(S.notes||[]).find(n=>n.id===id);
      return null;
    };
    const oa=getObj(l.aType,l.aId),ob=getObj(l.bType,l.bId);
    if(!oa||!ob)return;
    const ca=nodeCenter(l.aType,oa),cb=nodeCenter(l.bType,ob);
    const a=w2s(ca.x,ca.y),b=w2s(cb.x,cb.y);
    const isNote=l.aType==='note'||l.bType==='note';
    const hi=iocCtx&&iocCtx.linkIds.has(l.id);
    const col=hi?'rgba(255,200,80,0.9)':dimLines?(isNote?'rgba(168,85,247,0.1)':'rgba(0,180,255,0.08)'):(isNote?'rgba(168,85,247,0.5)':'rgba(0,180,255,0.45)');
    const lw=hi?Math.max(3.8,4.6*cam.z):Math.max(2.2,2.8*cam.z);
    sketchLine(a.x,a.y,b.x,b.y,l.id,col,lw);
  });
  (S.notes||[]).forEach(note=>{
    const s=w2s(note.x,note.y);
    const sw=NW_NOTE*cam.z,sh=NH_NOTE*cam.z;
    if(s.x+sw<0||s.x>cvEl.width||s.y+sh<0||s.y>cvEl.height)return;
    const isSel=selNote===note.id;
    const isCSrc=connectSrc&&connectSrc.type==='note'&&connectSrc.obj.id===note.id;
    if(isCSrc){ctx.strokeStyle='#00ff88';ctx.lineWidth=2.5;ctx.setLineDash([4,4]);ctx.beginPath();ctx.roundRect(s.x-4,s.y-4,sw+8,sh+8,8*cam.z);ctx.stroke();ctx.setLineDash([]);}
    ctx.fillStyle='rgba(18,23,40,0.97)';ctx.strokeStyle=isSel?'#c084fc':'rgba(168,85,247,0.45)';ctx.lineWidth=isSel?2.5:1.8;
    ctx.beginPath();ctx.roundRect(s.x,s.y,sw,sh,6*cam.z);ctx.fill();ctx.stroke();
    ctx.fillStyle='rgba(168,85,247,0.9)';ctx.beginPath();ctx.roundRect(s.x,s.y,sw,10*cam.z,{upperLeft:6*cam.z,upperRight:6*cam.z,lowerLeft:0,lowerRight:0});ctx.fill();
    const fs=Math.max(8,10*cam.z);
    ctx.fillStyle='#e9d5ff';ctx.font=`${fs}px ${canvasFonts().mono}`;ctx.textBaseline='top';
    const lines=(note.text||'Note').split('\n').slice(0,4);
    lines.forEach((ln,i)=>ctx.fillText(ln.slice(0,24),s.x+8*cam.z,s.y+16*cam.z+i*fs*1.25,sw-14*cam.z));
  });
  drawIocPane();
  // device nodes
  S.devices.forEach(dev=>{
    const s=w2s(dev.x,dev.y);const sw=NW*cam.z,sh=NH*cam.z;
    const isSel=dev.id===S.selDev;const isCSrc=connectSrc&&connectSrc.type==='dev'&&connectSrc.obj.id===dev.id;
    const activeIoc=activeIocId?S.iocs.find(i=>i.id===activeIocId):null;
    const isIocHov=activeIoc&&(iocCtx?iocCtx.devIds.has(dev.id):getIocLinkedDevs(activeIoc).some(d=>d.id===dev.id));
    const col=NCOL[dev.type]||'#00b4ff';
    const scope=dev.scope||'unknown';
    const scopeCol=scope==='confirmed'?'#ff4040':scope==='suspected'?'#ffaa00':scope==='out'?'#4a5a6a':null;
    if(isSel||isCSrc||isIocHov){
      const gc=isCSrc?'#00ff88':isIocHov?'#ffaa44':col;
      const g=ctx.createRadialGradient(s.x+sw/2,s.y+sh/2,4,s.x+sw/2,s.y+sh/2,sw*.9);
      g.addColorStop(0,isIocHov?'rgba(255,170,0,0.2)':'rgba(0,180,255,0.16)');g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(s.x-12,s.y-12,sw+24,sh+24,16);ctx.fill();
      if(isCSrc||isIocHov){ctx.strokeStyle=gc;ctx.lineWidth=2;ctx.setLineDash(isCSrc?[3,3]:[]);ctx.beginPath();ctx.roundRect(s.x-6,s.y-6,sw+12,sh+12,10);ctx.stroke();ctx.setLineDash([]);}
    }
    ctx.fillStyle='rgba(9,12,21,0.97)';ctx.strokeStyle=isSel?col:isIocHov?'#ffaa44':(scopeCol||'rgba(0,180,255,0.28)');
    ctx.lineWidth=isSel?2.5:2;ctx.beginPath();ctx.roundRect(s.x,s.y,sw,sh,8*cam.z);ctx.fill();ctx.stroke();
    ctx.fillStyle=col+'22';ctx.beginPath();ctx.roundRect(s.x,s.y,sw,9*cam.z,{upperLeft:6*cam.z,upperRight:6*cam.z,lowerLeft:0,lowerRight:0});ctx.fill();
    ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(s.x,s.y,4*cam.z,sh,{upperLeft:6*cam.z,lowerLeft:6*cam.z,upperRight:0,lowerRight:0});ctx.fill();
    if(scopeCol){
      ctx.fillStyle=scopeCol;ctx.beginPath();ctx.arc(s.x+sw-10*cam.z,s.y+10*cam.z,4*cam.z,0,Math.PI*2);ctx.fill();
    }
    const fs=Math.max(9,11*cam.z);
    ctx.fillStyle=isSel?'#e8f8ff':col;ctx.font=`600 ${fs}px ${canvasFonts().heading}`;ctx.textBaseline='middle';
    ctx.fillText(dev.name,s.x+10*cam.z,s.y+sh*.37,sw-16*cam.z);
    ctx.fillStyle='rgba(74,122,155,0.8)';ctx.font=`${Math.max(7,9*cam.z)}px ${canvasFonts().mono}`;
    const iocLinks=S.iocs.filter(i=>dev.events.some(e=>e.iocs&&e.iocs.includes(i.id))).length;
    const scopeTag=scope!=='unknown'?' | '+scope.slice(0,4):'';
    ctx.fillText(`${dev.events.length} evt | ${dev.type}${iocLinks?' | '+iocLinks+' IOC':''}${scopeTag}`,s.x+10*cam.z,s.y+sh*.72,sw-14*cam.z);
  });
}

function hitNode(sx,sy){
  for(let i=S.devices.length-1;i>=0;i--){
    const d=S.devices[i],s=w2s(d.x,d.y);
    if(sx>=s.x&&sx<=s.x+NW*cam.z&&sy>=s.y&&sy<=s.y+NH*cam.z)return d;
  }return null;
}
function hitNote(sx,sy){
  for(let i=(S.notes||[]).length-1;i>=0;i--){
    const n=S.notes[i],s=w2s(n.x,n.y);
    if(sx>=s.x&&sx<=s.x+NW_NOTE*cam.z&&sy>=s.y&&sy<=s.y+NH_NOTE*cam.z)return n;
  }return null;
}
cvEl.onmousedown=e=>{
  if(hitIocPaneHeader(e.offsetX,e.offsetY)&&cvMode==='select'){
    ensureIocPane();
    dragIocPane={ox:e.offsetX,oy:e.offsetY,sx:S.iocPane.x,sy:S.iocPane.y};
    cvEl.classList.add('dragging');return;
  }
  const picked=pickCanvasNode(e.offsetX,e.offsetY);
  if(cvMode==='connect'){
    if(picked){
      if(!connectSrc){connectSrc=picked;renderCanvas();}
      else if(connectSrc.type==='dev'&&picked.type==='dev'&&connectSrc.obj.id!==picked.obj.id){
        const exists=S.edges.find(ed=>(ed.a===connectSrc.obj.id&&ed.b===picked.obj.id)||(ed.a===picked.obj.id&&ed.b===connectSrc.obj.id));
        if(!exists){S.edges.push({id:genId(),a:connectSrc.obj.id,b:picked.obj.id});save();toast('Edge created','ok');}
        else{S.edges=S.edges.filter(ed=>!(ed.a===connectSrc.obj.id&&ed.b===picked.obj.id)&&!(ed.a===picked.obj.id&&ed.b===connectSrc.obj.id));save();toast('Edge removed');}
        connectSrc=null;renderCanvas();
      }else if(connectSrc.obj.id!==picked.obj.id||connectSrc.type!==picked.type){
        addCanvasLink(connectSrc.type,connectSrc.obj.id,picked.type,picked.obj.id);
        connectSrc=null;
      }
    }else{connectSrc=null;renderCanvas();}
    return;
  }
  if(picked){
    if(picked.type==='ioc'){
      setCanvasSelection('ioc',picked.obj);return;
    }
    if(picked.type==='note'){
      dragNote={note:picked.obj,ox:e.offsetX,oy:e.offsetY,sx:picked.obj.x,sy:picked.obj.y};
      setCanvasSelection('note',picked.obj);cvEl.classList.add('dragging');return;
    }
    if(picked.type==='dev'){
      dragNode={dev:picked.obj,ox:e.offsetX,oy:e.offsetY,sx:picked.obj.x,sy:picked.obj.y};
      setCanvasSelection('dev',picked.obj);cvEl.classList.add('dragging');return;
    }
  }
  panState={mx:e.offsetX,my:e.offsetY,cx:cam.x,cy:cam.y};
  S.selDev=null;S.selIoc=null;selNote=null;renderCvSidebar();
  cvEl.classList.add('panning');renderCanvas();
};
cvEl.onmousemove=e=>{
  if(dragNode){dragNode.dev.x=dragNode.sx+(e.offsetX-dragNode.ox)/cam.z;dragNode.dev.y=dragNode.sy+(e.offsetY-dragNode.oy)/cam.z;renderCanvas();}
  else if(dragNote){dragNote.note.x=dragNote.sx+(e.offsetX-dragNote.ox)/cam.z;dragNote.note.y=dragNote.sy+(e.offsetY-dragNote.oy)/cam.z;renderCanvas();}
  else if(dragIocPane){ensureIocPane();S.iocPane.x=dragIocPane.sx+(e.offsetX-dragIocPane.ox)/cam.z;S.iocPane.y=dragIocPane.sy+(e.offsetY-dragIocPane.oy)/cam.z;renderCanvas();}
  else if(panState){cam.x=panState.cx+(e.offsetX-panState.mx)/cam.z;cam.y=panState.cy+(e.offsetY-panState.my)/cam.z;renderCanvas();}
  else{
    const row=hitIocPaneRow(e.offsetX,e.offsetY);
    const next=row?row.id:null;
    if(next!==hoverIocId){hoverIocId=next;renderCanvas();}
  }
};
cvEl.onmouseup=()=>{if(dragNode||dragNote||dragIocPane)save();dragNode=null;dragNote=null;dragIocPane=null;panState=null;cvEl.classList.remove('dragging','panning');};
cvEl.onmouseleave=()=>{
  if(dragNode||dragNote||dragIocPane)save();
  dragNode=null;dragNote=null;dragIocPane=null;panState=null;
  if(hoverIocId){hoverIocId=null;renderCanvas();}
  cvEl.classList.remove('dragging','panning');
};
cvEl.ondblclick=e=>{
  const note=hitNote(e.offsetX,e.offsetY);
  if(!note)return;
  const text=prompt('Edit note',note.text||'');
  if(text!==null){note.text=text.trim()||note.text;save();renderCanvas();}
};
cvEl.onwheel=e=>{
  if(hitIocPaneBody(e.offsetX,e.offsetY)){
    const p=getIocPaneLayout();
    if(p.scrollMax>0){
      e.preventDefault();
      iocPaneScroll+=e.deltaY*0.35;
      clampIocPaneScroll(p);
      renderCanvas();
      return;
    }
  }
  e.preventDefault();
  const f=e.deltaY<0?1.11:.9;
  const wx=(e.offsetX-cvEl.width/2)/cam.z-cam.x,wy=(e.offsetY-cvEl.height/2)/cam.z-cam.y;
  cam.z=Math.min(4,Math.max(.18,cam.z*f));
  cam.x=-(wx-(e.offsetX-cvEl.width/2)/cam.z);cam.y=-(wy-(e.offsetY-cvEl.height/2)/cam.z);
  renderCanvas();
};

document.getElementById('cv-add-dev').onclick=()=>showDevModal(()=>{renderCanvas();save();});
document.getElementById('cv-add-note').onclick=()=>{
  if(!S.notes)S.notes=[];
  const spread=Math.max(120,S.notes.length*40);
  const note={id:genId(),x:(Math.random()-.5)*spread,y:(Math.random()-.5)*spread,text:'Investigation note…'};
  S.notes.push(note);setCanvasSelection('note',note);save();toast('Note added  -  double-click to edit','ok');
};
document.getElementById('cv-add-ioc').onclick=()=>showIOCModal();
document.getElementById('btn-screenshot').onclick=()=>GHOST.openScreenshotModal({onCommit:GHOST.commitScreenshot});
document.getElementById('cv-reset').onclick=()=>{cam={x:0,y:0,z:1};renderCanvas();};
document.getElementById('cv-mode-btn').onclick=()=>{
  cvMode=cvMode==='select'?'connect':'select';connectSrc=null;
  document.getElementById('cv-mode-btn').textContent='Mode: '+(cvMode==='select'?'Select':'Connect');
  document.getElementById('cv-mode-label').textContent=cvMode.toUpperCase();
  document.getElementById('cv-mode-label').style.color=cvMode==='connect'?'var(--green)':'var(--blue)';
  toast(cvMode==='connect'?'Connect: click two nodes to link (toggle to remove)':'Select mode');
  renderCanvas();
};
new ResizeObserver(resizeCV).observe(document.getElementById('view-canvas'));

// ---
// TIMELINE
// ---
function renderTL(){
  if(!S)return;
  const q=document.getElementById('tl-q').value.toLowerCase();
  const sev=document.getElementById('tl-sev').value;
  const dvF=document.getElementById('tl-dv').value;
  const mitreF=document.getElementById('tl-mitre').value;
  // repopulate device filter
  const ds=document.getElementById('tl-dv');const dv=ds.value;
  ds.innerHTML='<option value="">All devices</option>';
  S.devices.forEach(d=>{const o=document.createElement('option');o.value=d.id;o.textContent=d.name;ds.appendChild(o);});ds.value=dv;
  // repopulate mitre filter
  const ms=document.getElementById('tl-mitre');const mv=ms.value;
  const allTech=new Set();S.devices.forEach(d=>d.events.forEach(ev=>(ev.mitre||[]).forEach(t=>allTech.add(t))));
  ms.innerHTML='<option value="">All techniques</option>';
  [...allTech].sort().forEach(t=>{const tech=MITRE_TECHS.find(x=>x.id===t);const o=document.createElement('option');o.value=t;o.textContent=`${t}${tech?' - '+tech.name:''}`;ms.appendChild(o);});ms.value=mv;
  let all=[];S.devices.forEach(d=>d.events.forEach(ev=>all.push({...ev,dId:d.id,dName:d.name})));
  all.sort((a,b)=>a.ts.localeCompare(b.ts));
  all=all.filter(ev=>{
    if(sev&&ev.severity!==sev)return false;
    if(dvF&&ev.dId!==dvF)return false;
    if(mitreF&&!(ev.mitre||[]).includes(mitreF))return false;
    if(q&&!ev.action.toLowerCase().includes(q)&&!ev.ts.includes(q)&&!ev.dName.toLowerCase().includes(q))return false;
    return true;
  });
  document.getElementById('tl-cnt').textContent=all.length+' event'+(all.length!==1?'s':'');
  const rail=document.getElementById('tl-rail');rail.innerHTML='';
  if(!all.length){rail.innerHTML='<div style="font-size:11px;color:var(--text-dim);padding:8px 0">No events match.</div>';return;}
  all.forEach(ev=>rail.appendChild(buildEvCard(ev,false)));
}
['tl-q','tl-sev','tl-dv','tl-mitre'].forEach(id=>document.getElementById(id).oninput=renderTL);

function buildEvCard(ev,editable,dev){
  const el=document.createElement('div');
  el.className='ev-card '+sevClass(ev.severity);
  el.dataset.evId=ev.id;
  const mitreHtml=(ev.mitre||[]).map(t=>{const tech=MITRE_TECHS.find(x=>x.id===t);return`<span class="tag t-mitre" title="${tech?tech.name:t}">${t}</span>`;}).join('');
  const iocHtml=(ev.iocs||[]).map(iId=>{const ioc=S.iocs.find(i=>i.id===iId);return ioc?`<span class="tag t-ioc">${ioc.value.slice(0,18)}</span>`:''}).join('');
  el.innerHTML=`<div class="ev-row">
    <span class="ev-ts" title="Click to edit" data-ts="${ev.id}">${ev.ts}</span>
    ${ev.dName?`<span class="ev-dev">[${ev.dName}]</span>`:''}
    <span class="ev-act" data-act="${ev.id}">${ev.action}</span>
    <div class="ev-btns">
      <button class="ev-btn" data-edit="${ev.id}" title="Edit">\u270E</button>
      <button class="ev-btn" data-tag-ev="${ev.id}" title="MITRE / IOC tags">+</button>
      ${dev?`<button class="ev-btn del" data-del="${ev.id}" title="Remove">x</button>`:''}
    </div>
  </div>
  <div class="tags">
    ${ev.source?`<span class="tag t-src">${ev.source}</span>`:''}
    <span class="tag ${tagClass(ev.severity)}">${ev.severity||'info'}</span>
    ${mitreHtml}${iocHtml}
  </div>`;
  // edit button
  el.querySelector(`[data-edit="${ev.id}"]`).onclick=()=>startInlineEdit(el,ev,dev);
  // tag button
  const tagBtn=el.querySelector(`[data-tag-ev="${ev.id}"]`);
  if(tagBtn)tagBtn.onclick=()=>showTagModal(ev,dev,()=>{renderDevView();renderTL();renderCanvas();save();});
  // delete
  const delBtn=el.querySelector(`[data-del="${ev.id}"]`);
  if(delBtn&&dev)delBtn.onclick=()=>{dev.events=dev.events.filter(x=>x.id!==ev.id);renderDevView();renderCanvas();renderTL();save();};
  return el;
}

function startInlineEdit(el,ev,dev){
  const actSpan=el.querySelector(`[data-act="${ev.id}"]`);
  const tsSpan=el.querySelector(`[data-ts="${ev.id}"]`);
  const editBtn=el.querySelector(`[data-edit="${ev.id}"]`);
  el.classList.add('editing');
  // ts
  const tsIn=document.createElement('input');tsIn.className='f-in ev-act-edit';tsIn.style.width='145px';tsIn.style.flexShrink='0';tsIn.value=ev.ts;
  tsSpan.replaceWith(tsIn);
  // action
  const actIn=document.createElement('input');actIn.className='ev-act-edit';actIn.value=ev.action;
  actSpan.replaceWith(actIn);
  // sev select
  const sevSel=document.createElement('select');sevSel.className='f-sel';sevSel.style.width='90px';sevSel.style.flexShrink='0';
  ['high','medium','low','info'].forEach(s=>{const o=document.createElement('option');o.value=s;o.textContent=s;if(s===ev.severity)o.selected=true;sevSel.appendChild(o);});
  editBtn.before(sevSel);
  editBtn.textContent='\u2713';
  editBtn.title='Save';
  const save2=()=>{
    ev.ts=tsIn.value.trim()||ev.ts;ev.action=actIn.value.trim()||ev.action;ev.severity=sevSel.value;
    el.classList.remove('editing');renderDevView();renderTL();renderCanvas();save();
  };
  editBtn.onclick=save2;actIn.onkeydown=e=>{if(e.key==='Enter')save2();if(e.key==='Escape'){el.classList.remove('editing');renderDevView();}};
  actIn.focus();
}

// ---
// DEVICES
// ---
function renderDevView(){
  const list=document.getElementById('dv-list');list.innerHTML='';
  const ICONS={server:'+',workstation:'[]',external:'()',network:'+'};
  S.devices.forEach(dev=>{
    const el=document.createElement('div');el.className='dev-item'+(dev.id===S.selDev?' sel':'');
    el.innerHTML=`<span class="dev-icon">${ICONS[dev.type]||'[]'}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${dev.name}</span><span class="dev-cnt">${dev.events.length}</span>`;
    el.onclick=()=>{S.selDev=dev.id;renderDevView();};list.appendChild(el);
  });
  const tl=document.getElementById('dv-tl');
  if(!S.selDev){tl.innerHTML='<div class="no-sel"><div class="no-sel-icon">[]</div><span>SELECT A DEVICE</span></div>';return;}
  const dev=S.devices.find(d=>d.id===S.selDev);if(!dev)return;
  tl.innerHTML=`<div style="margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--blue-border)">
    <div style="font-family:var(--raj);font-size:15px;font-weight:600;color:var(--blue)">${dev.name}</div>
    <div style="font-size:10px;color:var(--text-muted);margin-top:2px">${dev.type} | ${dev.events.length} event${dev.events.length!==1?'s':''}</div>
  </div><div class="rail" id="dv-rail"></div>`;
  const rail=document.getElementById('dv-rail');
  if(!dev.events.length){rail.innerHTML='<div style="font-size:11px;color:var(--text-dim)">No events yet.</div>';return;}
  [...dev.events].sort((a,b)=>a.ts.localeCompare(b.ts)).forEach(ev=>rail.appendChild(buildEvCard({...ev},true,dev)));
}
document.getElementById('dv-add').onclick=()=>showDevModal(()=>{renderDevView();renderCanvas();save();});
document.getElementById('dv-del').onclick=()=>{
  if(!S.selDev){toast('Select a device first');return;}
  const dev=S.devices.find(d=>d.id===S.selDev);
  if(!confirm(`Delete ${dev.name} and all its events?`))return;
  S.devices=S.devices.filter(d=>d.id!==S.selDev);S.edges=S.edges.filter(e=>e.a!==S.selDev&&e.b!==S.selDev);S.selDev=null;renderDevView();renderCanvas();save();
};
document.getElementById('dv-clip').onclick=async()=>{
  if(!S.selDev){toast('Select a device first');return;}
  try{const t=await navigator.clipboard.readText();if(!t.trim()){toast('Clipboard empty');return;}addEvents(S.selDev,parseText(t));}
  catch(e){toast('Clipboard access denied','err');}
};
document.getElementById('dv-ocr').onclick=()=>GHOST.openScreenshotModal({onCommit:GHOST.commitScreenshot});
document.getElementById('dv-man-tog').onclick=()=>{
  if(!S.selDev){toast('Select a device first');return;}
  const b=document.getElementById('dv-man');b.style.display=b.style.display==='none'?'flex':'none';
  if(b.style.display==='flex')document.getElementById('dv-man-in').focus();
};
document.getElementById('dv-man-add').onclick=submitMan;
document.getElementById('dv-man-in').onkeydown=e=>{if(e.key==='Enter')submitMan();};
function submitMan(){const el=document.getElementById('dv-man-in');const v=el.value.trim();if(!v)return;addEvents(S.selDev,parseText(v));el.value='';}
function addEvents(devId,evs){
  const dev=S.devices.find(d=>d.id===devId);if(!dev)return;
  dev.events.push(...evs);renderDevView();renderCanvas();renderTL();save();
  toast(`+${evs.length} event${evs.length!==1?'s':''} added`,'ok');
}

// ---
// IOC VIEW
// ---
function renderIOCView(){
  const list=document.getElementById('ioc-list');list.innerHTML='';
  S.iocs.forEach(ioc=>{
    const m=TYPE_META[ioc.type]||{label:ioc.type.toUpperCase(),cls:'type-file'};
    const el=document.createElement('div');el.className='ioc-item'+(ioc.id===S.selIoc?' sel':'');
    const st=ioc.status||'unknown';
    el.innerHTML=`<div class="ioc-item-top"><span class="ioc-badge ${m.cls}">${m.label}</span><span class="ioc-val-short">${ioc.value}</span></div>`+
      `<div class="ioc-item-meta"><span class="ioc-status-pill status-ioc-${st}">${st}</span>${ioc.notes?`<span class="ioc-notes-short">${ioc.notes}</span>`:''}</div>`;
    el.onclick=()=>{S.selIoc=ioc.id;renderIOCView();renderIOCDetail();};list.appendChild(el);
  });
  const qb=document.getElementById('ioc-query');
  const sel=S.iocs.find(i=>i.id===S.selIoc);
  qb.disabled=!(sel&&(sel.type==='ip'||sel.type==='domain'||sel.type==='url'));
}

function renderIOCDetail(){
  const detail=document.getElementById('ioc-detail');
  const ioc=S.iocs.find(i=>i.id===S.selIoc);
  if(!ioc){detail.innerHTML='<div class="no-sel"><div class="no-sel-icon">*</div><span>SELECT OR ADD AN IOC</span></div>';return;}
  if(!ioc.status)ioc.status='unknown';
  const m=TYPE_META[ioc.type]||{label:ioc.type,cls:'type-file'};
  // linked events
  const linkedEvs=[];S.devices.forEach(d=>d.events.forEach(ev=>{if((ev.iocs||[]).includes(ioc.id))linkedEvs.push({...ev,dName:d.name});}));
  let html=`<div class="intel-hdr"><span class="ioc-badge ${m.cls}" style="font-size:11px;padding:2px 8px">${m.label}</span> ${ioc.value}</div>`;
  if(GHOST.renderIocStatusControls)html+=GHOST.renderIocStatusControls(ioc);
  if(ioc.notes)html+=`<div class="intel-val">${ioc.notes}</div>`;
  if(linkedEvs.length){
    html+=`<div class="intel-sec">Linked Events</div><div class="linked-items">`;
    linkedEvs.forEach(ev=>html+=`<span class="lnk-chip">[${ev.dName}] ${ev.ts.slice(11)} ${ev.action.slice(0,30)}${ev.action.length>30?'...':''}</span>`);
    html+=`</div>`;
  }
  if(ioc.type==='ip'||ioc.type==='domain'){
    html+=`<div class="intel-sec">Threat Intel</div>`;
    if(!ioc.intel){html+=`<div style="font-size:11px;color:var(--text-muted)">Click <strong style="color:var(--blue)">Query Intel</strong> to look up via ip-api.com</div>`;}
    else if(ioc.intel.error){html+=`<div style="font-size:11px;color:var(--danger)">${ioc.intel.error}</div>`;}
    else{
      const d=ioc.intel;
      html+=`<div class="intel-grid">`;
      [[`Country`,d.country+(d.countryCode?` (${d.countryCode})`:'')],[`Region`,d.regionName||'-'],[`City`,d.city||'-'],[`ISP`,d.isp||'-'],[`ASN`,d.as||'-'],[`Timezone`,d.timezone||'-'],[`Reverse DNS`,d.reverse||d.hostname||'-'],[`Lat/Lon`,d.lat&&d.lon?`${d.lat}, ${d.lon}`:'-']].forEach(([l,v])=>{
        html+=`<div class="intel-card"><div class="ic-label">${l}</div><div class="ic-val">${v||'-'}</div></div>`;
      });
      html+=`</div>`;
      const flags=[];
      if(d.hosting)flags.push({l:'Hosting/VPS',c:'warn'});if(d.proxy)flags.push({l:'Proxy/VPN',c:'warn'});
      const sus=['digitalocean','linode','vultr','ovh','hetzner','choopa','frantech','m247','serverius','psychz','nexeon','buyvm'];
      if(d.isp&&sus.some(s=>d.isp.toLowerCase().includes(s)))flags.push({l:'Abuse-prone ISP',c:'bad'});
      if(flags.length){html+=`<div class="intel-sec">Flags</div><div class="tags">`;flags.forEach(f=>html+=`<span class="tag ${f.c==='bad'?'t-h':'t-m'}">${f.l}</span>`);html+=`</div>`;}
      html+=`<div style="font-size:9px;color:var(--text-dim);margin-top:8px">ip-api.com | ${d._ts||'-'}</div>`;
    }
    html+=`<div class="intel-sec">Quick Links</div><div class="quick-links">
      <a class="q-link" href="https://www.virustotal.com/gui/ip-address/${ioc.value}" target="_blank">VirusTotal ^</a>
      <a class="q-link" href="https://www.abuseipdb.com/check/${ioc.value}" target="_blank">AbuseIPDB ^</a>
      <a class="q-link" href="https://shodan.io/host/${ioc.value}" target="_blank">Shodan ^</a>
      <a class="q-link" href="https://otx.alienvault.com/indicator/ip/${ioc.value}" target="_blank">OTX ^</a>
    </div>`;
  } else if(ioc.type==='hash'){
    const len=ioc.value.length;const algo=len===32?'MD5':len===40?'SHA-1':len===64?'SHA-256':len===128?'SHA-512':'Unknown';
    html+=`<div class="intel-sec">Hash Details</div><div class="intel-grid"><div class="intel-card"><div class="ic-label">Algorithm</div><div class="ic-val">${algo}</div></div><div class="intel-card"><div class="ic-label">Length</div><div class="ic-val">${len} chars</div></div></div>`;
    html+=`<div class="intel-sec">Quick Links</div><div class="quick-links">
      <a class="q-link" href="https://www.virustotal.com/gui/file/${ioc.value}" target="_blank">VirusTotal ^</a>
      <a class="q-link" href="https://bazaar.abuse.ch/browse.php?search=sha256%3A${ioc.value}" target="_blank">MalwareBazaar ^</a>
      <a class="q-link" href="https://www.hybrid-analysis.com/search?query=${ioc.value}" target="_blank">Hybrid Analysis ^</a>
      <a class="q-link" href="https://malpedia.caad.fkie.fraunhofer.de/search?q=${ioc.value}" target="_blank">Malpedia ^</a>
    </div>`;
  } else if(ioc.type==='file'){
    const ext=ioc.value.split('.').pop().toLowerCase();
    const risky=['exe','dll','ps1','bat','cmd','vbs','js','hta','msi','jar','lnk','scr'];
    html+=`<div class="intel-sec">File Details</div><div class="intel-grid">
      <div class="intel-card"><div class="ic-label">Extension</div><div class="ic-val ${risky.includes(ext)?'bad':''}">.${ext}</div></div>
      <div class="intel-card"><div class="ic-label">Risk</div><div class="ic-val ${risky.includes(ext)?'bad':'good'}">${risky.includes(ext)?'Executable':'Low risk'}</div></div>
    </div>`;
  } else if(ioc.type==='url'){
    try{const u=new URL(ioc.value);
      html+=`<div class="intel-sec">URL Breakdown</div><div class="intel-grid">
        <div class="intel-card"><div class="ic-label">Host</div><div class="ic-val">${u.hostname}</div></div>
        <div class="intel-card"><div class="ic-label">Path</div><div class="ic-val">${u.pathname||'/'}</div></div>
        <div class="intel-card"><div class="ic-label">Protocol</div><div class="ic-val">${u.protocol}</div></div>
        <div class="intel-card"><div class="ic-label">Port</div><div class="ic-val">${u.port||'default'}</div></div>
      </div>`;
    }catch(e){}
    html+=`<div class="intel-sec">Quick Links</div><div class="quick-links">
      <a class="q-link" href="https://urlscan.io/search/#${encodeURIComponent(ioc.value)}" target="_blank">urlscan.io ^</a>
      <a class="q-link" href="https://www.virustotal.com/gui/url/${btoa(ioc.value).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'')}" target="_blank">VirusTotal ^</a>
    </div>`;
  }
  detail.innerHTML=html;
  document.getElementById('ioc-query').disabled=!(ioc.type==='ip'||ioc.type==='domain'||ioc.type==='url');
  if(GHOST.bindIocStatusControl)GHOST.bindIocStatusControl(ioc);
}
GHOST._refreshIocDetail=function(){renderIOCView();renderIOCDetail();renderCanvas();};

document.getElementById('ioc-query').onclick=async()=>{
  const ioc=S.iocs.find(i=>i.id===S.selIoc);if(!ioc)return;
  let target=ioc.value;
  if(ioc.type==='url'){try{target=new URL(ioc.value).hostname;}catch(e){}}
  document.getElementById('ioc-detail').innerHTML=`<div class="spinner-line"><span class="spin" style="font-size:20px;color:var(--blue)">..</span> Querying ip-api.com for <strong style="color:var(--blue)">${target}</strong>...</div>`;
  try{
    const r=await fetch(`https://ip-api.com/json/${encodeURIComponent(target)}?fields=status,message,country,countryCode,region,regionName,city,zip,lat,lon,timezone,isp,org,as,reverse,hosting,proxy,mobile`);
    const data=await r.json();
    if(data.status==='fail')ioc.intel={error:data.message||'Lookup failed'};
    else ioc.intel={...data,_ts:new Date().toISOString().slice(0,19).replace('T',' ')};
  }catch(e){ioc.intel={error:'Network error'};}
  save();renderIOCDetail();
};
document.getElementById('ioc-autolink').onclick=()=>{
  const ioc=S.iocs.find(i=>i.id===S.selIoc);
  if(!ioc){toast('Select an IOC first');return;}
  showIOCAutoLinkModal(ioc);
};
document.getElementById('ioc-del').onclick=()=>{
  if(!S.selIoc){toast('Select an IOC first');return;}
  const rid=S.selIoc;
  S.iocs=S.iocs.filter(i=>i.id!==rid);
  ensureCanvasLinks();
  S.canvasLinks=S.canvasLinks.filter(l=>!(l.aType==='ioc'&&l.aId===rid)&&!(l.bType==='ioc'&&l.bId===rid));
  S.selIoc=null;renderIOCView();renderIOCDetail();renderCvSidebar();renderCanvas();save();
};
document.getElementById('ioc-clip-scan').onclick=async()=>{
  try{const t=await navigator.clipboard.readText();const found=extractIOCs(t);if(!found.length){toast('No IOCs found in clipboard');return;}S.iocs.push(...found);
    let totalLinked=0;found.forEach(ioc=>{totalLinked+=autoLinkIOC(ioc,null).length;});
    renderIOCView();renderCanvas();save();
    toast(`+${found.length} IOC${found.length>1?'s':''} extracted | ${totalLinked} event${totalLinked!==1?'s':''} auto-linked`,'ok');}
  catch(e){toast('Clipboard access denied','err');}
};
document.getElementById('ioc-add').onclick=()=>showIOCModal();

// ---
// EXPORT
// ---
let expContent='',expExt='txt';
function buildMD(){
  const m=S.meta;
  let o=`# IR Ghost - Incident Report\n\n`;
  o+=`| Field | Value |\n|---|---|\n| Case | ${m.caseId} | \n| Analyst | ${m.analyst||'-'} |\n| Classification | ${m.classification} |\n| Status | ${m.status} |\n| Generated | ${new Date().toISOString().slice(0,19).replace('T',' ')} |\n\n`;
  if(m.description)o+=`## Summary\n\n${m.description}\n\n`;
  o+=`## Cross-Device Timeline\n\n| Timestamp | Device | Event | Severity | Source | MITRE |\n|---|---|---|---|---|---|\n`;
  let all=[];S.devices.forEach(d=>d.events.forEach(ev=>all.push({...ev,dName:d.name})));
  all.sort((a,b)=>a.ts.localeCompare(b.ts)).forEach(ev=>{o+=`| ${ev.ts} | ${ev.dName} | ${ev.action} | ${ev.severity||'-'} | ${ev.source||'-'} | ${(ev.mitre||[]).join(', ')||'-'} |\n`;});
  o+=`\n## Devices\n\n`;
  S.devices.forEach(d=>{
    o+=`### ${d.name} (${d.type})\n\n`;
    if(!d.events.length){o+='_No events_\n\n';return;}
    [...d.events].sort((a,b)=>a.ts.localeCompare(b.ts)).forEach(ev=>{
      o+=`- \`${ev.ts}\` **[${(ev.severity||'info').toUpperCase()}]** ${ev.action} _(${ev.source||'?'})_`;
      if((ev.mitre||[]).length)o+=` | MITRE: ${ev.mitre.join(', ')}`;
      o+='\n';
    });o+='\n';
  });
  o+=`## IOCs\n\n| Type | Value | Notes | Intel |\n|---|---|---|---|\n`;
  S.iocs.forEach(i=>{
    const intel=i.intel&&!i.intel.error?`${i.intel.city||'?'}, ${i.intel.country||'?'} | ${i.intel.isp||'?'}`:'-';
    o+=`| ${i.type.toUpperCase()} | \`${i.value}\` | ${i.notes||'-'} | ${intel} |\n`;
  });
  return o;
}
function buildCSV(){
  let o='timestamp,device,action,severity,source,mitre\n';
  let all=[];S.devices.forEach(d=>d.events.forEach(ev=>all.push({...ev,dName:d.name})));
  all.sort((a,b)=>a.ts.localeCompare(b.ts)).forEach(ev=>{o+=`"${ev.ts}","${ev.dName}","${ev.action.replace(/"/g,'""')}","${ev.severity||''}","${ev.source||''}","${(ev.mitre||[]).join(';')}"\n`;});
  return o;
}
function buildMITRE(){
  const techniqueMap={};
  S.devices.forEach(d=>d.events.forEach(ev=>(ev.mitre||[]).forEach(t=>{if(!techniqueMap[t])techniqueMap[t]=0;techniqueMap[t]++;})));
  const techs=Object.keys(techniqueMap).map(t=>({techniqueID:t,score:techniqueMap[t]*25,color:techniqueMap[t]>1?'#ff4040':'#ffaa00',enabled:true,comment:`Observed ${techniqueMap[t]}x in IR Ghost timeline`}));
  return JSON.stringify({name:`IR Ghost - ${S.meta.caseId}`,description:S.meta.description||'',domain:'enterprise-attack',version:'4.5',techniques:techs,gradient:{colors:['#336699','#ff6666'],minValue:0,maxValue:100},legendItems:[{label:'Multiple observations',color:'#ff4040'},{label:'Single observation',color:'#ffaa00'}],showTacticRowBackground:true,tacticRowBackground:'#0a0d16',selectTechniquesAcrossTactics:true,selectSubtechniquesWithParent:false,layout:{layout:'flat',showID:true,showName:true},metadata:[{name:'case',value:S.meta.caseId},{name:'analyst',value:S.meta.analyst||''}],links:[]},null,2);
}
function buildIOCExport(){
  let o=`# IOC Export - ${S.meta.caseId}\n_${new Date().toISOString().slice(0,10)}_\n\n`;
  const byType={};S.iocs.forEach(i=>{if(!byType[i.type])byType[i.type]=[];byType[i.type].push(i);});
  Object.keys(byType).sort().forEach(type=>{
    o+=`## ${type.toUpperCase()}s\n\n`;
    byType[type].forEach(i=>{
      o+=`- \`${i.value}\``;if(i.notes)o+=` - ${i.notes}`;
      if(i.intel&&!i.intel.error)o+=`\n  - ${i.intel.city||'?'}, ${i.intel.country||'?'} | ${i.intel.isp||'?'} | ${i.intel.as||'?'}`;
      o+='\n';
    });o+='\n';
  });
  return o;
}
function buildSTIX(){
  const now=new Date().toISOString();
  const bundle={type:'bundle',id:`bundle--${genId()}`,objects:[]};
  S.iocs.forEach(i=>{
    let pattern;
    if(i.type==='ip')pattern=`[ipv4-addr:value = '${i.value}']`;
    else if(i.type==='domain')pattern=`[domain-name:value = '${i.value}']`;
    else if(i.type==='url')pattern=`[url:value = '${i.value}']`;
    else if(i.type==='hash')pattern=`[file:hashes.SHA-256 = '${i.value}']`;
    else if(i.type==='file')pattern=`[file:name = '${i.value}']`;
    else return;
    bundle.objects.push({type:'indicator',spec_version:'2.1',id:`indicator--${genId()}`,created:now,modified:now,name:i.value,description:i.notes||'',pattern,pattern_type:'stix',valid_from:now,indicator_types:['malicious-activity'],labels:[`case:${S.meta.caseId}`]});
  });
  return JSON.stringify(bundle,null,2);
}
function buildJSON(){return JSON.stringify(S,null,2);}
function buildExec(){return GHOST.buildExecBrief?GHOST.buildExecBrief(S):'# Executive brief unavailable';}

document.querySelectorAll('.exp-card[data-fmt]').forEach(c=>{
  c.onclick=()=>{
    document.querySelectorAll('.exp-card').forEach(x=>x.classList.remove('active-fmt'));c.classList.add('active-fmt');
    const fmt=c.dataset.fmt;
    const map={md:['Markdown Report',buildMD,'md'],csv:['CSV Events',buildCSV,'csv'],mitre:['MITRE ATT&CK Layer',buildMITRE,'json'],ioc:['IOC Export',buildIOCExport,'md'],stix:['STIX 2.1 Bundle',buildSTIX,'json'],exec:['Executive One-Pager',buildExec,'md'],json:['JSON State Backup',buildJSON,'json']};
    const [label,fn,ext]=map[fmt];expContent=fn();expExt=ext;
    document.getElementById('exp-pre-label').textContent=`Preview - ${label}`;
    document.getElementById('exp-pre').textContent=expContent.slice(0,3000)+(expContent.length>3000?'\n...[truncated for preview]':'');
  };
});
document.getElementById('exp-copy').onclick=()=>{if(!expContent){toast('Select a format first');return;}navigator.clipboard.writeText(expContent).then(()=>toast('Copied','ok')).catch(()=>toast('Copy failed','err'));};
document.getElementById('exp-dl').onclick=()=>{
  if(!expContent){toast('Select a format first');return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([expContent],{type:'text/plain'}));
  a.download=`ir_ghost_${S.meta.caseId||'export'}.${expExt}`;a.click();
};
document.getElementById('exp-import').onclick=()=>document.getElementById('exp-import-file').click();
document.getElementById('exp-import-file').onchange=e=>{
  const file=e.target.files[0];if(!file)return;
  const r=new FileReader();r.onload=ev=>{
    try{const d=JSON.parse(ev.target.result);
      if(d.meta)S.meta=Object.assign(S.meta,d.meta);if(d.devices)S.devices=d.devices;if(d.edges)S.edges=d.edges;if(d.notes)S.notes=d.notes;if(d.canvasLinks)S.canvasLinks=d.canvasLinks;if(d.iocPane)S.iocPane=d.iocPane;if(d.iocs)S.iocs=d.iocs;if(d.containment)S.containment=d.containment;if(d.theories)S.theories=d.theories;
      if(d.accounts)S.accounts=d.accounts;if(d.decisions)S.decisions=d.decisions;if(d.evidence)S.evidence=d.evidence;if(d.handoff!=null)S.handoff=d.handoff;
      if(GHOST.normalizeCaseState)GHOST.normalizeCaseState(S);
      save();updateCaseBar();renderDevView();renderTL();renderIOCView();renderCanvas();toast('State imported','ok');
    }catch(e){toast('Invalid JSON file','err');}
  };r.readAsText(file);e.target.value='';
};

// ---
// CASE MODAL
// ---
document.getElementById('btn-case').onclick=()=>{
  const ov=document.createElement('div');ov.className='modal-ov';
  ov.innerHTML=`<div class="modal"><div class="modal-title">Case Metadata <button class="modal-close" id="mc-x">x</button></div>
    <div class="modal-section"><div class="f-label" style="margin-bottom:3px">Case Title</div><input class="f-in" id="mc-title" value="${S.meta.title||S.meta.caseId||''}" style="margin-bottom:10px"/></div>
    <div class="modal-section"><div class="f-label" style="margin-bottom:3px">Case ID</div><input class="f-in" id="mc-id" value="${S.meta.caseId||''}" style="margin-bottom:10px"/></div>
    <div class="modal-section"><div class="f-label" style="margin-bottom:3px">Analyst</div><input class="f-in" id="mc-an" value="${S.meta.analyst||''}" style="margin-bottom:10px"/></div>
    <div class="row2" style="margin-bottom:10px">
      <div><div class="f-label" style="margin-bottom:3px">Classification</div><select class="f-sel" id="mc-cl"><option value="UNCLASSIFIED">UNCLASSIFIED</option><option value="TLP:WHITE">TLP:WHITE</option><option value="TLP:GREEN">TLP:GREEN</option><option value="TLP:AMBER">TLP:AMBER</option><option value="TLP:RED">TLP:RED</option><option value="CONFIDENTIAL">CONFIDENTIAL</option></select></div>
      <div><div class="f-label" style="margin-bottom:3px">Status</div><select class="f-sel" id="mc-st"><option value="OPEN">OPEN</option><option value="IN PROGRESS">IN PROGRESS</option><option value="CONTAINED">CONTAINED</option><option value="CLOSED">CLOSED</option></select></div>
    </div>
    <div class="modal-section"><div class="f-label" style="margin-bottom:3px">Summary / Description</div><textarea class="f-in" id="mc-desc" rows="3" style="resize:vertical">${S.meta.description||''}</textarea></div>
    <div class="modal-actions"><button class="tb-btn" id="mc-cancel">Cancel</button><button class="tb-btn pri" id="mc-ok">Save</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);
  document.getElementById('mc-cl').value=S.meta.classification||'UNCLASSIFIED';
  document.getElementById('mc-st').value=S.meta.status||'OPEN';
  document.getElementById('mc-x').onclick=()=>ov.remove();
  document.getElementById('mc-cancel').onclick=()=>ov.remove();
  document.getElementById('mc-ok').onclick=()=>{
    S.meta.title=document.getElementById('mc-title').value.trim();
    S.meta.caseId=document.getElementById('mc-id').value.trim();
    S.meta.analyst=document.getElementById('mc-an').value.trim();
    S.meta.classification=document.getElementById('mc-cl').value;
    S.meta.status=document.getElementById('mc-st').value;
    S.meta.description=document.getElementById('mc-desc').value.trim();
    save();updateCaseBar();ov.remove();toast('Case metadata saved','ok');
  };
};

// ---
// DEVICE MODAL
// ---
function showDevModal(cb){
  const ov=document.createElement('div');ov.className='modal-ov';
  ov.innerHTML=`<div class="modal"><div class="modal-title">Add Device <button class="modal-close" id="md-x">x</button></div>
    <div class="f-label" style="margin-bottom:3px">Hostname / Name</div><input class="f-in" id="md-n" placeholder="WIN-DC01" style="margin-bottom:10px"/>
    <div class="f-label" style="margin-bottom:3px">Type</div><select class="f-sel" id="md-t" style="margin-bottom:12px"><option value="workstation">Workstation</option><option value="server">Server</option><option value="external">External / Attacker</option><option value="network">Network Device</option></select>
    <div class="modal-actions"><button class="tb-btn" id="md-c">Cancel</button><button class="tb-btn pri" id="md-ok">Add</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);
  document.getElementById('md-n').focus();
  const close=()=>ov.remove();
  document.getElementById('md-x').onclick=close;document.getElementById('md-c').onclick=close;
  document.getElementById('md-ok').onclick=()=>{
    const name=document.getElementById('md-n').value.trim();if(!name)return;
    const spread=Math.max(140,S.devices.length*55);
    const dev={id:genId(),name,type:document.getElementById('md-t').value,scope:'unknown',x:(Math.random()-.5)*spread,y:(Math.random()-.5)*spread,events:[]};
    S.devices.push(dev);S.selDev=dev.id;ov.remove();if(cb)cb();
  };
  document.getElementById('md-n').onkeydown=e=>{if(e.key==='Enter')document.getElementById('md-ok').click();};
}

// ---
// IOC MODAL
// ---
function showIOCModal(){
  const ov=document.createElement('div');ov.className='modal-ov';
  ov.innerHTML=`<div class="modal"><div class="modal-title">Add IOC <button class="modal-close" id="mi-x">×</button></div>
    <div class="f-label" style="margin-bottom:3px">Type</div>
    <select class="f-sel" id="mi-t" style="margin-bottom:10px"><option value="ip">IP Address</option><option value="domain">Domain</option><option value="url">URL</option><option value="hash">Hash (MD5/SHA1/SHA256)</option><option value="file">Filename</option></select>
    <div class="f-label" style="margin-bottom:3px">Value</div><input class="f-in" id="mi-v" placeholder="198.51.100.42" style="margin-bottom:10px"/>
    <div class="f-label" style="margin-bottom:3px">Notes</div><input class="f-in" id="mi-n" placeholder="C2 endpoint, dropper filename..." style="margin-bottom:12px"/>
    <div class="modal-actions"><button class="tb-btn" id="mi-c">Cancel</button><button class="tb-btn pri" id="mi-ok">Add IOC</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);
  document.getElementById('mi-v').focus();
  const close=()=>ov.remove();
  document.getElementById('mi-x').onclick=close;document.getElementById('mi-c').onclick=close;
  document.getElementById('mi-ok').onclick=()=>{
    const val=document.getElementById('mi-v').value.trim();if(!val)return;
    const ioc={id:genId(),type:document.getElementById('mi-t').value,value:val,notes:document.getElementById('mi-n').value.trim(),intel:null,status:'suspicious'};
    S.iocs.push(ioc);setCanvasSelection('ioc',ioc);ov.remove();renderIOCView();renderIOCDetail();renderCanvas();save();
    // auto-scan and prompt linking
    const matches = autoLinkIOC(ioc, null);
    if(matches.length){save();toast(`IOC added | ${matches.length} event${matches.length>1?'s':''} auto-linked`,'ok');}
    else toast('IOC added','ok');
  };
  document.getElementById('mi-v').onkeydown=e=>{if(e.key==='Enter')document.getElementById('mi-ok').click();};
}

// ---
// MITRE + IOC TAG MODAL
// ---
function showTagModal(ev,dev,onSave){
  let picked=new Set(ev.mitre||[]);
  let linkedIocs=new Set(ev.iocs||[]);
  const ov=document.createElement('div');ov.className='modal-ov';
  const iocOpts=S.iocs.map(i=>`<label class="ioc-link-item"><input type="checkbox" value="${i.id}" ${linkedIocs.has(i.id)?'checked':''}/><span class="ioc-badge ${TYPE_META[i.type]?.cls||'type-file'}" style="font-size:9px">${i.type.toUpperCase()}</span>${i.value.slice(0,40)}</label>`).join('');
  ov.innerHTML=`<div class="modal" style="width:430px"><div class="modal-title">Tag Event <button class="modal-close" id="mt-x">x</button></div>
    <div style="font-size:11px;color:var(--text-muted);margin-bottom:10px;word-break:break-all">${ev.action}</div>
    <hr class="sep"/>
    <div class="f-label" style="margin-bottom:5px">MITRE ATT&CK Techniques</div>
    <input class="mitre-search" id="mt-q" placeholder="Search techniques..."/>
    <div class="mitre-list" id="mt-list"></div>
    <hr class="sep"/>
    <div class="f-label" style="margin-bottom:5px">Link IOCs</div>
    <div id="mt-iocs">${iocOpts||'<div style="font-size:10px;color:var(--text-dim)">No IOCs in registry yet</div>'}</div>
    <div class="modal-actions"><button class="tb-btn" id="mt-c">Cancel</button><button class="tb-btn pri" id="mt-ok">Save Tags</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);

  function buildMitreList(q){
    const list=document.getElementById('mt-list');list.innerHTML='';
    const filtered=q?MITRE_TECHS.filter(t=>t.id.toLowerCase().includes(q)||t.name.toLowerCase().includes(q)||t.tactic.toLowerCase().includes(q)):MITRE_TECHS;
    filtered.forEach(t=>{
      const el=document.createElement('div');el.className='mitre-item'+(picked.has(t.id)?' picked':'');
      el.innerHTML=`<span class="mitre-id">${t.id}</span><span>${t.name}</span><span class="mitre-tactic">${t.tactic}</span>`;
      el.onclick=()=>{if(picked.has(t.id))picked.delete(t.id);else picked.add(t.id);buildMitreList(document.getElementById('mt-q').value.toLowerCase());};
      list.appendChild(el);
    });
  }
  buildMitreList('');
  document.getElementById('mt-q').oninput=e=>buildMitreList(e.target.value.toLowerCase());
  // ioc checkboxes
  ov.querySelectorAll('#mt-iocs input[type=checkbox]').forEach(cb=>{
    cb.onchange=()=>{if(cb.checked)linkedIocs.add(cb.value);else linkedIocs.delete(cb.value);};
  });
  const close=()=>ov.remove();
  document.getElementById('mt-x').onclick=close;document.getElementById('mt-c').onclick=close;
  document.getElementById('mt-ok').onclick=()=>{
    ev.mitre=[...picked];ev.iocs=[...linkedIocs];
    // also link from ioc side
    linkedIocs.forEach(iId=>{
      const ioc=S.iocs.find(i=>i.id===iId);if(ioc){}
    });
    ov.remove();if(onSave)onSave();
  };
}

// ---
// OCR MODAL
// ---
function showOCRModal(){
  const ov=document.createElement('div');ov.className='modal-ov';
  ov.innerHTML=`<div class="modal"><div class="modal-title">OCR / Paste <button class="modal-close" id="oc-x">x</button></div>
    <div class="ocr-status" id="oc-st">Ctrl+V to paste a screenshot here</div>
    <div class="ocr-area" id="oc-area" tabindex="0"><span style="color:var(--text-dim)">Paste image or text</span></div>
    <div class="f-label" style="margin-bottom:3px">Parsed / Edit before adding</div>
    <textarea class="f-in" id="oc-txt" rows="4" style="margin-bottom:10px;resize:vertical" placeholder="Events will appear here..."></textarea>
    <div class="modal-actions"><button class="tb-btn" id="oc-c">Cancel</button><button class="tb-btn pri" id="oc-ok">Add Events</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);
  const close=()=>ov.remove();
  document.getElementById('oc-x').onclick=close;document.getElementById('oc-c').onclick=close;
  document.getElementById('oc-ok').onclick=()=>{
    const t=document.getElementById('oc-txt').value.trim();if(!t){ov.remove();return;}
    addEvents(S.selDev,parseText(t));ov.remove();
  };
  const hp=async(e)=>{
    const items=(e.clipboardData||e.originalEvent?.clipboardData)?.items;if(!items)return;
    for(const item of items){
      if(item.type.startsWith('image/')){
        const f=item.getAsFile();const url=URL.createObjectURL(f);
        document.getElementById('oc-st').innerHTML='<span class="spin">..</span> Running Tesseract OCR...';
        document.getElementById('oc-area').innerHTML=`<img src="${url}" style="max-width:100%;max-height:65px;opacity:.6;border-radius:2px"/>`;
        try{const r=await Tesseract.recognize(url,'eng',{logger:()=>{}});document.getElementById('oc-txt').value=r.data.text;document.getElementById('oc-st').textContent='OCR complete - review and edit above';}
        catch(e){document.getElementById('oc-st').textContent='OCR failed - paste text manually';}
        URL.revokeObjectURL(url);return;
      }
      if(item.type==='text/plain'){item.getAsString(t=>{document.getElementById('oc-txt').value=t;document.getElementById('oc-area').innerHTML=`<span style="color:var(--text)">${t.slice(0,200)}</span>`;document.getElementById('oc-st').textContent='Text pasted';});return;}
    }
  };
  ov.addEventListener('paste',hp);setTimeout(()=>document.getElementById('oc-area').focus(),60);
}


// ---
// ALERT INTAKE
// ---
let parsedIntakeEvents = [];
let parsedIntakeIOCs   = [];

function parseAlertJSON(raw) {
  const events = [];
  const iocs   = [];
  const lines  = raw.split('\n').map(l => l.trim()).filter(Boolean);

  // Try JSON parse first (single object or array)
  let jsonObj = null;
  try { jsonObj = JSON.parse(raw); } catch(e) {}

  // Normalise to array
  const records = jsonObj ? (Array.isArray(jsonObj) ? jsonObj : [jsonObj]) : [];

  // Field name maps - covers Sentinel, Defender, Splunk, CS, generic
  const tsFields   = ['TimeGenerated','timestamp','EventTime','time','CreatedTime','DetectionTime','IncidentCreationTime','@timestamp','eventTime','event_time','SystemTime'];
  const actFields  = ['Activity','Description','Title','AlertDisplayName','description','activity','EventData','message','msg','CommandLine','ProcessCommandLine','Details','RuleName','AlertTitle'];
  const hostFields = ['Computer','DeviceName','HostName','hostname','ComputerName','WorkstationName','host','device','AffectedDevice','InitiatingProcessMachineName'];
  const sevFields  = ['AlertSeverity','Severity','severity','Priority','RiskScore','sev'];
  const ipFields   = ['IpAddress','RemoteIP','SourceIP','DestinationIP','RemoteUrl','ip','src_ip','dest_ip','ClientIP','InitiatingProcessRemoteIP'];
  const srcFields  = ['Provider','SourceSystem','DataSource','Category','source','product','LogSource'];
  const hashFields = ['SHA256','SHA1','MD5','FileHash','InitiatingProcessSHA256','FileHashSHA256'];
  const fileFields = ['FileName','ProcessName','InitiatingProcessFileName','ImageLoaded','TargetFilename','file_name'];

  function pick(obj, fields) {
    for(const f of fields) { if(obj[f] !== undefined && obj[f] !== null && obj[f] !== '') return String(obj[f]); }
    return null;
  }

  if(records.length > 0) {
    records.forEach(obj => {
      // flatten nested objects one level
      const flat = {};
      Object.keys(obj).forEach(k => {
        if(typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
          Object.keys(obj[k]).forEach(k2 => flat[k+'_'+k2] = obj[k][k2]);
        }
        flat[k] = obj[k];
      });

      const ts  = pick(flat, tsFields) || new Date().toISOString();
      const act = pick(flat, actFields) || 'Alert - see raw data';
      const host= pick(flat, hostFields);
      const sev = (pick(flat, sevFields)||'medium').toLowerCase().replace('informational','info').replace('critical','high');
      const src = pick(flat, srcFields) || 'Alert Intake';
      const ip  = pick(flat, ipFields);
      const hash= pick(flat, hashFields);
      const file= pick(flat, fileFields);

      // normalise timestamp
      let tsClean = ts.replace('T',' ').slice(0,19);

      events.push({ id:genId(), ts:tsClean, action:act, severity:sev, source:src, mitre:[], iocs:[], _host:host });

      if(ip && !ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('172.') && ip !== '0.0.0.0') {
        if(!S.iocs.find(i=>i.value===ip) && !iocs.find(i=>i.value===ip))
          iocs.push({id:genId(),type:'ip',value:ip,notes:'Auto-extracted from alert',intel:null});
      }
      if(hash && !S.iocs.find(i=>i.value===hash) && !iocs.find(i=>i.value===hash))
        iocs.push({id:genId(),type:'hash',value:hash,notes:'Auto-extracted from alert',intel:null});
      if(file && !S.iocs.find(i=>i.value===file) && !iocs.find(i=>i.value===file))
        iocs.push({id:genId(),type:'file',value:file,notes:'Auto-extracted from alert',intel:null});
    });
  } else {
    // Fallback: treat as syslog / CEF / plain text lines
    const parsed = parseText(raw);
    events.push(...parsed);
    const autoIOC = extractIOCs(raw);
    iocs.push(...autoIOC);
  }

  return { events, iocs };
}

function renderIntakePreview(events, iocs) {
  const el = document.getElementById('intake-preview');
  if(!events.length && !iocs.length) {
    el.innerHTML = '<div style="font-size:var(--fs-sm);color:var(--danger);padding:8px">Could not parse any events. Try JSON format or syslog lines.</div>';
    document.getElementById('intake-commit').disabled = true;
    return;
  }
  let h = '';
  if(events.length) {
    h += `<div style="font-size:var(--fs-xs);color:var(--blue);letter-spacing:1px;text-transform:uppercase;margin-bottom:6px">${events.length} Event${events.length>1?'s':''} Parsed</div>`;
    events.forEach(ev => {
      h += `<div class="intake-ev-card ${ev.severity}">
        <div class="intake-field"><span class="intake-field-key">Timestamp</span><span class="intake-field-val">${ev.ts}</span></div>
        <div class="intake-field"><span class="intake-field-key">Action</span><span class="intake-field-val">${ev.action}</span></div>
        <div class="intake-field"><span class="intake-field-key">Severity</span><span class="intake-field-val">${ev.severity}</span></div>
        <div class="intake-field"><span class="intake-field-key">Source</span><span class="intake-field-val">${ev.source}</span></div>
        ${ev._host ? `<div class="intake-field"><span class="intake-field-key">Host hint</span><span class="intake-field-val" style="color:var(--warn)">${ev._host}</span></div>`:''}
      </div>`;
    });
  }
  if(iocs.length) {
    h += `<div style="font-size:var(--fs-xs);color:var(--blue);letter-spacing:1px;text-transform:uppercase;margin:8px 0 5px">${iocs.length} IOC${iocs.length>1?'s':''} Extracted</div>`;
    iocs.forEach(i => {
      const m = TYPE_META[i.type]||{label:i.type,cls:'type-file'};
      h += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:var(--fs-sm)"><span class="ioc-badge ${m.cls}">${m.label}</span><span style="color:var(--text);word-break:break-all">${i.value}</span></div>`;
    });
  }
  el.innerHTML = h;
  document.getElementById('intake-commit').disabled = false;
}

// populate device dropdown when switching to intake tab
function populateIntakeDevSel() {
  const sel = document.getElementById('intake-dev-sel');
  sel.innerHTML = '<option value="">- assign to device -</option>';
  S.devices.forEach(d => {
    const o = document.createElement('option');
    o.value = d.id; o.textContent = d.name;
    // auto-select if host hint matches
    sel.appendChild(o);
  });
  // try auto-match host hint
  if(parsedIntakeEvents.length) {
    const hint = parsedIntakeEvents[0]._host;
    if(hint) {
      const match = S.devices.find(d => d.name.toLowerCase().includes(hint.toLowerCase()) || hint.toLowerCase().includes(d.name.toLowerCase()));
      if(match) sel.value = match.id;
    }
  }
}

document.getElementById('intake-parse').onclick = () => {
  const raw = document.getElementById('intake-raw').value.trim();
  if(!raw) { toast('Paste alert data first', 'err'); return; }
  const { events, iocs } = parseAlertJSON(raw);
  parsedIntakeEvents = events;
  parsedIntakeIOCs   = iocs;
  renderIntakePreview(events, iocs);
  populateIntakeDevSel();
};

document.getElementById('intake-clear').onclick = () => {
  document.getElementById('intake-raw').value = '';
  document.getElementById('intake-preview').innerHTML = '<div class="no-sel" style="height:200px"><div class="no-sel-icon">!</div><span>PASTE ALERT AND HIT PARSE</span></div>';
  document.getElementById('intake-commit').disabled = true;
  parsedIntakeEvents = []; parsedIntakeIOCs = [];
};

document.getElementById('intake-commit').onclick = () => {
  const devId = document.getElementById('intake-dev-sel').value;
  if(!devId) { toast('Select a device to assign to', 'err'); return; }
  const dev = S.devices.find(d => d.id === devId);
  if(!dev) return;
  const cleaned = parsedIntakeEvents.map(ev => { const e={...ev}; delete e._host; return e; });
  dev.events.push(...cleaned);
  // add IOCs and auto-link
  const newIOCs = parsedIntakeIOCs.filter(i => !S.iocs.find(x => x.value === i.value));
  S.iocs.push(...newIOCs);
  newIOCs.forEach(ioc => autoLinkIOC(ioc, cleaned));
  save(); renderDevView(); renderTL(); renderCanvas();
  toast(`+${cleaned.length} events, +${newIOCs.length} IOCs added to ${dev.name}`, 'ok');
  document.getElementById('intake-commit').disabled = true;
  parsedIntakeEvents = []; parsedIntakeIOCs = [];
  closeIntakeModal();
};

// ---
// ---
// ---
function autoLinkIOC(ioc, eventsToScan) {
  // scan provided events (or all events) for mentions of the IOC value
  const targets = eventsToScan || [];
  if(!targets.length) S.devices.forEach(d => targets.push(...d.events));
  const val = ioc.value.toLowerCase();
  const matches = targets.filter(ev => ev.action.toLowerCase().includes(val));
  matches.forEach(ev => {
    if(!ev.iocs) ev.iocs = [];
    if(!ev.iocs.includes(ioc.id)) ev.iocs.push(ioc.id);
  });
  return matches;
}

function showIOCAutoLinkModal(ioc) {
  // Find all events that mention this IOC value
  const allMatches = [];
  S.devices.forEach(d => {
    d.events.forEach(ev => {
      if(ev.action.toLowerCase().includes(ioc.value.toLowerCase())) {
        allMatches.push({ev, dev:d});
      }
    });
  });
  if(!allMatches.length) {
    toast('No events mention this IOC value', '');
    return;
  }
  const ov = document.createElement('div'); ov.className = 'modal-ov';
  const rows = allMatches.map(({ev,dev}) =>
    `<label class="ioc-match-item">
      <input type="checkbox" class="ioc-match-check" value="${ev.id}" data-dev="${dev.id}" ${(ev.iocs||[]).includes(ioc.id)?'checked':''}/>
      <span style="color:var(--purple)">[${dev.name}]</span>
      <span style="color:var(--text-muted)">${ev.ts.slice(11)}</span>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ev.action}</span>
    </label>`
  ).join('');
  ov.innerHTML = `<div class="modal"><div class="modal-title">Auto-Link IOC <button class="modal-close" id="al-x">x</button></div>
    <div class="ioc-match-banner">
      <div class="ioc-match-banner-title">Found ${allMatches.length} event${allMatches.length>1?'s':''} mentioning <span style="color:var(--blue)">${ioc.value}</span></div>
      ${rows}
    </div>
    <div style="font-size:var(--fs-xs);color:var(--text-muted);margin-bottom:10px">Checked events will be linked to this IOC.</div>
    <div class="modal-actions"><button class="tb-btn" id="al-c">Cancel</button><button class="tb-btn pri" id="al-ok">Apply Links</button></div>
  </div>`;
  document.getElementById('app').appendChild(ov);
  document.getElementById('al-x').onclick = () => ov.remove();
  document.getElementById('al-c').onclick = () => ov.remove();
  document.getElementById('al-ok').onclick = () => {
    ov.querySelectorAll('.ioc-match-check').forEach(cb => {
      const evId = cb.value;
      S.devices.forEach(d => {
        const ev = d.events.find(e => e.id === evId);
        if(!ev) return;
        if(!ev.iocs) ev.iocs = [];
        if(cb.checked && !ev.iocs.includes(ioc.id)) ev.iocs.push(ioc.id);
        if(!cb.checked) ev.iocs = ev.iocs.filter(id => id !== ioc.id);
      });
    });
    save(); renderDevView(); renderTL(); ov.remove();
    toast('IOC links updated', 'ok');
  };
}

// ---
// LIVING BRIEF (Report tab) — built from structured case state
// ---
let lastBriefText = '';

function buildLivingBrief() {
  const output = document.getElementById('narr-output');
  const label  = document.getElementById('narr-panel-label');
  if (!output || !S) return;
  if (label) label.textContent = 'Living incident brief — built from case state';
  if (GHOST.normalizeCaseState) GHOST.normalizeCaseState(S);

  let all = [];
  S.devices.forEach(d => d.events.forEach(ev => all.push({...ev, dName:d.name, dType:d.type, dId:d.id})));
  all.sort((a,b) => a.ts.localeCompare(b.ts));

  const m = S.meta || {};
  const lines = [];
  const hr = () => lines.push('');

  lines.push('# ' + (m.title || m.caseId || 'Incident Brief'));
  lines.push('**Case** ' + (m.caseId || '—') + ' · **Status** ' + (m.status || 'OPEN') + ' · **Class** ' + (m.classification || '—'));
  lines.push('**Analyst** ' + (m.analyst || '—') + ' · **Generated** ' + (GHOST.formatDate ? GHOST.formatDate(new Date()) : new Date().toISOString().slice(0,19).replace('T',' ')));
  hr();

  lines.push('## 1. Situation');
  if (m.description) lines.push(m.description);
  else lines.push('_No case summary — edit case metadata._');
  if (all.length) {
    const t0 = all[0].ts, tLast = all[all.length-1].ts;
    const highEvs = all.filter(e => e.severity === 'high' || e.severity === 'critical');
    lines.push('');
    lines.push('Investigation window **' + t0 + '** → **' + tLast + '** (' + timeDiff(t0, tLast) + '). ' +
      all.length + ' events across ' + S.devices.length + ' host(s); ' + highEvs.length + ' high/critical.');
  }
  hr();

  const confH = S.devices.filter(d => d.scope === 'confirmed');
  const susH = S.devices.filter(d => d.scope === 'suspected');
  const confA = (S.accounts || []).filter(a => a.scope === 'confirmed');
  const susA = (S.accounts || []).filter(a => a.scope === 'suspected');
  lines.push('## 2. Scope / blast radius');
  lines.push('| Bucket | Count | Items |');
  lines.push('|---|---:|---|');
  lines.push('| Hosts confirmed | ' + confH.length + ' | ' + (confH.map(d => d.name).join(', ') || '—') + ' |');
  lines.push('| Hosts suspected | ' + susH.length + ' | ' + (susH.map(d => d.name).join(', ') || '—') + ' |');
  lines.push('| Accounts confirmed | ' + confA.length + ' | ' + (confA.map(a => a.name).join(', ') || '—') + ' |');
  lines.push('| Accounts suspected | ' + susA.length + ' | ' + (susA.map(a => a.name).join(', ') || '—') + ' |');
  hr();

  const idRisk = (S.accounts || []).filter(a => a.status === 'compromised' || a.status === 'suspected');
  if (idRisk.length) {
    lines.push('## 3. Identity risk');
    idRisk.forEach(a => {
      lines.push('- **' + a.name + '** — ' + (a.status || '') + (a.privileged ? ' (privileged)' : '') + (a.notes ? ': ' + a.notes : ''));
    });
    hr();
  }

  const theories = (S.theories || []).filter(t => t.confidence === 'Confirmed' || t.confidence === 'Likely');
  lines.push('## 4. Working assessment');
  if (!theories.length) {
    lines.push('_No Confirmed/Likely hypotheses yet — use Theories tab._');
  } else {
    theories.forEach(t => {
      lines.push('- **' + t.title + '** (' + t.confidence + ')');
      if (t.body) lines.push('  ' + t.body.split('\n')[0]);
    });
  }
  hr();

  // Curated timeline: high/critical + first/last + events linked to confirmed hypotheses
  const pinnedIds = new Set();
  (S.theories || []).forEach(t => {
    if (t.confidence === 'Confirmed' || t.confidence === 'Likely') {
      (t.evidence || []).forEach(id => pinnedIds.add(id));
    }
  });
  const curated = all.filter((ev, idx) => {
    if (ev.severity === 'high' || ev.severity === 'critical') return true;
    if (pinnedIds.has(ev.id)) return true;
    if (idx === 0 || idx === all.length - 1) return true;
    return false;
  });
  // de-dupe keep order
  const seenEv = new Set();
  const curatedUnique = curated.filter(e => { if (seenEv.has(e.id)) return false; seenEv.add(e.id); return true; });

  lines.push('## 5. Key timeline (curated)');
  if (!curatedUnique.length) {
    lines.push('_No events yet._');
  } else {
    curatedUnique.slice(0, 40).forEach(ev => {
      const mitre = (ev.mitre || []).length ? ' · ' + ev.mitre.join(', ') : '';
      lines.push('- `' + ev.ts + '` **[' + (ev.dName || '?') + ']** ' + ev.action + mitre);
    });
    if (all.length > curatedUnique.length) {
      lines.push('');
      lines.push('_' + (all.length - curatedUnique.length) + ' additional event(s) omitted — see Timeline / full Markdown export._');
    }
  }
  hr();

  const decisions = (S.decisions || []).slice().sort((a, b) => (a.ts || '').localeCompare(b.ts || ''));
  lines.push('## 6. Actions & decisions');
  if (!decisions.length) {
    lines.push('_No decision/comms log entries — log them under Ops._');
  } else {
    decisions.forEach(d => {
      lines.push('- **' + (d.ts || '') + '** [' + (d.type || 'decision') + '] ' + d.text + (d.author ? ' _— ' + d.author + '_' : ''));
    });
  }
  hr();

  const hotIocs = (S.iocs || []).filter(i => {
    const st = i.status || 'unknown';
    return st === 'malicious' || st === 'suspicious' || st === 'blocked' || st === 'hunting';
  });
  lines.push('## 7. Key indicators');
  if (!hotIocs.length) {
    lines.push('_No IOCs marked malicious/suspicious/blocked/hunting._');
  } else {
    hotIocs.forEach(i => {
      lines.push('- `' + i.value + '` (' + i.type + ', ' + (i.status || 'unknown') + ')' + (i.notes ? ' — ' + i.notes : ''));
    });
  }
  hr();

  if ((S.evidence || []).length) {
    lines.push('## 8. Evidence preserved');
    S.evidence.forEach(e => {
      lines.push('- ' + (e.label || 'Item') + ' [' + (e.type || 'other') + ']' +
        (e.hash ? ' `' + e.hash.slice(0, 16) + '…`' : '') +
        (e.location ? ' @ ' + e.location : ''));
    });
    hr();
  }

  lines.push('## 9. Residual risk & next 24h');
  if (S.handoff && String(S.handoff).trim()) {
    lines.push(String(S.handoff).trim());
  } else {
    lines.push('_Fill Ops → Shift Handoff for residual risk and next actions._');
  }
  hr();

  // MITRE-driven recommendations (supplement handoff)
  const recs = [];
  if (all.some(e => (e.mitre || []).includes('T1003.006'))) recs.push('Treat as domain compromise until dual krbtgt reset and session purge complete');
  if (all.some(e => (e.mitre || []).includes('T1490'))) recs.push('Validate backup integrity before recovery — VSS/wbadmin wipe observed');
  if (all.some(e => (e.mitre || []).includes('T1219'))) recs.push('Disable/block Quick Assist and unexpected remote-assist tools');
  if (hotIocs.some(i => i.type === 'ip' || i.type === 'domain')) recs.push('Ensure perimeter block of active C2 IPs/domains and hunt for callbacks');
  if (idRisk.some(a => a.status === 'compromised')) recs.push('Rotate/disable confirmed-compromised accounts; review privileged group membership');
  if (recs.length) {
    lines.push('## 10. Suggested follow-ups');
    recs.forEach((r, i) => lines.push((i + 1) + '. ' + r));
    hr();
  }

  lines.push('---');
  lines.push('_IR//GHOST living brief — sections auto-fill from Ops, Theories, Accounts, IOCs, and Timeline._');

  lastBriefText = lines.join('\n');
  output.textContent = lastBriefText;

  const copyBtn = document.getElementById('narr-copy');
  const dlBtn = document.getElementById('narr-dl');
  if (copyBtn) {
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(lastBriefText).then(() => toast('Brief copied', 'ok')).catch(() => toast('Copy failed', 'err'));
    };
  }
  if (dlBtn) {
    dlBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([lastBriefText], { type: 'text/markdown' }));
      a.download = 'brief_' + (m.caseId || 'incident') + '.md';
      a.click();
    };
  }
  return lastBriefText;
}

document.getElementById('narr-gen').onclick = () => {
  buildLivingBrief();
  toast('Brief rebuilt from case state', 'ok');
};

// SIGMA / YARA STUB GENERATORS
// ---
function buildSigmaStub(ev, devName) {
  var title = ev.action.slice(0,60).replace(/[^a-zA-Z0-9 _-]/g,'').trim().replace(/ /g,'_') || 'Detection_Rule';
  var iocVals = (ev.iocs||[]).map(function(id){ var i=S.iocs.find(function(x){return x.id===id;}); return i?i.value:null; }).filter(Boolean);
  var mitreList = (ev.mitre||[]);
  var sev = ev.severity==='high'?'high':ev.severity==='medium'?'medium':'low';
  var svc = ev.source ? ev.source.toLowerCase() : 'security';
  var date = new Date().toISOString().slice(0,10);
  var caseId = S.meta.caseId||'';
  var analyst = S.meta.analyst||'IR Analyst';

  var tags = '';
  if(mitreList.length) {
    for(var ti=0;ti<mitreList.length;ti++) {
      tags += '\n    - attack.' + mitreList[ti].toLowerCase().replace('.','_');
    }
  } else {
    tags = '\n    - attack.unknown';
  }

  var detection = '';
  if(mitreList.length) detection += '\n    # MITRE: ' + mitreList.join(', ');
  if(iocVals.length)   detection += '\n    # Linked IOCs: ' + iocVals.join(', ');

  var selBlock = '';
  if(iocVals.length) {
    selBlock = '        RemoteAddress|contains:';
    for(var si=0;si<iocVals.length;si++) { selBlock += "\n            - '" + iocVals[si] + "'"; }
  } else {
    selBlock = "        CommandLine|contains:\n            - 'TODO'";
  }

  var lines = [
    'title: ' + title,
    'id: ' + genId(),
    'status: experimental',
    'description: Auto-generated stub from IR Ghost - ' + caseId,
    'references:',
    '    - IR Ghost Case ' + caseId,
    'author: ' + analyst,
    'date: ' + date,
    'tags:' + tags,
    'logsource:',
    '    product: windows',
    '    service: ' + svc,
    'detection:' + detection,
    '    selection:',
    '        EventID:',
    '            - 4624',
    '            - 4625',
    '            - 4688',
    '        # TODO: refine - original event: "' + ev.action.slice(0,80) + '"',
    selBlock,
    '    condition: selection',
    'falsepositives:',
    '    - Legitimate admin activity',
    '    - Authorised remote access',
    'level: ' + sev,
    'fields:',
    '    - Computer',
    '    - User',
    '    - CommandLine',
    '    - ParentImage',
    '    - DestinationIP'
  ];
  return lines.join('\n');
}

function buildYARAStub(ev) {
  var iocVals = (ev.iocs||[]).map(function(id){ var i=S.iocs.find(function(x){return x.id===id;}); return i?i.value:null; }).filter(Boolean);
  var hashes  = S.iocs.filter(function(i){ return i.type==='hash' && (ev.iocs||[]).includes(i.id); });
  var ruleName = ('IR_Ghost_' + (ev.action.slice(0,30).replace(/[^a-zA-Z0-9]/g,'_')||'Event')).replace(/__+/g,'_');
  var date = new Date().toISOString().slice(0,10);
  var analyst = S.meta.analyst||'IR Analyst';
  var caseId = S.meta.caseId||'';
  var mitreStr = (ev.mitre||[]).join(', ')||'unknown';
  var sevStr = ev.severity||'medium';

  var strDefs = '';
  var validIocs = iocVals.filter(function(v){ return v.length<100; });
  if(validIocs.length) {
    for(var i=0;i<validIocs.length;i++) {
      strDefs += '        $s' + i + ' = "' + validIocs[i] + '"\n';
    }
    strDefs = strDefs.trimEnd();
  } else {
    strDefs = '        $todo = "TODO - add strings from sample analysis"';
  }

  var condParts = [];
  for(var h=0;h<hashes.length;h++) {
    var algo = hashes[h].value.length===64?'sha256':hashes[h].value.length===40?'sha1':'md5';
    condParts.push(algo + '(0, filesize) == "' + hashes[h].value + '"');
  }
  var condition = condParts.length ? '        ' + condParts.join(' or\n        ') : '        any of them';

  var lines = [
    'rule ' + ruleName + ' {',
    '    meta:',
    '        description = "Auto-stub from IR Ghost - ' + ev.action.slice(0,60).replace(/"/g,"'") + '"',
    '        author      = "' + analyst + '"',
    '        date        = "' + date + '"',
    '        case        = "' + caseId + '"',
    '        severity    = "' + sevStr + '"',
    '        mitre       = "' + mitreStr + '"',
    '',
    '    strings:',
    strDefs,
    '',
    '    condition:',
    condition,
    '}'
  ];
  return lines.join('\n');
}



document.getElementById('narr-sigma').onclick = () => {
  setReportMode('detect');
  const container = document.getElementById('sigma-list');
  const label = document.getElementById('narr-panel-label');
  if (label) label.textContent = 'Sigma Rules';
  let all = [];
  S.devices.forEach(d => d.events.forEach(ev => all.push({...ev, dName:d.name})));
  all = all.filter(e => e.severity==='high'||e.severity==='medium');
  all.sort((a,b)=>a.ts.localeCompare(b.ts));
  if(!all.length) { container.innerHTML = '<div style="font-size:var(--fs-sm);color:var(--text-dim);padding:8px">No medium/high events to generate rules for.</div>'; return; }
  container.innerHTML = '';
  all.forEach(ev => {
    const card = document.createElement('div'); card.className = 'sigma-card';
    const stub = buildSigmaStub(ev, ev.dName);
    card.innerHTML = `<div class="sigma-card-hdr">
      <span style="color:var(--purple)">Σ SIGMA</span>
      <span>${ev.dName} | ${ev.ts.slice(11)}</span>
      <button class="tb-btn" style="margin-left:auto;height:18px;font-size:8px" onclick="navigator.clipboard.writeText(this.closest('.sigma-card').querySelector('pre').textContent).then(()=>window._toast('Copied','ok'))">Copy</button>
    </div><pre class="sigma-card-body">${stub}</pre>`;
    container.appendChild(card);
  });
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap';
  bar.innerHTML = '<button class="tb-btn pri" id="sigma-copy-all">⊕ Copy all</button><button class="tb-btn" id="sigma-dl-all">↓ Download all</button>';
  container.prepend(bar);
  document.getElementById('sigma-copy-all').onclick = () => {
    const stubs = all.map(ev => buildSigmaStub(ev, ev.dName)).join('\n\n---\n\n');
    navigator.clipboard.writeText(stubs).then(()=>toast('All Sigma stubs copied','ok')).catch(()=>toast('Copy failed','err'));
  };
  document.getElementById('sigma-dl-all').onclick = () => {
    const stubs = all.map(ev => buildSigmaStub(ev, ev.dName)).join('\n\n---\n\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([stubs],{type:'text/plain'}));
    a.download=`sigma_stubs_${S.meta.caseId||'ir'}.yml`;a.click();
  };
  toast(all.length + ' Sigma stub(s) generated', 'ok');
};

document.getElementById('narr-yara').onclick = () => {
  setReportMode('detect');
  const container = document.getElementById('sigma-list');
  let all = [];
  S.devices.forEach(d => d.events.forEach(ev => all.push({...ev, dName:d.name})));
  all = all.filter(e => (e.iocs||[]).length > 0 || (e.mitre||[]).length > 0);
  if(!all.length) { container.innerHTML = '<div style="font-size:var(--fs-sm);color:var(--text-dim);padding:8px">Tag events with IOCs or MITRE techniques first to generate YARA stubs.</div>'; return; }
  container.innerHTML = '';
  all.forEach(ev => {
    const card = document.createElement('div'); card.className = 'sigma-card';
    const stub = buildYARAStub(ev);
    card.innerHTML = `<div class="sigma-card-hdr">
      <span style="color:var(--orange)">* YARA</span>
      <span>${ev.dName} | ${ev.ts.slice(11)}</span>
      <button class="tb-btn" style="margin-left:auto;height:18px;font-size:8px" onclick="navigator.clipboard.writeText(this.closest('.sigma-card').querySelector('pre').textContent).then(()=>window._toast('Copied','ok'))">Copy</button>
    </div><pre class="sigma-card-body">${stub}</pre>`;
    container.appendChild(card);
  });
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap';
  bar.innerHTML = '<button class="tb-btn pri" id="yara-copy-all">⊕ Copy all</button><button class="tb-btn" id="yara-dl-all">↓ Download all</button>';
  container.prepend(bar);
  document.getElementById('yara-copy-all').onclick = () => {
    const stubs = all.map(ev => buildYARAStub(ev)).join('\n\n');
    navigator.clipboard.writeText(stubs).then(()=>toast('All YARA stubs copied','ok')).catch(()=>toast('Copy failed','err'));
  };
  document.getElementById('yara-dl-all').onclick = () => {
    const stubs = all.map(ev => buildYARAStub(ev)).join('\n\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([stubs],{type:'text/plain'}));
    a.download=`yara_stubs_${S.meta.caseId||'ir'}.yar`;a.click();
  };
  toast(all.length + ' YARA stub(s) generated', 'ok');
};

// expose toast to inline onclick handlers
window._toast = toast;


// ---
// KILL CHAIN VIEW
// ---
var KC_PHASES = [
  { id:'recon',       name:'Reconnaissance',       color:'#4a7a9b', tactics:['Reconnaissance'] },
  { id:'resource',    name:'Resource Development', color:'#5b6abf', tactics:['Resource Development'] },
  { id:'initial',     name:'Initial Access',       color:'#a855f7', tactics:['Initial Access'] },
  { id:'execution',   name:'Execution',            color:'#ff8c00', tactics:['Execution'] },
  { id:'persistence', name:'Persistence',          color:'#ffaa00', tactics:['Persistence'] },
  { id:'privesc',     name:'Privilege Escalation', color:'#ff6b35', tactics:['Privilege Escalation'] },
  { id:'defense',     name:'Defense Evasion',      color:'#ff4040', tactics:['Defense Evasion'] },
  { id:'cred',        name:'Credential Access',    color:'#ff4040', tactics:['Credential Access'] },
  { id:'discovery',   name:'Discovery',            color:'#00b4ff', tactics:['Discovery'] },
  { id:'lateral',     name:'Lateral Movement',     color:'#a855f7', tactics:['Lateral Movement'] },
  { id:'collection',  name:'Collection',           color:'#ffaa00', tactics:['Collection'] },
  { id:'c2',          name:'Command & Control',    color:'#ff4040', tactics:['C2'] },
  { id:'exfil',       name:'Exfiltration',         color:'#ff6b35', tactics:['Exfiltration'] },
  { id:'impact',      name:'Impact',               color:'#ff4040', tactics:['Impact'] },
];

function getTacticForTech(techId) {
  var tech = MITRE_TECHS.find(function(t){ return t.id === techId; });
  return tech ? tech.tactic : null;
}

function renderKillChain() {
  var wrap = document.getElementById('kc-wrap');
  // Gather all events with their device names
  var allEvs = [];
  S.devices.forEach(function(d) {
    d.events.forEach(function(ev) {
      allEvs.push(Object.assign({}, ev, { dName: d.name, dId: d.id }));
    });
  });
  allEvs.sort(function(a,b){ return a.ts.localeCompare(b.ts); });

  if(!allEvs.length) {
    wrap.innerHTML = '<div class="no-sel"><div class="no-sel-icon">!</div><span>NO EVENTS TO MAP - ADD EVENTS AND MITRE TAGS FIRST</span></div>';
    return;
  }

  // Map events to phases
  var phaseMap = {};
  KC_PHASES.forEach(function(p){ phaseMap[p.id] = []; });
  var unmapped = [];

  allEvs.forEach(function(ev) {
    var placed = false;
    var mitre = ev.mitre || [];
    for(var m=0; m<mitre.length; m++) {
      var tactic = getTacticForTech(mitre[m]);
      if(tactic) {
        for(var p=0; p<KC_PHASES.length; p++) {
          if(KC_PHASES[p].tactics.indexOf(tactic) !== -1) {
            phaseMap[KC_PHASES[p].id].push(ev);
            placed = true;
            break;
          }
        }
      }
      if(placed) break;
    }
    if(!placed) unmapped.push(ev);
  });

  var totalMapped = allEvs.length - unmapped.length;
  var html = '';

  // Only render phases that have events
  var activePhases = KC_PHASES.filter(function(p){ return phaseMap[p.id].length > 0; });

  if(!activePhases.length) {
    html += '<div style="font-size:var(--fs-base);color:var(--warn);padding:12px 0">No events have MITRE technique tags yet.<br><br>Go to Devices, click + on any event, and assign ATT&CK techniques - they\'ll appear here automatically.</div>';
  }

  activePhases.forEach(function(phase) {
    var evs = phaseMap[phase.id];
    var highCount = evs.filter(function(e){ return e.severity==='high'; }).length;
    html += '<div class="kc-phase">';
    html += '<div class="kc-phase-hdr">';
    html += '<div style="width:10px;height:10px;border-radius:50%;background:' + phase.color + ';flex-shrink:0;box-shadow:0 0 6px ' + phase.color + '66"></div>';
    html += '<div class="kc-phase-name" style="color:' + phase.color + '">' + phase.name + '</div>';
    html += '<div class="kc-phase-count">' + evs.length + ' event' + (evs.length!==1?'s':'') + (highCount?' | '+highCount+' high':'') + '</div>';
    html += '<div class="kc-phase-bar"><div class="kc-phase-fill" style="width:' + Math.min(100,evs.length*20) + '%;background:' + phase.color + '"></div></div>';
    html += '</div>';
    html += '<div class="kc-events">';
    evs.forEach(function(ev) {
      var dotColor = ev.severity==='high'?'var(--danger)':ev.severity==='medium'?'var(--warn)':'var(--green)';
      var mitreStr = (ev.mitre||[]).join(', ');
      html += '<div class="kc-event ' + (ev.severity||'') + '" data-dev="' + ev.dId + '">';
      html += '<div class="kc-ev-dot" style="background:' + dotColor + '"></div>';
      html += '<div class="kc-ev-body">';
      html += '<div class="kc-ev-ts">' + ev.ts + '</div>';
      html += '<div class="kc-ev-dev">[' + ev.dName + ']</div>';
      html += '<div class="kc-ev-act">' + ev.action + '</div>';
      if(mitreStr) html += '<div style="font-size:var(--fs-xs);color:var(--purple);margin-top:3px">' + mitreStr + '</div>';
      html += '</div></div>';
    });
    html += '</div></div>';
  });

  // Unmapped events
  if(unmapped.length) {
    html += '<div class="kc-unmapped">';
    html += '<div style="font-size:var(--fs-xs);color:var(--text-muted);letter-spacing:2px;text-transform:uppercase;margin-bottom:8px">' + unmapped.length + ' Untagged Event' + (unmapped.length!==1?'s':'') + ' - No MITRE Techniques Assigned</div>';
    html += '<div class="kc-events">';
    unmapped.forEach(function(ev) {
      html += '<div class="kc-event" data-dev="' + ev.dId + '">';
      html += '<div class="kc-ev-dot" style="background:var(--text-dim)"></div>';
      html += '<div class="kc-ev-body">';
      html += '<div class="kc-ev-ts">' + ev.ts + '</div>';
      html += '<div class="kc-ev-dev">[' + ev.dName + ']</div>';
      html += '<div class="kc-ev-act" style="color:var(--text-muted)">' + ev.action + '</div>';
      html += '</div></div>';
    });
    html += '</div></div>';
  }

  wrap.innerHTML = html;

  // Wire up click to jump to device
  wrap.querySelectorAll('.kc-event[data-dev]').forEach(function(el) {
    el.onclick = function() {
      var devId = el.getAttribute('data-dev');
      S.selDev = devId;
      document.querySelectorAll('.tab').forEach(function(t){ t.classList.remove('active'); });
      document.querySelectorAll('.view').forEach(function(v){ v.classList.remove('active'); });
      document.querySelector('[data-view="dev"]').classList.add('active');
      document.getElementById('view-dev').classList.add('active');
      curView = 'dev';
      renderDevView();
    };
  });
}

document.getElementById('kc-rebuild').onclick = renderKillChain;
document.getElementById('kc-export').onclick = function() {
  var allEvs = [];
  S.devices.forEach(function(d){ d.events.forEach(function(ev){ allEvs.push(Object.assign({},ev,{dName:d.name})); }); });
  allEvs.sort(function(a,b){ return a.ts.localeCompare(b.ts); });
  var out = 'KILL CHAIN ANALYSIS - ' + (S.meta.caseId||'') + '\n' + new Date().toISOString().slice(0,19).replace('T',' ') + '\n\n';
  KC_PHASES.forEach(function(phase) {
    var evs = allEvs.filter(function(ev){
      return (ev.mitre||[]).some(function(t){
        var tac = getTacticForTech(t);
        return tac && phase.tactics.indexOf(tac) !== -1;
      });
    });
    if(!evs.length) return;
    out += phase.name.toUpperCase() + '\n' + '-'.repeat(40) + '\n';
    evs.forEach(function(ev){
      out += '  [' + (ev.severity||'info').toUpperCase() + '] ' + ev.ts + ' - ' + ev.dName + '\n';
      out += '  ' + ev.action + '\n';
      if((ev.mitre||[]).length) out += '  MITRE: ' + ev.mitre.join(', ') + '\n';
      out += '\n';
    });
  });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out],{type:'text/plain'}));
  a.download = 'killchain_' + (S.meta.caseId||'ir') + '.txt';
  a.click();
};

// ---
// CONTAINMENT TRACKER
// ---
var CT_DEFAULT_TASKS = [
  { category:'Triage',      label:'Host identified and scoped',           global:true },
  { category:'Triage',      label:'Evidence preservation initiated',       global:true },
  { category:'Triage',      label:'Legal hold notification sent',          global:true },
  { category:'Triage',      label:'Stakeholders notified',                 global:true },
  { category:'Containment', label:'Host isolated from network',            global:false },
  { category:'Containment', label:'Host powered state documented',         global:false },
  { category:'Containment', label:'Memory image acquired',                 global:false },
  { category:'Containment', label:'Disk image acquired',                   global:false },
  { category:'Containment', label:'Compromised credentials reset',         global:false },
  { category:'Containment', label:'Malicious accounts disabled',           global:false },
  { category:'Eradication', label:'Malware / backdoor removed',            global:false },
  { category:'Eradication', label:'Persistence mechanisms removed',        global:false },
  { category:'Eradication', label:'Patching / hardening applied',          global:false },
  { category:'Recovery',    label:'Host reimaged or restored from backup', global:false },
  { category:'Recovery',    label:'Credentials rotated and MFA verified',  global:false },
  { category:'Recovery',    label:'Monitoring confirmed active on host',   global:false },
  { category:'Post-IR',     label:'Detection rules created/updated',       global:true },
  { category:'Post-IR',     label:'Lessons learned documented',            global:true },
  { category:'Post-IR',     label:'Final report delivered to client',      global:true },
];

function ensureContainmentState() {
  if(!S.containment) S.containment = { global:{}, devices:{} };
  if(!S.containment.global) S.containment.global = {};
  if(!S.containment.devices) S.containment.devices = {};
  // ensure every device has a task list
  S.devices.forEach(function(dev) {
    if(!S.containment.devices[dev.id]) {
      S.containment.devices[dev.id] = { tasks:[] };
      CT_DEFAULT_TASKS.filter(function(t){ return !t.global; }).forEach(function(t,i){
        S.containment.devices[dev.id].tasks.push({ id:'ct_'+dev.id+'_'+i, label:t.label, category:t.category, done:false, ts:null });
      });
    }
  });
  // global tasks
  if(!S.containment.global.tasks) {
    S.containment.global.tasks = [];
    CT_DEFAULT_TASKS.filter(function(t){ return t.global; }).forEach(function(t,i){
      S.containment.global.tasks.push({ id:'ct_global_'+i, label:t.label, category:t.category, done:false, ts:null });
    });
  }
}

function ctProgress(tasks) {
  if(!tasks||!tasks.length) return { done:0, total:0, pct:0 };
  var done = tasks.filter(function(t){ return t.done; }).length;
  return { done:done, total:tasks.length, pct:Math.round(done/tasks.length*100) };
}

function renderContainment() {
  ensureContainmentState();
  var wrap = document.getElementById('ct-wrap');
  var html = '';

  // Overall progress
  var allTasks = S.containment.global.tasks.slice();
  S.devices.forEach(function(dev){ if(S.containment.devices[dev.id]) allTasks = allTasks.concat(S.containment.devices[dev.id].tasks); });
  var overall = ctProgress(allTasks);
  document.getElementById('ct-progress-label').textContent = overall.done + ' / ' + overall.total + ' tasks complete (' + overall.pct + '%)';

  // Global tasks
  html += '<div class="ct-global-block">';
  html += '<div class="ct-device-hdr"><div class="ct-device-name" style="color:var(--blue)">+ Case-Wide Tasks</div>';
  var gp = ctProgress(S.containment.global.tasks);
  html += '<div class="ct-device-progress">' + gp.done + '/' + gp.total + ' | ' + gp.pct + '%</div></div>';
  var gCats = {};
  S.containment.global.tasks.forEach(function(t){ if(!gCats[t.category]) gCats[t.category]=[]; gCats[t.category].push(t); });
  Object.keys(gCats).forEach(function(cat) {
    html += '<div class="ct-section-label">' + cat + '</div><div class="ct-tasks">';
    gCats[cat].forEach(function(task) {
      html += '<div class="ct-task' + (task.done?' done':'') + '" data-task="' + task.id + '" data-scope="global">';
      html += '<div class="ct-check">' + (task.done?'\u2713':'') + '</div>';
      html += '<span class="ct-task-label">' + task.label + '</span>';
      if(task.ts) html += '<span class="ct-task-meta">' + task.ts.slice(11) + '</span>';
      html += '<button class="ct-task-del" data-del="' + task.id + '" data-scope="global" title="Remove task">x</button>';
      html += '</div>';
    });
    html += '</div>';
  });
  html += '</div>';

  // Per-device tasks
  S.devices.forEach(function(dev) {
    var devTasks = S.containment.devices[dev.id] ? S.containment.devices[dev.id].tasks : [];
    var dp = ctProgress(devTasks);
    var icons = { server:'+', workstation:'[]', external:'()', network:'+' };
    html += '<div class="ct-device-block">';
    html += '<div class="ct-device-hdr">';
    html += '<span style="color:var(--blue)">' + (icons[dev.type]||'[]') + '</span>';
    html += '<div class="ct-device-name">' + dev.name + '</div>';
    html += '<span style="font-size:var(--fs-xs);color:var(--text-muted);margin-left:4px">(' + dev.type + ')</span>';
    // mini progress ring via SVG
    var r=11,circ=Math.round(2*Math.PI*r),dash=Math.round(circ*dp.pct/100);
    html += '<svg class="ct-progress-ring" viewBox="0 0 28 28"><circle cx="14" cy="14" r="' + r + '" fill="none" stroke="var(--panel3)" stroke-width="3"/><circle cx="14" cy="14" r="' + r + '" fill="none" stroke="' + (dp.pct===100?'var(--green)':'var(--blue)') + '" stroke-width="3" stroke-dasharray="' + dash + ' ' + circ + '" stroke-linecap="round" transform="rotate(-90 14 14)"/><text x="14" y="18" text-anchor="middle" font-size="7" fill="var(--text-muted)" font-family="var(--mono)">' + dp.pct + '%</text></svg>';
    html += '<div class="ct-device-progress">' + dp.done + '/' + dp.total + '</div>';
    html += '</div>';
    var cats = {};
    devTasks.forEach(function(t){ if(!cats[t.category]) cats[t.category]=[]; cats[t.category].push(t); });
    Object.keys(cats).forEach(function(cat) {
      html += '<div class="ct-section-label">' + cat + '</div><div class="ct-tasks">';
      cats[cat].forEach(function(task) {
        html += '<div class="ct-task' + (task.done?' done':'') + '" data-task="' + task.id + '" data-scope="' + dev.id + '">';
        html += '<div class="ct-check">' + (task.done?'\u2713':'') + '</div>';
        html += '<span class="ct-task-label">' + task.label + '</span>';
        if(task.ts) html += '<span class="ct-task-meta">' + task.ts.slice(11) + '</span>';
        html += '<button class="ct-task-del" data-del="' + task.id + '" data-scope="' + dev.id + '" title="Remove">x</button>';
        html += '</div>';
      });
      html += '</div>';
    });
    html += '</div>';
  });

  wrap.innerHTML = html;

  // Wire task toggles
  wrap.querySelectorAll('.ct-task').forEach(function(el) {
    el.onclick = function(e) {
      if(e.target.classList.contains('ct-task-del')) return;
      var id = el.getAttribute('data-task');
      var scope = el.getAttribute('data-scope');
      var tasks = scope==='global' ? S.containment.global.tasks : S.containment.devices[scope].tasks;
      var task = tasks.find(function(t){ return t.id===id; });
      if(!task) return;
      task.done = !task.done;
      task.ts = task.done ? new Date().toISOString().slice(0,19).replace('T',' ') : null;
      save(); renderContainment();
    };
  });

  // Wire delete buttons
  wrap.querySelectorAll('.ct-task-del').forEach(function(btn) {
    btn.onclick = function(e) {
      e.stopPropagation();
      var id = btn.getAttribute('data-del');
      var scope = btn.getAttribute('data-scope');
      if(scope==='global') {
        S.containment.global.tasks = S.containment.global.tasks.filter(function(t){ return t.id!==id; });
      } else {
        if(S.containment.devices[scope]) S.containment.devices[scope].tasks = S.containment.devices[scope].tasks.filter(function(t){ return t.id!==id; });
      }
      save(); renderContainment();
    };
  });
}

document.getElementById('ct-add-task').onclick = function() {
  ensureContainmentState();
  var ov = document.createElement('div'); ov.className = 'modal-ov';
  var devOpts = '<option value="global">Case-Wide</option>';
  S.devices.forEach(function(d){ devOpts += '<option value="' + d.id + '">' + d.name + '</option>'; });
  ov.innerHTML = '<div class="modal"><div class="modal-title">Add Custom Task <button class="modal-close" id="cta-x">x</button></div>' +
    '<div class="f-label" style="margin-bottom:3px">Task Description</div><input class="f-in" id="cta-label" placeholder="Verify backup integrity..." style="margin-bottom:10px"/>' +
    '<div class="row2" style="margin-bottom:10px"><div><div class="f-label" style="margin-bottom:3px">Assign To</div><select class="f-sel" id="cta-dev">' + devOpts + '</select></div>' +
    '<div><div class="f-label" style="margin-bottom:3px">Phase</div><select class="f-sel" id="cta-cat"><option>Triage</option><option>Containment</option><option>Eradication</option><option>Recovery</option><option>Post-IR</option></select></div></div>' +
    '<div class="modal-actions"><button class="tb-btn" id="cta-c">Cancel</button><button class="tb-btn pri" id="cta-ok">Add Task</button></div></div>';
  document.getElementById('app').appendChild(ov);
  document.getElementById('cta-x').onclick = function(){ ov.remove(); };
  document.getElementById('cta-c').onclick = function(){ ov.remove(); };
  document.getElementById('cta-ok').onclick = function() {
    var label = document.getElementById('cta-label').value.trim();
    if(!label) return;
    var dev = document.getElementById('cta-dev').value;
    var cat = document.getElementById('cta-cat').value;
    var task = { id:'ct_custom_'+genId(), label:label, category:cat, done:false, ts:null };
    if(dev==='global') {
      S.containment.global.tasks.push(task);
    } else {
      if(!S.containment.devices[dev]) S.containment.devices[dev] = { tasks:[] };
      S.containment.devices[dev].tasks.push(task);
    }
    save(); ov.remove(); renderContainment();
    toast('Task added', 'ok');
  };
  document.getElementById('cta-label').onkeydown = function(e){ if(e.key==='Enter') document.getElementById('cta-ok').click(); };
  document.getElementById('cta-label').focus();
};

document.getElementById('ct-reset-all').onclick = function() {
  if(!confirm('Reset ALL task completion states?')) return;
  ensureContainmentState();
  S.containment.global.tasks.forEach(function(t){ t.done=false; t.ts=null; });
  Object.keys(S.containment.devices).forEach(function(k){
    S.containment.devices[k].tasks.forEach(function(t){ t.done=false; t.ts=null; });
  });
  save(); renderContainment();
};

// ---
// HYPOTHESIS BOARD
// ---
var selTheory = null;
var CONF_LEVELS = ['Confirmed','Likely','Possible','Ruled Out'];

function ensureTheories() { if(!S.theories) S.theories = []; }

function renderTheoryList() {
  ensureTheories();
  var list = document.getElementById('th-list');
  list.innerHTML = '';
  var counts = { Confirmed:0, Likely:0, Possible:0, 'Ruled Out':0 };
  S.theories.forEach(function(t){ if(counts[t.confidence]!==undefined) counts[t.confidence]++; });
  var conf = S.theories.filter(function(t){ return t.confidence==='Confirmed'; }).length;
  var ruled = S.theories.filter(function(t){ return t.confidence==='Ruled Out'; }).length;
  document.getElementById('th-summary').textContent = S.theories.length + ' hypothes' + (S.theories.length===1?'is':'es') + ' | ' + conf + ' confirmed | ' + ruled + ' ruled out';

  S.theories.forEach(function(theory) {
    var cls = theory.confidence.toLowerCase().replace(' ','');
    var el = document.createElement('div');
    el.className = 'th-item' + (theory.id===selTheory?' sel':'');
    el.innerHTML = '<div class="th-item-title">' + theory.title + '</div>' +
      '<span class="th-item-conf conf-' + cls + '">' + theory.confidence + '</span>';
    el.onclick = function(){ selTheory = theory.id; renderTheoryList(); renderTheoryDetail(); };
    list.appendChild(el);
  });
}

function renderTheoryDetail() {
  ensureTheories();
  var detail = document.getElementById('th-detail');
  var theory = S.theories.find(function(t){ return t.id===selTheory; });
  if(!theory) {
    detail.innerHTML = '<div class="no-sel"><div class="no-sel-icon">+</div><span>SELECT OR ADD A HYPOTHESIS</span></div>';
    return;
  }
  var cls = theory.confidence.toLowerCase().replace(' ','');
  var html = '<div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px">';
  html += '<div style="flex:1"><div class="th-detail-hdr">' + theory.title + '</div></div>';
  html += '<button class="tb-btn red" id="th-del-btn" style="flex-shrink:0">Delete</button></div>';

  // Confidence selector
  html += '<div class="th-detail-conf"><div class="f-label" style="margin-bottom:5px">Confidence</div><div class="conf-selector">';
  CONF_LEVELS.forEach(function(c){
    var cCls = c.toLowerCase().replace(' ','');
    var active = theory.confidence===c ? ' active-conf-' + cCls : '';
    html += '<button class="conf-btn' + active + '" data-conf="' + c + '">' + c + '</button>';
  });
  html += '</div></div>';

  // Body / working theory text
  html += '<div class="f-label" style="margin-bottom:3px">Working Theory</div>';
  html += '<textarea class="f-in" id="th-body-edit" rows="5" style="margin-bottom:12px;resize:vertical">' + (theory.body||'') + '</textarea>';

  // Linked evidence events
  var linkedEvs = [];
  S.devices.forEach(function(d){ d.events.forEach(function(ev){ if((theory.evidence||[]).indexOf(ev.id)!==-1) linkedEvs.push(Object.assign({},ev,{dName:d.name})); }); });
  linkedEvs.sort(function(a,b){ return a.ts.localeCompare(b.ts); });

  html += '<div class="th-evidence-label">Supporting Evidence (' + linkedEvs.length + ')</div>';
  if(linkedEvs.length) {
    linkedEvs.forEach(function(ev){
      html += '<div class="th-evidence-item">';
      html += '<span class="th-ev-ts">' + ev.ts + '</span>';
      html += '<span class="th-ev-dev">[' + ev.dName + ']</span>';
      html += '<span class="th-ev-act">' + ev.action + '</span>';
      html += '<button class="th-ev-unlink" data-unlink="' + ev.id + '" title="Unlink">x</button>';
      html += '</div>';
    });
  } else {
    html += '<div style="font-size:var(--fs-sm);color:var(--text-dim);padding:4px 0">No events linked yet</div>';
  }
  html += '<button class="tb-btn th-link-ev-btn" id="th-link-ev-btn">+ Link Events as Evidence</button>';

  detail.innerHTML = html;

  // Auto-save body on blur
  document.getElementById('th-body-edit').onblur = function() {
    theory.body = this.value;
    save();
  };

  // Confidence buttons
  detail.querySelectorAll('.conf-btn').forEach(function(btn){
    btn.onclick = function(){
      theory.confidence = btn.getAttribute('data-conf');
      save(); renderTheoryList(); renderTheoryDetail();
    };
  });

  // Unlink events
  detail.querySelectorAll('.th-ev-unlink').forEach(function(btn){
    btn.onclick = function(){
      var evId = btn.getAttribute('data-unlink');
      theory.evidence = (theory.evidence||[]).filter(function(id){ return id!==evId; });
      save(); renderTheoryDetail();
    };
  });

  // Delete theory
  document.getElementById('th-del-btn').onclick = function(){
    if(!confirm('Delete this hypothesis?')) return;
    S.theories = S.theories.filter(function(t){ return t.id!==selTheory; });
    selTheory = null; save(); renderTheoryList(); renderTheoryDetail();
  };

  // Link evidence events
  document.getElementById('th-link-ev-btn').onclick = function(){
    showEvidenceLinkModal(theory);
  };
}

function showEvidenceLinkModal(theory) {
  var allEvs = [];
  S.devices.forEach(function(d){ d.events.forEach(function(ev){ allEvs.push(Object.assign({},ev,{dName:d.name})); }); });
  allEvs.sort(function(a,b){ return a.ts.localeCompare(b.ts); });
  var rows = allEvs.map(function(ev){
    var checked = (theory.evidence||[]).indexOf(ev.id)!==-1 ? 'checked' : '';
    return '<label class="ioc-match-item"><input type="checkbox" class="ioc-match-check" value="' + ev.id + '" ' + checked + '/>' +
      '<span style="color:var(--purple);flex-shrink:0">[' + ev.dName + ']</span>' +
      '<span style="color:var(--text-muted);flex-shrink:0;margin:0 4px">' + ev.ts.slice(11) + '</span>' +
      '<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + ev.action + '</span></label>';
  }).join('');
  var ov = document.createElement('div'); ov.className = 'modal-ov';
  ov.innerHTML = '<div class="modal"><div class="modal-title">Link Evidence Events <button class="modal-close" id="tle-x">x</button></div>' +
    '<div style="font-size:var(--fs-sm);color:var(--text-muted);margin-bottom:8px">Select events that support this hypothesis</div>' +
    '<div style="max-height:300px;overflow-y:auto;border:1px solid var(--blue-dim);border-radius:var(--r-md);padding:6px">' + rows + '</div>' +
    '<div class="modal-actions"><button class="tb-btn" id="tle-c">Cancel</button><button class="tb-btn pri" id="tle-ok">Apply</button></div></div>';
  document.getElementById('app').appendChild(ov);
  document.getElementById('tle-x').onclick = function(){ ov.remove(); };
  document.getElementById('tle-c').onclick = function(){ ov.remove(); };
  document.getElementById('tle-ok').onclick = function(){
    var linked = [];
    ov.querySelectorAll('.ioc-match-check').forEach(function(cb){ if(cb.checked) linked.push(cb.value); });
    theory.evidence = linked;
    save(); ov.remove(); renderTheoryDetail();
    toast(linked.length + ' events linked as evidence', 'ok');
  };
}

document.getElementById('th-add').onclick = function() {
  ensureTheories();
  var ov = document.createElement('div'); ov.className = 'modal-ov';
  ov.innerHTML = '<div class="modal"><div class="modal-title">New Hypothesis <button class="modal-close" id="tha-x">x</button></div>' +
    '<div class="f-label" style="margin-bottom:3px">Hypothesis Title</div>' +
    '<input class="f-in" id="tha-title" placeholder="Initial access via phishing link on WORKSTATION-07..." style="margin-bottom:10px"/>' +
    '<div class="f-label" style="margin-bottom:3px">Initial Confidence</div>' +
    '<select class="f-sel" id="tha-conf" style="margin-bottom:10px"><option>Possible</option><option>Likely</option><option>Confirmed</option><option>Ruled Out</option></select>' +
    '<div class="f-label" style="margin-bottom:3px">Working Theory (optional)</div>' +
    '<textarea class="f-in" id="tha-body" rows="3" style="margin-bottom:12px;resize:vertical" placeholder="Based on the Quick Assist session at 01:55 and subsequent RAT deployment..."></textarea>' +
    '<div class="modal-actions"><button class="tb-btn" id="tha-c">Cancel</button><button class="tb-btn pri" id="tha-ok">Add</button></div></div>';
  document.getElementById('app').appendChild(ov);
  document.getElementById('tha-x').onclick = function(){ ov.remove(); };
  document.getElementById('tha-c').onclick = function(){ ov.remove(); };
  document.getElementById('tha-ok').onclick = function(){
    var title = document.getElementById('tha-title').value.trim();
    if(!title) return;
    var theory = { id:genId(), title:title, confidence:document.getElementById('tha-conf').value, body:document.getElementById('tha-body').value.trim(), evidence:[], created:new Date().toISOString() };
    S.theories.push(theory);
    selTheory = theory.id;
    save(); ov.remove(); renderTheoryList(); renderTheoryDetail();
    toast('Hypothesis added', 'ok');
  };
  document.getElementById('tha-title').focus();
  document.getElementById('tha-title').onkeydown = function(e){ if(e.key==='Enter') document.getElementById('tha-ok').click(); };
};



function resetWorkspaceEphemeral() {
  cam = { x: 0, y: 0, z: 1 };
  dragNode = null;
  dragNote = null;
  dragIocPane = null;
  panState = null;
  connectSrc = null;
  selNote = null;
  hoverIocId = null;
  iocPaneScroll = 0;
  cvMode = 'select';
  selTheory = null;
  expContent = '';
  expExt = 'txt';
  curView = 'canvas';

  var modeBtn = document.getElementById('cv-mode-btn');
  var modeLabel = document.getElementById('cv-mode-label');
  if (modeBtn) modeBtn.textContent = 'Mode: Select';
  if (modeLabel) {
    modeLabel.textContent = 'SELECT';
    modeLabel.style.color = 'var(--blue)';
  }

  ['tl-q', 'tl-sev', 'tl-dv', 'tl-mitre'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });

  var expPre = document.getElementById('exp-pre');
  var expLabel = document.getElementById('exp-pre-label');
  if (expPre) expPre.textContent = '';
  if (expLabel) expLabel.textContent = 'Preview';
  document.querySelectorAll('.exp-card').forEach(function(x) { x.classList.remove('active-fmt'); });

  document.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
  var canvasTab = document.querySelector('.tab[data-view="canvas"]');
  if (canvasTab) canvasTab.classList.add('active');
  document.querySelectorAll('.view').forEach(function(x) { x.classList.remove('active'); });
  var canvasView = document.getElementById('view-canvas');
  if (canvasView) canvasView.classList.add('active');

  var saveEl = document.getElementById('save-status');
  if (saveEl) saveEl.textContent = 'SAVED';
}

GHOST.rerequestCanvas = function() {
  if (S) renderCanvas();
};

GHOST.initWorkspace = function(state) {
  S = state;
  GHOST.workspaceState = S;
  if (GHOST.normalizeCaseState) GHOST.normalizeCaseState(S);
  if (!S.notes) S.notes = [];
  if (!S.devices) S.devices = [];
  if (!S.edges) S.edges = [];
  if (!S.iocs) S.iocs = [];
  if (!S.theories) S.theories = [];
  if (!S.accounts) S.accounts = [];
  if (!S.decisions) S.decisions = [];
  if (!S.evidence) S.evidence = [];
  if (S.handoff == null) S.handoff = '';
  ensureCanvasLinks();
  ensureIocPane();
  resetWorkspaceEphemeral();
  updateCaseBar();
  setTimeout(function() {
    resizeCV();
    renderCanvas();
    renderCvSidebar();
  }, 80);
  GHOST.bindScreenshotHotkey(function() {
    GHOST.openScreenshotModal({ onCommit: GHOST.commitScreenshot });
  });
};

GHOST.commitScreenshot = function(opts) {
  var events = parseText(opts.text);
  if (!events.length) { toast('No events parsed from text', 'err'); return; }
  var devId = opts.devId;
  if (!devId && opts.newDevName) {
    var spread = Math.max(140, S.devices.length * 55);
    var dev = { id: genId(), name: opts.newDevName, type: 'workstation', x: (Math.random() - 0.5) * spread, y: (Math.random() - 0.5) * spread, events: [] };
    S.devices.push(dev);
    devId = dev.id;
    S.selDev = devId;
  }
  if (!devId && S.devices.length) devId = S.selDev || S.devices[0].id;
  if (!devId) { toast('Add or select a device first', 'err'); return; }
  addEvents(devId, events);
  var found = extractIOCs(opts.text);
  if (found.length) {
    S.iocs.push.apply(S.iocs, found);
    found.forEach(function(ioc) { autoLinkIOC(ioc, events); });
    renderIOCView();renderCanvas();
    toast('+' + events.length + ' events, +' + found.length + ' IOCs from screenshot', 'ok');
  }
};

/** Persist the open case if any (used before switch / leave). */
GHOST.flushCurrentCase = function() {
  if (GHOST.currentCaseId && GHOST.workspaceState) {
    try {
      GHOST.saveCase(GHOST.currentCaseId, GHOST.workspaceState);
    } catch (e) {}
  }
};

GHOST.openCase = function(caseId) {
  if (GHOST.currentCaseId && GHOST.currentCaseId !== caseId) {
    GHOST.flushCurrentCase();
  }
  var state = GHOST.loadCase(caseId);
  if (!state) { toast('Case not found', 'err'); return; }
  GHOST.currentCaseId = caseId;
  var index = GHOST.getIndex();
  index.activeCaseId = caseId;
  GHOST.setIndex(index);
  document.getElementById('screen-library').classList.remove('active');
  document.getElementById('screen-workspace').classList.add('active');
  GHOST.initWorkspace(state);
  GHOST.toast('Opened ' + (state.meta.title || state.meta.caseId), 'ok');
};

GHOST.closeCase = function() {
  GHOST.flushCurrentCase();
  GHOST.currentCaseId = null;
  GHOST.workspaceState = null;
  S = null;
  resetWorkspaceEphemeral();
  var index = GHOST.getIndex();
  index.activeCaseId = null;
  GHOST.setIndex(index);
  GHOST.showLibrary();
};
})();
