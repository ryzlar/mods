import test from 'node:test';
import assert from 'node:assert/strict';
import { isModJar, loaderOf, minecraftOf, toVersions } from '../lib/releases.mjs';
import { changelog, count, inkOn } from '../lib/text.mjs';

const mod = { repo: 'ryzlar/mod', minecraft: ['1.21.8'], loaders: ['Fabric'] };
const asset = (name, downloads = 1) => ({ name, browser_download_url: `https://github.com/ryzlar/mod/releases/download/v1/${name}`, size: 10, download_count: downloads });
const release = (tag, date, assets, more = {}) => ({ tag_name: tag, published_at: date, assets, draft: false, prerelease: false, body: '', html_url: '', ...more });

test('only jars for players count', () => {
  assert.ok(isModJar('mod-1.4.0+1.21.8.jar'));
  assert.ok(!isModJar('mod-1.4.0+1.21.8-sources.jar'));
  assert.ok(!isModJar('mod-dev.jar'));
  assert.ok(!isModJar('mod.zip'));
});

test('the Minecraft version and loader come from the jar name', () => {
  assert.equal(minecraftOf('mod-1.4.0+1.21.8.jar'), '1.21.8');
  assert.equal(minecraftOf('mod-mc1.20.1-2.0.jar'), '1.20.1');
  assert.equal(minecraftOf('mod-1.4.0.jar'), null);
  assert.equal(loaderOf('mod-neoforge-1.0.jar'), 'NeoForge');
  assert.equal(loaderOf('mod-1.0.jar'), null);
});

test('versions: newest first, no drafts, none without a jar, overrides win', () => {
  const versions = toVersions([
    release('v1.0.0', '2026-01-01T00:00:00Z', [asset('mod-1.0.0.jar')]),
    release('v1.2.0', '2026-03-01T00:00:00Z', [asset('mod-1.2.0+1.21.10.jar'), asset('mod-1.2.0+1.21.10-sources.jar', 99)]),
    release('v1.1.0', '2026-02-01T00:00:00Z', [asset('notes.txt')]),
    release('v2.0.0', '2026-04-01T00:00:00Z', [asset('mod-2.0.0.jar')], { draft: true })
  ], { ...mod, versions: { 'v1.0.0': { minecraft: ['1.20.1'] } } });
  assert.deepEqual(versions.map(v => v.number), ['1.2.0', '1.0.0']);
  assert.equal(versions[0].files.length, 1);
  assert.deepEqual(versions[0].files[0].minecraft, ['1.21.10']);
  assert.deepEqual(versions[1].files[0].minecraft, ['1.20.1']);
  assert.deepEqual(versions[1].files[0].loaders, ['Fabric']);
});

test('release notes cannot add HTML or script links', () => {
  const html = changelog('# Hi\n\n<script>alert(1)</script>\n\na <img src=x onerror=alert(1)> [bad](javascript:alert(1)) [file](docs/a.md)', 'me/mod', 'v1');
  assert.ok(html.includes('<h3>Hi</h3>'));
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('https://github.com/me/mod/blob/v1/docs/a.md'));
});

test('small helpers', () => {
  assert.equal(count(1, 'download'), '1 download');
  assert.equal(count(0, 'download'), '0 downloads');
  assert.equal(count(12345, 'download'), '12.3K downloads');
  assert.equal(inkOn('#3ce6ff'), '#0b0d0c');
  assert.equal(inkOn('#4b1d8f'), '#ffffff');
});
