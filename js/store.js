window.GHOST = window.GHOST || {};

const INDEX_KEY = 'ir_ghost_v5_index';
const CASE_PREFIX = 'ir_ghost_v5_case_';
GHOST.createEmptyCase = function(meta) {
  meta = meta || {};
  const now = GHOST.formatDate(new Date());
  return {
    meta: {
      caseId: meta.caseId || GHOST.nextCaseId(),
      title: meta.title || meta.caseId || 'Untitled Case',
      analyst: meta.analyst || '',
      classification: meta.classification || 'UNCLASSIFIED',
      status: meta.status || 'OPEN',
      description: meta.description || '',
      created: meta.created || now,
      updated: now
    },
    devices: [],
    edges: [],
    notes: [],
    shots: [],
    strokes: [],
    canvasLinks: [],
    iocPane: { x: -360, y: 80 },
    iocs: [],
    accounts: [],
    decisions: [],
    evidence: [],
    handoff: '',
    containment: null,
    theories: [],
    selDev: null,
    selIoc: null,
    selAccount: null
  };
};

/** Normalize legacy case payloads so new IR fields always exist. */
GHOST.normalizeCaseState = function(state) {
  if (!state) return state;
  if (!state.notes) state.notes = [];
  if (!state.shots) state.shots = [];
  if (!state.strokes) state.strokes = [];
  if (!state.canvasLinks) state.canvasLinks = [];
  if (!state.iocPane) state.iocPane = { x: -360, y: 80 };
  if (!state.theories) state.theories = [];
  if (!state.accounts) state.accounts = [];
  if (!state.decisions) state.decisions = [];
  if (!state.evidence) state.evidence = [];
  if (state.handoff == null) state.handoff = '';
  if (!state.devices) state.devices = [];
  if (!state.edges) state.edges = [];
  if (!state.iocs) state.iocs = [];
  state.devices.forEach(function(d) {
    if (!d.scope) d.scope = 'unknown';
  });
  state.iocs.forEach(function(i) {
    if (!i.status) i.status = 'unknown';
  });
  state.accounts.forEach(function(a) {
    if (!a.scope) a.scope = 'unknown';
    if (!a.status) a.status = 'clean';
    if (!a.type) a.type = 'user';
  });
  return state;
};

GHOST.getIndex = function() {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { cases: [], activeCaseId: null };
};

GHOST.setIndex = function(index) {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index));
};

GHOST.saveCase = function(caseId, state) {
  state.meta.updated = GHOST.formatDate(new Date());
  localStorage.setItem(CASE_PREFIX + caseId, JSON.stringify(state));
  const index = GHOST.getIndex();
  const entry = index.cases.find(function(c) { return c.id === caseId; });
  const summary = GHOST.summarizeCase(state);
  if (entry) {
    Object.assign(entry, summary);
  } else {
    index.cases.unshift({
      id: caseId,
      created: state.meta.created,
      ...summary
    });
  }
  index.cases.sort(function(a, b) {
    return (b.updated || '').localeCompare(a.updated || '');
  });
  GHOST.setIndex(index);
};

GHOST.loadCase = function(caseId) {
  try {
    const raw = localStorage.getItem(CASE_PREFIX + caseId);
    if (!raw) return null;
    const state = JSON.parse(raw);
    return GHOST.normalizeCaseState(state);
  } catch (e) {
    return null;
  }
};

GHOST.deleteCase = function(caseId) {
  const existing = GHOST.loadCase(caseId);
  if (existing && existing.shots && GHOST.releaseImage) {
    existing.shots.forEach(function(sh) {
      var key = sh && (sh.img || sh.imgId);
      if (key) GHOST.releaseImage(key);
    });
  }
  localStorage.removeItem(CASE_PREFIX + caseId);
  const index = GHOST.getIndex();
  index.cases = index.cases.filter(function(c) { return c.id !== caseId; });
  if (index.activeCaseId === caseId) index.activeCaseId = null;
  GHOST.setIndex(index);
};

