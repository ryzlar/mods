# ryzlar's mods

The website for my Minecraft mods: https://ryzlar.github.io/mods/

Each mod has its own folder here with its text and pictures. Versions, jars, changelogs and download counts come from
the GitHub releases of that mod's own repo.

## A new version of a mod

Make a GitHub release in the mod's repo, with the jar attached. There is nothing to change here: the site checks for
new releases about every hour. To update it right away, open **Actions > Update the site > Run workflow**.

- The release text becomes the changelog.
- The download button gives the newest release that isn't a pre-release. Pre-releases are marked as beta.
- Sources, javadoc and dev jars are left out, both in the list and in the download count.
- The Minecraft version and the loader come from the jar's name, like `my-mod-fabric-1.4.0+1.21.8.jar`. If they aren't
  in the name, `minecraft` and `loaders` in `mod.json` are used. To correct one release, add its tag to `versions`:

  ```json
  "versions": { "v1.4.0": { "minecraft": ["1.21.8", "1.21.9"], "loaders": ["Fabric", "Quilt"] } }
  ```

## A new mod

1. Copy `mods/_template` to a new folder in `mods`. Its name becomes the address: `mods/my-mod` is shown at
   `/mods/my-mod/`. Use only small letters, numbers and dashes.
2. Add a square `icon.png` (at least 256x256), and put the screenshots in `gallery`. You can delete the `README.md`
   in there.
3. Fill in `mod.json`. The mod's repo has to be **public**, or visitors can't download from it.
4. Write the page in `description.md`. For a picture, use `![What you see](gallery/01.jpg)`; it also has to be in the
   `gallery` list. For a YouTube video, use `![Its title](https://youtu.be/...)`. HTML doesn't work, for safety.
5. Commit and push. The site updates itself within a few minutes.

If something is wrong or missing, the Action fails and says which file it's in. The old site stays online.

| In `mod.json` | What it is |
|---|---|
| `name`, `summary` | The mod's name, and one sentence about it |
| `repo` | Where the releases are, like `ryzlar/my-mod` |
| `accent` | The colour of its buttons and links, like `#3ce6ff`. Choose a bright one: the site is dark |
| `license`, `licenseUrl` | The license, and a link to it (the link is optional) |
| `minecraft`, `loaders` | Used when a jar's name doesn't say |
| `gallery`, `cover` | The pictures in order (at least one), and the one for the homepage and shared links |
| `tags` | Optional: extra words for the search |
| `sides`, `credits` | Optional: where to install it, and who to thank |
| `requires`, `worksWith` | Optional: other mods, each with a `name` and optionally a `url` and `note` |
| `links`, `issues` | Optional: extra links (`label` and `url`), and another place to report bugs |

The site's name, social links and the mod at the top of the homepage (`featured`) are in `site.json`. The logo is
`theme/logo.png`.

## Trying it on your own computer

You need [Node.js](https://nodejs.org/) 22 or newer.

```
npm ci
npm run build
npm run serve
```

Then open http://localhost:4173/mods/. Without a `GITHUB_TOKEN`, GitHub allows 60 requests an hour. Each build uses at
least one request for every mod.

## Keeping it safe

- The site is only files: no server, database, accounts or login. **Never put a token or password in this repo**;
  everything in it is public, even after you delete it. The site doesn't need one.
- Downloads can only come from the GitHub repos of `author` in `site.json`. Links have to start with `https://`.
- Each page has rules (a Content Security Policy, in `lib/pages.mjs`) that block scripts and styles inside the page,
  and anything from other sites except YouTube videos. Text from releases and descriptions is never used as HTML.
- The Action's own token can only read the code, and stops working after each run. Putting the site online is a
  separate job that runs none of the npm packages. Strangers can't start the Action, not even with a pull request.
- Once a month, Dependabot opens pull requests with updates. Look at what changed before you merge one.
- `npm test` checks all of this with real attacks. If a test fails, the site isn't updated.
- Whoever can get into the GitHub account can change the site and the jars. Use a passkey or an authenticator app for
  it, and keep the recovery codes offline.

## If the updates stop

GitHub turns off scheduled Actions in a public repo after 60 days without activity in it. The site stays online, but
new releases won't show up. To turn the updates back on, open **Actions > Update the site > Enable workflow**, then
choose **Run workflow**.
