const test = require('node:test');
const assert = require('node:assert/strict');

test('package.json and manifest.json carry the same version', () => {
  assert.equal(require('../package.json').version, require('../manifest.json').version);
});
