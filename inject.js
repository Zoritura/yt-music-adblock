(function () {
  'use strict';

  let enabled = true;

  window.addEventListener('__ytmab_toggle', (event) => {
    enabled = !!(event.detail && event.detail.enabled);
  });

  // Network-level ad blocking is handled by rules.json.
  // This script intentionally leaves player API responses untouched.
  window.__ytmabEnabled = function () {
    return enabled;
  };
})();