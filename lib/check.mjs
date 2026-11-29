// Checks site.json and every mod.json before anything from them ends up on a page.
import { isWebLink } from './text.mjs';

const REPO = /^[A-Za-z0-9-]+\/(?!\.{1,2}$)[A-Za-z0-9._-]+$/;

function checkLinks(items, key, label, wrong) {
  if (!Array.isArray(items)) wrong(`"${key}" needs a list`);
  for (const item of items) {
    if (typeof item?.[label] !== 'string' || !item[label]) wrong(`everything in "${key}" needs a "${label}"`);
    if ((label === 'label' || item.url !== undefined) && !isWebLink(item.url)) {
      wrong(`the link of "${item[label]}" in "${key}" has to start with https://`);
    }
  }
}

export function checkSite(site) {
  const wrong = text => { throw new Error(`site.json: ${text}`); };
  for (const key of ['name', 'author', 'description', 'featured']) {
    if (typeof site[key] !== 'string' || !site[key]) wrong(`"${key}" is missing`);
  }
  if (!isWebLink(site.url) || !site.url.endsWith('/')) wrong('"url" has to start with https:// and end with /');
  checkLinks(site.links, 'links', 'label', wrong);
}

/** owner: the only GitHub account whose downloads this site may offer. */
export function checkMod(mod, slug, owner) {
  const wrong = text => { throw new Error(`mods/${slug}/mod.json: ${text}`); };
  if (!/^[a-z0-9-]+$/.test(slug) || slug === 'assets') {
    wrong('the folder name may only have small letters, numbers and dashes, and can\'t be "assets"');
  }
  for (const key of ['name', 'summary', 'repo', 'accent', 'license']) {
    if (typeof mod[key] !== 'string' || !mod[key]) wrong(`"${key}" is missing`);
  }
  for (const key of ['minecraft', 'loaders']) {
    if (!Array.isArray(mod[key]) || mod[key].length === 0) wrong(`"${key}" needs a list, like ["1.21.8"]`);
  }
  if (!REPO.test(mod.repo)) wrong('"repo" has to look like "ryzlar/my-mod"');
  if (mod.repo.split('/')[0].toLowerCase() !== owner.toLowerCase()) wrong(`"repo" has to be one of ${owner}'s own repos`);
  if (!/^#[0-9a-f]{6}$/i.test(mod.accent)) wrong('"accent" has to look like "#3ce6ff"');
  for (const key of ['licenseUrl', 'issues']) {
    if (mod[key] !== undefined && !isWebLink(mod[key])) wrong(`"${key}" has to start with https://`);
  }
  checkLinks(mod.requires, 'requires', 'name', wrong);
  checkLinks(mod.worksWith, 'worksWith', 'name', wrong);
  checkLinks(mod.links, 'links', 'label', wrong);
  if (!Array.isArray(mod.gallery)) wrong('"gallery" needs a list');
  for (const item of mod.gallery) {
    if (!/^[\w-]+\.(?:jpe?g|png|webp)$/i.test(item?.file ?? '')) {
      wrong(`"${item?.file}" in "gallery" has to be a jpg, png or webp in the gallery folder, named with letters, numbers, - and _`);
    }
    if (typeof item.title !== 'string' || !item.title) wrong(`"${item.file}" in "gallery" needs a "title"`);
  }
}
