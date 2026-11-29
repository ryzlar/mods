import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { checkMod, checkSite } from '../lib/check.mjs';
import { homePage, modPage } from '../lib/pages.mjs';
import { isDownload, toVersions } from '../lib/releases.mjs';
import { changelog, description, isWebLink, youtubeId } from '../lib/text.mjs';

const ROOT = path.join(import.meta.dirname, '..');
const EVIL = `"><script>alert(1)</script><img src=x onerror=alert(1)>'`;

const ATTACKS = [
  '<script>alert(1)</script>',
  'text <img src=x onerror=alert(1)> text',
  '<svg/onload=alert(1)>',
  '<iframe src="https://evil.example"></iframe>',
  '<style>body{display:none}</style>',
  '[a](javascript:alert(1))',
  '[a](JaVaScRiPt:alert(1))',
  '[a](java&#115;cript:alert(1))',
  '[a](&#x6A;avascript:alert(1))',
  '[a](<java\tscript:alert(1)>)',
  '[a](data:text/html,<script>alert(1)</script>)',
  '[a](vbscript:alert(1))',
  '[a](//evil.example)',
  '[a](/\\evil.example)',
  '[a](../../../evil/repo/releases)',
  '[a](%2e%2e/%2e%2e/evil)',
  '[a](https://github.com@evil.example/)',
  '[a](https://x" onmouseover="alert(1))',
  '[a]: javascript:alert(1)\n\n[a]',
  '<javascript:alert(1)>',
  '```"><script>alert(1)</script>\ncode\n```',
  '| a |\n|---|\n| <script>alert(1)</script> |',
  '# <img src=x onerror=alert(1)>',
  '![" onerror="alert(1)](https://evil.example/a.png)',
  '![a](javascript:alert(1))'
];

/** The real tags in some HTML; what was escaped to text doesn't count. */
const tags = html => html.match(/<[a-z][^>]*>/gi) ?? [];

function assertHarmless(html, from) {
  for (const tag of tags(html)) {
    assert.doesNotMatch(tag, /^<(script|style|svg|object|embed|form|base|meta|link|math)\b/i, `${from} made ${tag}`);
    // Attribute values are cut out first: only a real attribute counts, not text inside one.
    assert.doesNotMatch(tag.replace(/"[^"]*"/g, '""'), /\s(on\w+|style|srcdoc)\s*=/i, `${from} made ${tag}`);
    for (const [, address] of tag.matchAll(/\s(?:href|src)="([^"]*)"/gi)) {
      assert.ok(address.startsWith('https://') || address.startsWith('gallery/'), `${from} links to ${address}`);
      assert.doesNotMatch(address, /@evil|^https:\/\/evil\.example\/a\.png$.*<img/, `${from} links to ${address}`);
    }
  }
}

test('release notes: no attack gets through, and nothing loads by itself', () => {
  for (const attack of ATTACKS) {
    const html = changelog(attack, 'ryzlar/mod', 'v1');
    assertHarmless(html, attack);
    assert.doesNotMatch(html, /<(img|iframe)\b/i, attack);
    assert.doesNotMatch(html, /href="[^"]*(\.\.|%2e%2e)/i, attack);
  }
});

test('descriptions: no attack gets through, and only YouTube is embedded', () => {
  const imageFor = () => ({ large: 'gallery/a.webp', width: 1, height: 1 });
  for (const attack of ATTACKS) {
    const html = description(attack, imageFor);
    assertHarmless(html, attack);
    assert.doesNotMatch(html, /<iframe\b/i, attack);
  }
  assert.match(description('![Video](https://youtu.be/abcdefghijk)', imageFor), /src="https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghijk"/);
});