GHOST.summarizeCase = function(state) {
  let events = 0;
  (state.devices || []).forEach(function(d) { events += (d.events || []).length; });
  return {
    title: state.meta.title || state.meta.caseId,
    caseId: state.meta.caseId,
    analyst: state.meta.analyst || '',
    status: state.meta.status || 'OPEN',
    description: state.meta.description || '',
    updated: state.meta.updated || state.meta.created,
    deviceCount: (state.devices || []).length,
    eventCount: events,
    iocCount: (state.iocs || []).length
  };
};

GHOST.createCase = function(opts) {
  opts = opts || {};
  const state = GHOST.createEmptyCase(opts);
  const caseId = GHOST.genId();
  GHOST.saveCase(caseId, state);
  const index = GHOST.getIndex();
  index.activeCaseId = caseId;
  GHOST.setIndex(index);
  return { caseId: caseId, state: state };
};

GHOST.importCaseFromJSON = function(jsonText) {
  const data = JSON.parse(jsonText);
  const state = GHOST.createEmptyCase({
    caseId: (data.meta && data.meta.caseId) || GHOST.nextCaseId(),
    title: (data.meta && data.meta.title) || (data.meta && data.meta.caseId) || 'Imported Case',
    analyst: data.meta && data.meta.analyst,
    classification: data.meta && data.meta.classification,
    status: data.meta && data.meta.status,
    description: data.meta && data.meta.description
  });
  if (data.meta) state.meta = Object.assign(state.meta, data.meta, { updated: GHOST.formatDate(new Date()) });
  if (data.devices) state.devices = data.devices;
  if (data.edges) state.edges = data.edges;
  if (data.notes) state.notes = data.notes;
  if (data.shots) state.shots = data.shots;
  if (data.strokes) state.strokes = data.strokes;
  if (data.canvasLinks) state.canvasLinks = data.canvasLinks;
  if (data.iocPane) state.iocPane = data.iocPane;
  if (data.iocs) state.iocs = data.iocs;
  if (data.accounts) state.accounts = data.accounts;
  if (data.decisions) state.decisions = data.decisions;
  if (data.evidence) state.evidence = data.evidence;
  if (data.handoff != null) state.handoff = data.handoff;
  if (data.containment) state.containment = data.containment;
  if (data.theories) state.theories = data.theories;
  GHOST.normalizeCaseState(state);
  const imagesReady = (data._images && GHOST.restoreImages) ? GHOST.restoreImages(data._images) : Promise.resolve();
  const caseId = GHOST.genId();
  GHOST.saveCase(caseId, state);
  return { caseId: caseId, state: state, imagesReady: imagesReady };
};

GHOST.currentCaseId = null;
GHOST.workspaceState = null;

/** Deep-clone a case into a new library entry (new storage id). */
GHOST.duplicateCase = function(caseId, opts) {
  opts = opts || {};
  const source = GHOST.loadCase(caseId);
  if (!source) return null;
  const state = JSON.parse(JSON.stringify(source));
  const label = opts.caseId || ((state.meta.caseId || 'CASE') + '-COPY');
  const title = opts.title || ((state.meta.title || state.meta.caseId || 'Case') + ' (copy)');
  state.meta = Object.assign({}, state.meta, {
    caseId: label,
    title: title,
    status: opts.status || state.meta.status || 'OPEN',
    created: GHOST.formatDate(new Date()),
    updated: GHOST.formatDate(new Date())
  });
  // Drop demo markers so copies are normal cases
  delete state.meta.demoVersion;
  const newId = GHOST.genId();
  GHOST.saveCase(newId, state);
  return { caseId: newId, state: state };
};

/** Full case JSON for download / handoff. */
GHOST.exportCaseJSON = function(caseId) {
  const state = GHOST.loadCase(caseId);
  if (!state) return null;
  return JSON.stringify(state, null, 2);
};

/** Download a case as a .json file, screenshots included. */
GHOST.downloadCaseJSON = function(caseId) {
  const state = GHOST.loadCase(caseId);
  if (!state) return false;
  const name = (state.meta.caseId || caseId).replace(/[^\w.-]+/g, '_');
  const build = GHOST.caseJSONWithImages ? GHOST.caseJSONWithImages(state) : Promise.resolve(JSON.stringify(state, null, 2));
  build.then(function(json) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = 'ghost_' + name + '.json';
    a.click();
    setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
  });
  return true;
};