import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { evaluatePluginCompatibility, getDshRuntimeVersion } from '@deepseek-ai/dsh-app-boot';

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

test('the actual dsh 0.4.0-rc.1 compatibility gate reproduces the legacy package rejection', () => {
  assert.equal(getDshRuntimeVersion(), '0.4.0-rc.1');
  const legacyPeers = {
    '@deepseek-ai/cordis': '~4.0.5',
    '@deepseek-ai/dsh-agent': '0.1.7-rc.2',
    '@deepseek-ai/dsh-llm': '0.1.7-rc.2',
    '@deepseek-ai/dsh-client-connection': '0.1.7-rc.2',
  };
  const rejected = evaluatePluginCompatibility({
    ...manifest, version: '0.1.0', engines: { node: '>=22' }, peerDependencies: legacyPeers,
  });
  assert.ok(rejected);
  assert.equal(rejected.name, 'dsh-next-input');
  assert.equal(rejected.version, '0.1.0');
  assert.equal(rejected.runtimeVersion, '0.4.0-rc.1');
  assert.equal(rejected.exempted, false);
  const { '@deepseek-ai/cordis': _cordis, ...incompatible } = legacyPeers;
  assert.deepEqual(rejected.requirements, incompatible);
});

test('the published-package gate accepts the current manifest without a version exemption', () => {
  assert.equal(evaluatePluginCompatibility(manifest), undefined);
});

test('the manifest rejects Harness versions outside the supported 0.4 line', () => {
  for (const runtimeVersion of ['0.2.1-rc.5', '0.3.0-rc.1', '0.3.0-rc.4', '0.3.0', '0.3.1', '0.4.0-alpha.3', '0.5.0']) {
    const rejected = evaluatePluginCompatibility(manifest, {}, runtimeVersion);
    assert.ok(rejected);
    assert.equal(rejected.runtimeVersion, runtimeVersion);
    assert.equal(rejected.exempted, false);
    assert.deepEqual(rejected.requirements, { 'engines.dsh': '^0.4.0-rc.1' });
  }
});

test('the compatibility gate permits compatible Harness releases in the 0.4 line', () => {
  for (const version of ['0.4.0-rc.1', '0.4.0-rc.2', '0.4.0', '0.4.1']) {
    assert.equal(evaluatePluginCompatibility(manifest, {}, version), undefined);
  }
});

test('engines.dsh decides alone, without consulting DSH peer dependencies', () => {
  const carrier = {
    ...manifest,
    peerDependencies: { ...manifest.peerDependencies, '@deepseek-ai/dsh-agent': '0.2.0' },
  };
  assert.equal(evaluatePluginCompatibility(carrier, {}, '0.4.0-rc.1'), undefined);
});

test('the client bundle declares the DSH 0.4 session status dependency', () => {
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-session-status'));
});
