/**
 * TOC generation from rendered HTML, shared by the integration (dev server,
 * Vite hook) and the build:done worker pool.
 */

import fs from 'node:fs';
import { parse } from 'node-html-parser';

// ---------------------------------------------------------------------------
// HTML escaping
// ---------------------------------------------------------------------------

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------------------
// HTTP method → Tailwind color classes; the 700 shades reach 4.5:1 on white at the label's 10px size
// ---------------------------------------------------------------------------

const METHOD_COLORS = {
  GET:    'text-blue-700 dark:text-blue-400',
  POST:   'text-green-700 dark:text-green-400',
  PUT:    'text-orange-700 dark:text-orange-400',
  PATCH:  'text-teal-700 dark:text-teal-400',
  DELETE: 'text-red-700 dark:text-red-400',
};

function methodColor(method) {
  return METHOD_COLORS[(method || '').toUpperCase()] || 'text-yellow-700 dark:text-yellow-400';
}

// ---------------------------------------------------------------------------
// Link and list classes; each reads an --abt-toc-* var whose fallback is the stock look
// ---------------------------------------------------------------------------

const LIST = 'space-y-[var(--abt-toc-item-gap,calc(var(--spacing)*2))]';
const LIST_TOP = 'pt-[var(--abt-toc-padding-top,calc(var(--spacing)*4))]';
const LIST_NESTED = 'ml-[var(--abt-toc-indent,calc(var(--spacing)*4))] pt-[var(--abt-toc-nested-padding-top,calc(var(--spacing)*2))]';

const LINK = [
  'block transition-colors',
  '[padding:var(--abt-toc-link-padding,0)]',
  '[border-left:var(--abt-toc-accent-width,0)_solid_var(--abt-toc-accent-color,transparent)]',
  'group-[.active]:[border-left-color:var(--abt-toc-active-accent-color,var(--abt-toc-accent-color,transparent))]',
  'text-[var(--abt-toc-link-color,var(--color-slate-600))]',
  'dark:text-[var(--abt-toc-link-color,var(--color-slate-400))]',
  'hover:text-[var(--abt-toc-hover-color,var(--color-slate-800))]',
  'dark:hover:text-[var(--abt-toc-hover-color,var(--color-slate-100))]',
  'group-[.active]:text-[var(--abt-toc-active-color,var(--color-indigo-600))]',
  'dark:group-[.active]:text-[var(--abt-toc-active-color,var(--color-indigo-400))]',
  'group-[.active]:hover:text-[var(--abt-toc-active-hover-color,var(--abt-toc-hover-color,var(--color-slate-800)))]',
  'dark:group-[.active]:hover:text-[var(--abt-toc-active-hover-color,var(--abt-toc-hover-color,var(--color-slate-100)))]',
].join(' ');

const LINK_TEXT = 'font-medium text-sm group-[.active]:[font-weight:var(--abt-toc-active-weight,var(--font-weight-medium))]';
// no fallback: an unset var leaves the api link's inherited weight
const LINK_API = 'font-mono text-xs break-all group-[.active]:[font-weight:var(--abt-toc-active-weight)]';
// field names break at any character, so a long dotted name wraps instead of overflowing the sidebar
const LINK_FIELD = 'font-mono text-xs [overflow-wrap:anywhere] group-[.active]:[font-weight:var(--abt-toc-active-weight)]';

// ---------------------------------------------------------------------------
// TOC HTML builder — mirrors the clientToc buildTOC() logic in TOC.astro
// ---------------------------------------------------------------------------

/**
 * @param {Array<{id, text, depth, isApi, isField, method}>} headings  flat ordered list
 * @param {number} minDepth  shallowest depth present in the list
 * @param {number} maxDepth  deepest depth to include
 */
