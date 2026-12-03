(function (root) {
  const DEFAULTS = {
    owners: [],
    prodPattern: '^(prod|production)$',
  };

  function load() {
    return new Promise((resolve) => chrome.storage.sync.get(DEFAULTS, resolve));
  }

  function save(settings) {
    return new Promise((resolve) => chrome.storage.sync.set(settings, resolve));
  }

  root.AtlantisSettings = { DEFAULTS, load, save };
})(globalThis);
