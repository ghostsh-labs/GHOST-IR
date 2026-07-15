window.GHOST = window.GHOST || {};

document.getElementById('btn-back-cases').onclick = function() {
  GHOST.closeCase();
};

// Persist open case if the tab is closed mid-investigation
window.addEventListener('beforeunload', function() {
  if (GHOST.flushCurrentCase) GHOST.flushCurrentCase();
});

GHOST.initLibrary();
