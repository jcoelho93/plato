const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const yaml = require('../vendor/js-yaml.min.js');
const { projectsForBase, command } = require('../src/projects.js');

const PROD = '^(prod|production|dns)$';
const config = yaml.load(fs.readFileSync(path.join(__dirname, 'fixtures', 'atlantis.yaml'), 'utf8'));
const labels = (base) => projectsForBase(config, base, PROD).map((p) => p.label);

test('projects follow the base branch', () => {
  assert.deepEqual(labels('dev'), ['dev', 'shared', 'monitoring']);
  assert.deepEqual(labels('stage'), ['stage', 'shared', 'monitoring']);
  assert.deepEqual(labels('main'), ['prod', 'shared', 'dns', 'monitoring']);
});

test('a feature-branch base matches no project', () => {
  assert.deepEqual(labels('my-feature'), []);
  assert.deepEqual(labels('development'), []);
});

test('a project without a branch matches every base', () => {
  const anyBase = { projects: [{ name: 'infra', dir: '.' }] };
  assert.deepEqual(projectsForBase(anyBase, 'my-feature', PROD).map((p) => p.label), ['infra']);
});

test('prod and manual-plan projects are flagged', () => {
  const byLabel = Object.fromEntries(projectsForBase(config, 'main', PROD).map((p) => [p.label, p]));
  assert.equal(byLabel.prod.prod, true);
  assert.equal(byLabel.dns.prod, true);
  assert.equal(byLabel.shared.prod, false);
  assert.equal(byLabel.monitoring.autoplan, false);
  assert.equal(byLabel.prod.autoplan, true);
});

test('commands target the project by name, or by dir when unnamed', () => {
  const [stage] = projectsForBase(config, 'stage', PROD);
  assert.equal(command('plan', stage), 'atlantis plan -p stage');
  assert.equal(command('apply', stage), 'atlantis apply -p stage');

  const unnamed = { projects: [{ dir: 'infra', workspace: 'staging' }, { dir: 'other' }] };
  const [a, b] = projectsForBase(unnamed, 'anything', PROD);
  assert.equal(command('plan', a), 'atlantis plan -d infra -w staging');
  assert.equal(command('plan', b), 'atlantis plan -d other');
});

test('a missing or empty config yields no projects', () => {
  assert.deepEqual(projectsForBase(null, 'main', PROD), []);
  assert.deepEqual(projectsForBase({ version: 3 }, 'main', PROD), []);
});