function buildTocHtml(headings, minDepth, maxDepth) {
  if (!headings.length) return '';

  /**
   * @param {Array} toc  slice of the heading list for the current branch
   * @param {number} depth  heading depth being processed at this level
   */
  function buildLevel(toc, depth) {
    if (depth > maxDepth) return '';

    const levelItems = toc.filter(h => h.depth === depth);
    if (!levelItems.length) return '';

    const isTop = depth === minDepth;
    const classes = isTop ? `${LIST} ${LIST_TOP}` : `${LIST} ${LIST_NESTED}`;
    const idAttr = isTop ? ' id="toc-list"' : '';
    let html = `<ul${idAttr} class="${classes}" data-widget="scroll-spy">`;

    for (let i = 0; i < levelItems.length; i++) {
      const h = levelItems[i];
      const next = levelItems[i + 1];

      const start = toc.findIndex(x => x.id === h.id) + 1;
      const end = next ? toc.findIndex(x => x.id === next.id) : toc.length;
      const children = toc.slice(start, end);

      html += '<li><div class="group" data-widget="scroll-spy-item">';

      if (h.isApi) {
        html += `<a href="#${esc(h.id)}" class="${LINK} ${LINK_API}">`;
        html += `<span class="font-bold pr-1 uppercase text-[10px] ${methodColor(h.method)}">${esc(h.method || '')}</span>`;
        html += ` <span>${esc(h.text)}</span></a>`;
      } else if (h.isField) {
        html += `<a href="#${esc(h.id)}" class="${LINK} ${LINK_FIELD}">${esc(h.text)}</a>`;
      } else {
        html += `<a href="#${esc(h.id)}" class="${LINK} ${LINK_TEXT}">${esc(h.text)}</a>`;
      }

      html += '</div>';
      if (children.length) html += buildLevel(children, depth + 1);
      html += '</li>';
    }

    html += '</ul>';
    return html;
  }

  return buildLevel(headings, minDepth);
}

// ---------------------------------------------------------------------------
// Auto-ID generation for headings that bypass rehype-slug
// (i.e. headings inside .astro components)
// ---------------------------------------------------------------------------

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Assign IDs to every heading in `els` that lacks one, and deduplicate any
 * headings that share an existing ID (e.g. MDX partials processed independently
 * by rehype-slug that each emit the same id="request-body").
 * Mutates the element's `id` attribute in the parsed HTML tree.
 */
