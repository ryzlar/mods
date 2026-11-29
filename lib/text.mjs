import { Marked } from 'marked';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ENTITIES[c]);
}

/** A normal https address, without a name and password hidden in it. */
export function isWebLink(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

/** The id of a YouTube link's video, or null. */
export function youtubeId(value) {
  if (!isWebLink(value)) return null;
  const url = new URL(value);
  let id = null;
  if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
  else if (['www.youtube.com', 'youtube.com'].includes(url.hostname)) {
    id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)$/)?.[1];
  }
  return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}

/**
 * Markdown to HTML. HTML in the text is shown as text, never used. resolve(href) gives a link's safe address and
 * picture(href, text) a picture's HTML; null leaves only the text.
 */
function render(markdown, { resolve, picture, headings = 0 }) {
  const marked = new Marked({
    renderer: {
      html({ text }) {
        return esc(text);
      },
      heading({ tokens, depth }) {
        const level = Math.min(depth + headings, 6);
        return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      link({ href, tokens }) {
        const url = resolve(href);
        const text = this.parser.parseInline(tokens);
        return url ? `<a href="${esc(url)}" rel="noopener">${text}</a>` : text;
      },
      image({ href, text }) {
        return picture(href, text) ?? esc(text);
      }
    }
  });
  return marked.parse(markdown).replaceAll('<table>', '<div class="scroll"><table>').replaceAll('</table>', '</table></div>');
}

/** A mod's description.md. Its pictures come from the mod's gallery; a YouTube link as a picture becomes a video. */
export function description(markdown, imageFor) {
  return render(markdown, {
    resolve: href => (isWebLink(href) ? href : null),
    picture(href, text) {
      const video = youtubeId(href);
      if (video) {
        return `<iframe src="https://www.youtube-nocookie.com/embed/${video}" title="${esc(text)}" loading="lazy" allowfullscreen `
          + 'allow="encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" '
          + 'sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"></iframe>';
      }
      const image = imageFor(href);
      return `<img src="${esc(image.large)}" width="${image.width}" height="${image.height}" alt="${esc(text)}" loading="lazy">`;
    }
  });
}

/** Release notes. Their pictures become links, so a page never loads anything from another site by itself. */
export function changelog(markdown, repo, tag) {
  const resolve = href => {
    if (isWebLink(href)) return href;
    // Only plain paths inside the repo: nothing with a scheme, another site, or a way out of the folder.
    if (!/^(?:\.?\/)?[\w-][\w./ -]*$/.test(href) || href.includes('..') || href.startsWith('//')) return null;
    return `https://github.com/${repo}/blob/${encodeURIComponent(tag)}/${encodeURI(href.replace(/^\.?\//, ''))}`;
  };
  return render(markdown, {
    headings: 2,
    resolve,
    picture(href, text) {
      const url = resolve(href);
      return url ? `<a href="${esc(url)}" rel="noopener">${esc(text || 'Picture')}</a>` : null;
    }
  });
}

export function fileSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function count(number, word) {
  const shown = new Intl.NumberFormat('en', number >= 10_000 ? { notation: 'compact', maximumFractionDigits: 1 } : {}).format(number);
  return `${shown} ${word}${number === 1 ? '' : 's'}`;
}

export function day(date) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date));
}

/** Near-black or white, whichever reads best on this colour ("#rrggbb"). */
export function inkOn(colour) {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(colour.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#0b0d0c' : '#ffffff';
}