test('only real web and YouTube addresses', () => {
  for (const bad of ['http://a.com', 'javascript:alert(1)', ' https://a.com', 'https://a@evil.example', '//a.com', '', null, 5]) {
    assert.equal(isWebLink(bad), false, String(bad));
  }
  assert.equal(youtubeId('https://www.youtube.com/watch?v=abcdefghijk&t=5'), 'abcdefghijk');
  assert.equal(youtubeId('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
  for (const bad of ['https://youtube.com.evil.example/watch?v=abcdefghijk', 'https://youtu.be/"onload=x', 'http://youtu.be/abcdefghijk']) {
    assert.equal(youtubeId(bad), null, bad);
  }
});

test('downloads only come from the repo\'s own GitHub releases', () => {
  const good = 'https://github.com/ryzlar/mod/releases/download/v1/mod.jar';
  assert.ok(isDownload(good, 'ryzlar/mod'));
  for (const bad of [
    'https://github.com/evil/mod/releases/download/v1/mod.jar',
    'https://github.com/ryzlar/mod/../../evil/mod/releases/download/v1/mod.jar',
    'https://github.com.evil.example/ryzlar/mod/releases/download/v1/mod.jar',
    'https://github.com@evil.example/ryzlar/mod/releases/download/v1/mod.jar',
    'http://github.com/ryzlar/mod/releases/download/v1/mod.jar',
    'javascript:alert(1)'
  ]) {
    assert.ok(!isDownload(bad, 'ryzlar/mod'), bad);
  }
  const release = { tag_name: 'v1', published_at: '2026-01-01T00:00:00Z', assets: [{ name: 'mod.jar', browser_download_url: 'https://evil.example/mod.jar' }] };
  assert.throws(() => toVersions([release], { repo: 'ryzlar/mod', minecraft: ['1'], loaders: ['Fabric'] }), /unexpected download address/);
});

const goodMod = () => ({
  name: 'Mod', summary: 'A mod', repo: 'ryzlar/mod', accent: '#3ce6ff', license: 'MIT', minecraft: ['1.21.8'], loaders: ['Fabric'],
  requires: [], worksWith: [], links: [], gallery: [{ file: 'a.jpg', title: 'A' }]
});

test('bad settings stop the build', () => {
  checkMod(goodMod(), 'mod', 'ryzlar');
  const bad = [
    { repo: 'evil/mod' }, { repo: 'ryzlar/..' }, { repo: 'ryzlar/mod/../../evil' }, { repo: 'ryzlar/mod?x=1' },
    { accent: '#fff;}body{display:none' }, { accent: 'red' },
    { licenseUrl: 'javascript:alert(1)' }, { issues: 'http://a.com' },
    { links: [{ label: 'x', url: 'javascript:alert(1)' }] }, { links: [{ label: 'x' }] },
    { requires: [{ name: 'x', url: 'data:text/html,x' }] },
    { gallery: [{ file: '../../secret.png', title: 'A' }] }, { gallery: [{ file: 'a.svg', title: 'A' }] }
  ];
  for (const change of bad) {
    assert.throws(() => checkMod({ ...goodMod(), ...change }, 'mod', 'ryzlar'), /mod\.json/, JSON.stringify(change));
  }
  for (const slug of ['../x', 'assets', 'A', 'a b', '']) {
    assert.throws(() => checkMod(goodMod(), slug, 'ryzlar'), /folder name/, slug);
  }
  assert.throws(() => checkSite({ name: 'a', author: 'a', description: 'a', featured: 'a', url: 'https://a.com/', links: [{ label: 'x', url: 'javascript:x' }] }), /https/);
});

test('whole pages: evil names, files and tags stay text, and the rules are there', () => {
  const site = {
    name: EVIL, author: 'ryzlar', description: EVIL, url: 'https://ryzlar.github.io/mods/', featured: 'mod',
    links: [{ label: EVIL, url: 'https://example.com/' }], stamp: 'abc', checked: new Date(0)
  };
  const release = {
    tag_name: EVIL, published_at: '2026-01-01T00:00:00Z', body: EVIL,
    assets: [{ name: `${EVIL}.jar`, browser_download_url: 'https://github.com/ryzlar/mod/releases/download/v1/mod.jar', size: 1, download_count: 1, digest: `sha256:${EVIL}` }]
  };
  const settings = {
    ...goodMod(), slug: 'mod', name: EVIL, summary: EVIL, license: EVIL, credits: EVIL, sides: EVIL, tags: [EVIL],
    minecraft: [EVIL], loaders: [EVIL], requires: [{ name: EVIL, note: EVIL }],
    gallery: [{ file: 'a.jpg', title: EVIL, text: EVIL, large: 'gallery/a.webp', small: 'gallery/a-small.webp', width: 1, height: 1 }]
  };
  const releases = toVersions([release], settings);
  const mod = { ...settings, releases, latest: releases[0], downloads: 1, allMinecraft: [EVIL], allLoaders: [EVIL], cover: settings.gallery[0], html: '' };
  for (const html of [homePage(site, [mod], mod), modPage(site, mod)]) {
    assert.deepEqual(tags(html).filter(tag => /^<script/i.test(tag)).map(tag => tag.replace(/(\.\.\/)?assets/, 'assets')),
      ['<script src="assets/app.js?v=abc" defer>']);
    for (const tag of tags(html)) {
      assert.doesNotMatch(tag.replace(/"[^"]*"/g, '""'), /\s(on\w+|style)\s*=/i, tag);
    }
    assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<title>'));
    assert.ok(html.includes('default-src &#39;none&#39;') && html.includes('script-src &#39;self&#39;;'));
    assert.doesNotMatch(html, /unsafe-(inline|eval)/);
  }
});

test('the site\'s script never turns text into HTML, and stores or sends nothing', async () => {
  const script = await readFile(path.join(ROOT, 'theme/app.js'), 'utf8');
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest/);
});

test('the Actions are pinned and can\'t be started by strangers', async () => {
  const folder = path.join(ROOT, '.github/workflows');
  for (const file of await readdir(folder)) {
    const text = await readFile(path.join(folder, file), 'utf8');
    const code = text.replace(/^\s*#.*$/gm, '');
    for (const [, action] of code.matchAll(/uses:\s*(\S+)/g)) {
      assert.match(action, /^actions\/[\w-]+@[0-9a-f]{40}$/, `${file}: ${action} has to be pinned to a commit`);
    }
    assert.doesNotMatch(code, /pull_request|issue_comment|workflow_run|repository_dispatch|\bissues:|secrets\.|write-all|contents: write/, file);
    assert.match(code, /^permissions: \{\}$/m, file);
  }
});