function assignMissingIds(els) {
  // Pass 1: count how many times each ID appears in the DOM
  const idCount = Object.create(null);
  for (const el of els) {
    const id = el.getAttribute('id');
    if (id) idCount[id] = (idCount[id] || 0) + 1;
  }

  // allIds tracks every ID that will exist in the final HTML (for collision avoidance)
  const allIds = new Set(Object.keys(idCount));

  function claimId(base) {
    if (!allIds.has(base)) { allIds.add(base); return base; }
    let n = 1;
    while (allIds.has(`${base}-${n}`)) n++;
    const id = `${base}-${n}`;
    allIds.add(id);
    return id;
  }

  // Pass 2a: deduplicate elements that share an existing ID (second+ occurrence gets a new unique id)
  // Pass 2b: assign IDs to elements that have none
  const dupSeen = Object.create(null); // how many times we've already processed each duplicate base

  for (const el of els) {
    if (el.hasAttribute('data-toc-type')) continue; // API markers always have explicit ids

    const existingId = el.getAttribute('id');
    if (existingId) {
      if (idCount[existingId] <= 1) continue; // unique — keep as-is
      // Duplicate: first occurrence keeps original, subsequent get new unique ids
      const n = dupSeen[existingId] || 0;
      dupSeen[existingId] = n + 1;
      if (n === 0) continue; // first occurrence — original id is already in allIds
      let counter = n;
      while (allIds.has(`${existingId}-${counter}`)) counter++;
      const newId = `${existingId}-${counter}`;
      allIds.add(newId);
      el.setAttribute('id', newId);
    } else {
      const text = el.text.replace(/#/g, '').trim();
      if (!text) continue;
      const base = slugify(text);
      if (!base) continue;
      el.setAttribute('id', claimId(base));
    }
  }
}

/**
 * Give every [data-toc-field] element a unique id from its data-toc-text, unless the element has an id,
 * and point the element's [data-toc-field-link] at that id. Every field gets an anchor, listed in the TOC or not.
 * Returns true when the tree changed.
 */
function assignFieldIds(article) {
  const fields = article.querySelectorAll('[data-toc-field]');
  if (!fields.length) return false;
  const taken = new Set(article.querySelectorAll('[id]').map(el => el.getAttribute('id')));
  for (const el of fields) {
    let id = el.getAttribute('id');
    if (!id) {
      const base = (el.getAttribute('data-toc-text') || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (!base) continue;
      id = base;
      for (let n = 1; taken.has(id); n++) id = `${base}-${n}`;
      taken.add(id);
      el.setAttribute('id', id);
    }
    el.querySelector('[data-toc-field-link]')?.setAttribute('href', `#${id}`);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Heading extraction
// ---------------------------------------------------------------------------

/**
 * Extract ordered headings from a parsed HTML root, scoped to the article.
 * Mirrors the rawHeadings extraction logic in the clientToc script.
 */
function extractHeadings(root, articleSelectors, maxDepth, listFields) {
  let article = null;
  for (const sel of articleSelectors) {
    article = root.querySelector(sel);
    if (article) break;
  }
  // Fallback: scan the whole document (noisy but better than nothing)
  if (!article) article = root;

  // which fields the TOC lists: all of them, none, or only those inside [data-toc-fields]
  const fieldSelector = { all: ', [data-toc-field]', none: '', marked: ', [data-toc-fields] [data-toc-field]' }[listFields];
  const els = article.querySelectorAll(`h2, h3, h4, h5, h6, [data-toc-type="api"]${fieldSelector}`)
    .filter(el => !el.closest('[data-toc-ignore]'));

  // Assign IDs to any heading that doesn't have one yet; fields get theirs after, so field ids avoid heading ids
  assignMissingIds(els.filter(el => !el.hasAttribute('data-toc-field')));
  const fieldsChanged = assignFieldIds(article);

  let lastDepth = 2;
  const headings = [];

  for (const el of els) {
    const isApi = el.hasAttribute('data-toc-type');
    const isField = el.hasAttribute('data-toc-field');
    const id = el.getAttribute('id');
    if (!id) continue;

    let depth;
    if (isApi || isField) {
      depth = lastDepth + 1; // nest API anchors and fields as children of their enclosing heading
    } else {
      depth = parseInt(el.tagName[1], 10);
      lastDepth = depth;
    }

    if (depth > maxDepth) continue;

    // Strip the trailing "#" appended by rehype-autolink-headings
    const text = isApi || isField
      ? (el.getAttribute('data-toc-text') || '')
      : el.text.replace(/#/g, '').trim();

    if (!text) continue;

    headings.push({
      id,
      text,
      depth,
      isApi,
      isField,
      method: isApi ? el.getAttribute('data-toc-method') : null,
    });
  }

  return { headings, fieldsChanged };
}

export function resolveSelectors(opts) {
  return opts.articleSelector
    ? (Array.isArray(opts.articleSelector) ? opts.articleSelector : [opts.articleSelector])
    : ['article', 'main'];
}

/**
 * @param {number} maxFields  list every field on pages with at most this many; 0 lists only fields inside [data-toc-fields]
 */
export function processHtml(html, articleSelectors, maxFields = 0) {
  if (!html.includes('data-server-toc')) return null;

  try {
    const root = parse(html);
    const placeholders = root.querySelectorAll('nav[data-server-toc]');
    if (!placeholders.length) return null;

    // Use the first placeholder's maxDepth for heading extraction.
    const maxDepth = parseInt(placeholders[0].getAttribute('data-max-depth') || '4', 10);
    // a page's fields prop overrides the maxFields cutoff
    const override = placeholders[0].getAttribute('data-fields');
    const fieldCount = maxFields > 0 && !override ? root.querySelectorAll('[data-toc-field]').length : 0;
    const listFields = override === 'true' ? 'all'
      : override === 'false' ? 'none'
      : maxFields > 0 && fieldCount <= maxFields ? 'all'
      : 'marked';
    const { headings, fieldsChanged } = extractHeadings(root, articleSelectors, maxDepth, listFields);

    if (!headings.length) {
      // No headings — hide any inline TOC details elements so they don't show empty.
      let changed = fieldsChanged;
      for (const el of root.querySelectorAll('[data-toc-inline]')) {
        el.setAttribute('hidden', '');
        changed = true;
      }
      return changed ? root.toString() : null;
    }

    const minDepth = Math.min(...headings.map(h => h.depth));
    const tocHtml = buildTocHtml(headings, minDepth, maxDepth);

    for (const placeholder of placeholders) {
      placeholder.removeAttribute('data-server-toc');
      placeholder.removeAttribute('data-max-depth');
      placeholder.removeAttribute('data-fields');
      placeholder.set_content(tocHtml);
    }

    return root.toString();
  } catch (err) {
    console.warn(`[astro-toc] Failed to process HTML: ${err.message}`);
    return null;
  }
}

/** Rewrite one built HTML file's TOC in place. */
export function processFile(file, articleSelectors, maxFields = 0) {
  try {
    const html = fs.readFileSync(file, 'utf-8');
    const transformed = processHtml(html, articleSelectors, maxFields);
    if (transformed) fs.writeFileSync(file, transformed, 'utf-8');
  } catch (err) {
    console.warn(`[astro-toc] build:done failed for ${file}: ${err.message}`);
  }
}
