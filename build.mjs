// Builds the site into dist/: npm run build
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { checkMod, checkSite } from './lib/check.mjs';
import { fetchReleases, toVersions } from './lib/releases.mjs';
import { description, inkOn } from './lib/text.mjs';
import { homePage, missingPage, modPage } from './lib/pages.mjs';

const ROOT = import.meta.dirname;
const DIST = path.join(ROOT, 'dist');
const FONTS = path.join(ROOT, 'node_modules/@fontsource-variable/hanken-grotesk');

const readJson = async file => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`${path.relative(ROOT, file)}: ${error.message}`);
  }
};

/** Two sizes of a gallery picture: one to look at, one for the overview. */
async function picture(source, folder, name) {
  const large = await sharp(source).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 84 })
    .toFile(path.join(folder, `${name}.webp`));
  await sharp(source).rotate().resize({ width: 800, height: 450, fit: 'cover' }).webp({ quality: 78 })
    .toFile(path.join(folder, `${name}-small.webp`));
  return { large: `gallery/${name}.webp`, small: `gallery/${name}-small.webp`, width: large.width, height: large.height };
}

async function loadMod(slug, owner) {
  const folder = path.join(ROOT, 'mods', slug);
  const mod = { gallery: [], requires: [], worksWith: [], links: [], ...await readJson(path.join(folder, 'mod.json')), slug };
  checkMod(mod, slug, owner);
  for (const file of ['description.md', 'icon.png']) {
    if (!existsSync(path.join(folder, file))) throw new Error(`mods/${slug}/${file} is missing`);
  }

  const out = path.join(DIST, slug);
  await mkdir(path.join(out, 'gallery'), { recursive: true });
  await sharp(path.join(folder, 'icon.png')).resize(256, 256).webp({ quality: 90 }).toFile(path.join(out, 'icon.webp'));

  const pictures = new Map();
  for (const item of mod.gallery) {
    const source = path.join(folder, 'gallery', item.file);
    if (!existsSync(source)) throw new Error(`mods/${slug}/gallery/${item.file} is missing (it is in mod.json)`);
    Object.assign(item, await picture(source, path.join(out, 'gallery'), path.parse(item.file).name));
    pictures.set(`gallery/${item.file}`, item);
  }
  mod.cover = mod.cover ? pictures.get(`gallery/${mod.cover}`) : mod.gallery[0];
  if (!mod.cover) throw new Error(`mods/${slug}/mod.json: add at least one picture to "gallery"; "cover" has to be one of them`);
  await sharp(path.join(out, mod.cover.large)).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 84 }).toFile(path.join(out, 'share.jpg'));

  mod.html = description(await readFile(path.join(folder, 'description.md'), 'utf8'), href => {
    const image = pictures.get(href.replace(/^\.\//, ''));
    if (!image) throw new Error(`mods/${slug}/description.md: ${href} is not in the "gallery" list of mod.json`);
    return image;
  });

  mod.releases = toVersions(await fetchReleases(mod.repo, process.env.GITHUB_TOKEN), mod);
  mod.latest = mod.releases.find(version => !version.beta) ?? mod.releases[0] ?? null;
  const files = mod.releases.flatMap(version => version.files);
  mod.downloads = files.reduce((sum, file) => sum + file.downloads, 0);
  // Newest first: what the releases support, or what mod.json says as long as there are none.
  mod.allMinecraft = [...new Set(files.length ? files.flatMap(file => file.minecraft) : mod.minecraft)]
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  mod.allLoaders = [...new Set(files.length ? files.flatMap(file => file.loaders) : mod.loaders)].sort();
  console.log(`${mod.name}: ${mod.releases.length} versions, ${mod.downloads} downloads`);
  return mod;
}

await rm(DIST, { recursive: true, force: true });
await mkdir(path.join(DIST, 'assets'), { recursive: true });

const site = await readJson(path.join(ROOT, 'site.json'));
checkSite(site);
const slugs = (await readdir(path.join(ROOT, 'mods'), { withFileTypes: true }))
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('_'))
  .map(entry => entry.name);
const mods = await Promise.all(slugs.map(slug => loadMod(slug, site.author)));
mods.sort((a, b) => (b.latest?.date ?? '').localeCompare(a.latest?.date ?? ''));
const featured = mods.find(mod => mod.slug === site.featured);
if (!featured) throw new Error(`site.json: "featured" has to be one of: ${slugs.join(', ')}`);

// The mods' colours go in the stylesheet: the pages themselves may not have any styles in them (see the rules in pages.mjs).
const styles = await readFile(path.join(ROOT, 'theme/style.css'), 'utf8')
  + mods.map(mod => `.accent-${mod.slug} { --accent: ${mod.accent}; --on-accent: ${inkOn(mod.accent)}; }`).join('\n');
const script = await readFile(path.join(ROOT, 'theme/app.js'));
await writeFile(path.join(DIST, 'assets/style.css'), styles);
await writeFile(path.join(DIST, 'assets/app.js'), script);
for (const part of ['latin', 'latin-ext']) {
  await cp(path.join(FONTS, `files/hanken-grotesk-${part}-wght-normal.woff2`), path.join(DIST, `assets/${part}.woff2`));
}
await cp(path.join(FONTS, 'LICENSE'), path.join(DIST, 'assets/font-license.txt'));
await sharp(path.join(ROOT, 'theme/logo.png')).resize(128, 128).png().toFile(path.join(DIST, 'assets/logo.png'));

// In the links to the styles and script, so a browser never mixes old ones with a new page.
site.stamp = createHash('sha256').update(styles).update(script).digest('hex').slice(0, 10);
site.checked = new Date();

await writeFile(path.join(DIST, 'index.html'), homePage(site, mods, featured));
await writeFile(path.join(DIST, '404.html'), missingPage(site));
for (const mod of mods) {
  await writeFile(path.join(DIST, mod.slug, 'index.html'), modPage(site, mod));
}
console.log('Done: dist/');
