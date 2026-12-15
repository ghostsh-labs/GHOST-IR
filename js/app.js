/**
 * GHOST//IR — App bootstrap
 */
window.GHOST = window.GHOST || {};

(function() {
  'use strict';

  function boot() {
    if (GHOST.hydrateIcons) GHOST.hydrateIcons(document);
    if (GHOST.initDisplayPanel) GHOST.initDisplayPanel();
    if (GHOST.wireWorkspaceShell) GHOST.wireWorkspaceShell();
    if (GHOST.wireCanvas) GHOST.wireCanvas();
    if (GHOST.wireTimelineView) GHOST.wireTimelineView();
    if (GHOST.wireEntitiesViews) GHOST.wireEntitiesViews();
    if (GHOST.wireOpsViews) GHOST.wireOpsViews();
    if (GHOST.wireReportView) GHOST.wireReportView();
    if (GHOST.wireIntakeModal) GHOST.wireIntakeModal();

    window.addEventListener('beforeunload', function() {
      if (GHOST.flushCurrentCase) GHOST.flushCurrentCase();
    });

    GHOST.initLibrary();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
