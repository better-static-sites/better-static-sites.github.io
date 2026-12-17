/**
 * Mermaid rendering shared by the unified and Sätteri adapters.
 *
 * IMPORTANT: mermaid must be imported at module-evaluation time — Vite's module
 * runner closes before remark callbacks fire, making dynamic imports impossible
 * inside the plugin body.
 */

import { createRequire } from 'node:module';
import { webcrypto, createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { lightboxHtml, uniqueIds } from 'astro-better-lightbox';

const _require = createRequire(import.meta.url);

const TEXT_NODES = new Set(['text', 'tspan', 'textPath']);
const POSITION_ATTRS = ['x', 'y', 'dx', 'dy'];

// font size in px from the nearest style or font-size attribute; mermaid sets it on <text>
function fontSizeOf(el) {
  for (let node = el; node?.getAttribute; node = node.parentNode) {
    const fromStyle = /font-size:\s*([\d.]+)px/.exec(node.getAttribute('style') || '');
    if (fromStyle) return parseFloat(fromStyle[1]);
    const fromAttr = /^([\d.]+)(px)?$/.exec((node.getAttribute('font-size') || '').trim());
    if (fromAttr) return parseFloat(fromAttr[1]);
  }
  return 16;
}

const hasClass = (node, name) => (node.getAttribute?.('class') || '').split(/\s+/).includes(name);

// mermaid's stylesheet centers `.node .label text`, but svgdom ignores stylesheets when measuring
function inNodeLabel(el) {
  let label = false;
  for (let node = el.parentNode; node?.getAttribute; node = node.parentNode) {
    if (hasClass(node, 'label')) label = true;
    else if (label && hasClass(node, 'node')) return true;
  }
  return false;
}

const anchorOf = (text) => text.getAttribute('text-anchor')
  || /text-anchor:\s*(\w+)/.exec(text.getAttribute('style') || '')?.[1]
  || (inNodeLabel(text) ? 'middle' : 'start');

/** Make `el`'s text measure like the browser draws it; returns a function that undoes the changes. */
function browserTextLayout(el, measure) {
  let root = el;
  while (root.parentNode && TEXT_NODES.has(root.parentNode.nodeName)) root = root.parentNode;
  const nodes = [root, ...(root.querySelectorAll?.('text, tspan, textPath') ?? [])];
  const originals = [];
  const set = (node, attr, value) => {
    originals.push([node, attr, node.getAttribute(attr)]);
    node.setAttribute(attr, value);
  };

  // svgdom parseFloats "1.1em" line offsets to 1.1px, so multi-line labels measure one line tall
  for (const node of nodes) {
    for (const attr of POSITION_ATTRS) {
      const value = node.getAttribute?.(attr);
      if (!value || !value.includes('em')) continue;
      const size = fontSizeOf(node);
      set(node, attr, value.trim().split(/[\s,]+/).map(part =>
        part.endsWith('em') ? String(parseFloat(part) * size) : part
      ).join(' '));
    }
  }

  // browsers anchor each line as a whole but svgdom anchors each word's tspan, so place lines by hand
  for (const text of nodes.filter(node => node.nodeName === 'text')) {
    const anchor = anchorOf(text);
    if (anchor !== 'middle' && anchor !== 'end') continue;
    for (const node of [text, ...text.querySelectorAll('tspan')]) {
      if (node.getAttribute('text-anchor')) set(node, 'text-anchor', 'start');
      const style = node.getAttribute('style') || '';
      if (/text-anchor/.test(style)) set(node, 'style', style.replace(/text-anchor:\s*\w+;?/, ''));
    }
    const rows = [...text.childNodes].filter(node => node.nodeName === 'tspan' && node.getAttribute('x') !== null);
    for (const row of rows.length ? rows : [text]) {
      const x = parseFloat(row.getAttribute('x')) || 0;
      const { width } = measure.call(row);
      set(row, 'x', String(x - (anchor === 'middle' ? width / 2 : width)));
    }
  }

  return () => {
    for (const [node, attr, value] of originals.reverse()) {
      if (value === null) node.removeAttribute(attr); else node.setAttribute(attr, value);
    }
  };
}

// DOM Level 3 compareDocumentPosition, for the tree order checks d3 makes
function compareDocumentPosition(other) {
  if (other === this) return 0;
  const chain = (node) => { const nodes = []; for (; node; node = node.parentNode) nodes.unshift(node); return nodes; };
  const a = chain(this), b = chain(other);
  if (a[0] !== b[0]) return 1 | 32; // disconnected | implementation-specific
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (i === a.length) return 4 | 16; // other is a descendant: following | contained by
  if (i === b.length) return 2 | 8; // other is an ancestor: preceding | contains
  const siblings = [...a[i - 1].childNodes];
  return siblings.indexOf(b[i]) > siblings.indexOf(a[i]) ? 4 : 2;
}

function setupSvgdom() {
  let createSVGWindow;
  try { ({ createSVGWindow } = _require('svgdom')); } catch { return null; }

  const win = createSVGWindow();
  const doc = win.document;

  // svgdom creates SVG documents with no <body>; mermaid's d3 needs select("body").
  const body = doc.createElement('body');
  doc.documentElement.appendChild(body);
  Object.defineProperty(doc, 'body', { get: () => body, configurable: true });
  // cytoscape (mindmap, architecture) adds a stylesheet to <head>
  const head = doc.createElement('head');
  doc.documentElement.insertBefore(head, body);
  Object.defineProperty(doc, 'head', { get: () => head, configurable: true });

  const nodeProto = win.Node?.prototype;
  if (nodeProto) {
    // gantt reads the container width from parentElement
    if (!('parentElement' in nodeProto)) {
      Object.defineProperty(nodeProto, 'parentElement', {
        get() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; },
        configurable: true,
      });
    }
    // d3's selection.order() (sankey) sorts nodes by document position
    if (!nodeProto.compareDocumentPosition) nodeProto.compareDocumentPosition = compareDocumentPosition;
    // browser nodes stringify to {}; svgdom's enumerable ownerDocument makes block diagrams' JSON.stringify throw
    nodeProto.toJSON = () => ({});
  }

  class CSSStyleSheet {
    constructor() { this.cssRules = []; }
    insertRule(rule) { this.cssRules.push({ cssText: rule }); }
  }

  // svgdom only implements SVG element geometry; mermaid calls this on HTML elements
  // to measure label text. Return a plausible box based on character count.
  if (win.HTMLElement) {
    win.HTMLElement.prototype.getBoundingClientRect = function () {
      const w = Math.max(50, (this.textContent || '').length * 8);
      return { width: w, height: 24, top: 0, left: 0, right: w, bottom: 24, x: 0, y: 0 };
    };
  }

  // svgdom's getBBox differs from a browser's in ways that break mermaid label layout
  const graphicsProto = win.SVGGraphicsElement?.prototype;
  if (graphicsProto?.getBBox) {
    const svgdomGetBBox = graphicsProto.getBBox;
    graphicsProto.getBBox = function () {
      const restore = browserTextLayout(this, svgdomGetBBox);
      try {
        const { x, y, width, height } = svgdomGetBBox.call(this);
        // shapes center text with (bbox.x - (bbox.left ?? 0)), which needs left/top absent like a browser rect
        return { x, y, width, height };
      } finally {
        restore();
      }
    };
  }

  win.location = new URL('http://localhost/');
  win.crypto = webcrypto;
  win.CSSStyleSheet = CSSStyleSheet;
  win.addEventListener    = () => {};
  win.removeEventListener = () => {};
  win.dispatchEvent       = () => false;
  // every property reads as empty; treemap calls getPropertyValue
  win.getComputedStyle    = () => new Proxy({}, { get: (_, key) => key === 'getPropertyValue' ? () => '' : '' });
  // C4 limits diagram width to the screen
  win.screen = { width: 1920, height: 1080, availWidth: 1920, availHeight: 1080 };
  win.MutationObserver = class { observe(){} disconnect(){} takeRecords(){ return []; } };
  win.ResizeObserver   = class { observe(){} disconnect(){} };

  globalThis.window        = win;
  globalThis.document      = doc;
  globalThis.CSSStyleSheet = CSSStyleSheet;
  globalThis.screen        = win.screen;
  for (const k of ['SVGElement', 'HTMLElement', 'Element', 'Node', 'DocumentFragment', 'Event']) {
    if (win[k]) globalThis[k] = win[k];
  }

  return { win, doc };
}

const MERMAID_VERSION = mermaidVersion();

let alphaWarned = false;
function warnAlphaOnce() {
  if (alphaWarned) return;
  alphaWarned = true;
  console.warn(`[astro-mermaid-ssr] Rendering with mermaid ${MERMAID_VERSION}. Mermaid v13 is an alpha: output, theming, and APIs can change between builds, so don't ship it to production.`);
}
// mermaid 13 renders without a DOM, so it skips svgdom and its global shims
const NATIVE = parseInt(MERMAID_VERSION, 10) >= 13;
const domReady = NATIVE ? {} : setupSvgdom();

// Import mermaid at module-evaluation time — see file header.
const _mermaidImport = domReady
  ? import('mermaid').then(m => m.default).catch(err => {
      console.warn(`[astro-mermaid-ssr] Failed to import mermaid: ${err.message}`);
      return null;
    })
  : Promise.resolve(null);

// bump when cached entries change shape, so old ones miss (2: bare post-processed SVG, 3: svgdom text measurement fixes)
const CACHE_FORMAT = 3;

// read package.json from disk, because mermaid 13's exports map hides it from require
function mermaidVersion() {
  for (const dir of _require.resolve.paths('mermaid') ?? []) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, 'mermaid', 'package.json'), 'utf-8')).version; } catch { /* next */ }
  }
  return 'unknown';
}

const sha = (s) => createHash('sha256').update(s).digest('hex');

// tags people put in labels for line breaks and inline formatting
const LABEL_TAGS = ['a', 'b', 'big', 'br', 'code', 'del', 'div', 'em', 'font', 'hr', 'i', 'img', 'mark', 'p', 's', 'small', 'span', 'strong', 'sub', 'sup', 'u'];
const LABEL_TAG = new RegExp(`</?(?:${LABEL_TAGS.join('|')})(?:\\s[^<>]*)?/?>`, 'i');

// cytoscape lays these out and needs a canvas, which svgdom doesn't have
const UNSUPPORTED = new Set(['mindmap', 'architecture-beta']);

/** Diagram keyword from the first line after front matter and %% lines, such as `flowchart`. */
export function diagramType(source) {
  const body = source.replace(/^\s*---\n[\s\S]*?\n---/, '').replace(/^\s*%%.*$/gm, '');
  return /^\s*([\w-]+)/.exec(body)?.[1] ?? 'unknown';
}

/**
 * First common HTML tag in a diagram, such as `<br/>`, or null. With htmlLabels
 * off, svgdom renders a label that contains HTML with no text, in every diagram
 * type except sequence diagrams.
 */
export function htmlTagInLabel(source) {
  if (diagramType(source) === 'sequenceDiagram') return null;
  return source.replace(/^\s*%%.*$/gm, '').match(LABEL_TAG)?.[0] ?? null;
}

/**
 * Markup inside the `<div class="mermaid">` wrapper: the SVG alone, or with
 * `lightbox`, the SVG plus a dialog that shows an enlarged copy.
 */
export function diagramHtml(svg, { lightbox = false, title = '', id } = {}) {
  svg = nameSvg(svg, title);
  if (!lightbox) return svg;
  // the copy may grow past the diagram's natural width, up to --abl-lightbox-max-zoom
  const zoom = uniqueIds(svg, '-zoom').replace(/^(<svg\b[^>]*?)max-width:\s*([\d.]+)px/,
    '$1max-width: calc($2px * var(--abl-lightbox-max-zoom, 2.5))');
  return lightboxHtml(svg, { label: title || 'Diagram', zoom, id: id && `${id}-lightbox` });
}

/**
 * Give a `role="img"` SVG an accessible name when mermaid left it without one
 * (no accTitle): the block's `title`, or the diagram type, such as "flowchart".
 */
export function nameSvg(svg, title = '') {
  const open = /^<svg\b[^>]*>/.exec(svg)?.[0];
  if (!open || !/\brole="img"/.test(open) || /\saria-label(ledby)?=/.test(open)) return svg;
  const type = /\baria-roledescription="([^"]*)"/.exec(open)?.[1];
  const name = (title || (type && `${type} diagram`) || 'Diagram').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return svg.replace(open, open.replace(/^<svg\b/, `<svg aria-label="${name}"`));
}

/** SVG id for the diagram at `index` in its document: stable across builds, unique within a page. */
export function diagramId(source, index) {
  return `mermaid-ssr-${index}-${sha(source).slice(0, 6)}`;
}

/** Wrap rendered SVG in the `<div class="mermaid">` the plugins emit as HTML. */
export function wrap(source, svg, opts) {
  // &#10; keeps indentation intact through MDX raw parsing, which strips it after literal newlines
  const escapedSrc = source.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');
  return `<div class="mermaid" data-processed="true" data-mermaid-src="${escapedSrc}">\n${diagramHtml(svg, opts)}\n</div>`;
}

/** Undo the mermaid output quirks we can't fix through config. */
function postProcess(svg) {
  // `style X fill:#color` directives inject `fill:color !important` on cluster
  // background rects, blocking CSS theme overrides. Strip the !important and stash
  // the color in data-fill-color so CSS can override per theme.
  // Skip rects with a class attribute — those are node rects with intentional colors.
  svg = svg.replace(
    /(<rect\b[^>]*)\bstyle="fill:(#[0-9a-fA-F]{3,6})\s*!important([^"]*)"/g,
    (match, prefix, color, rest) => {
      if (/\bclass=/.test(prefix)) return match;
      return `${prefix}data-fill-color="${color.toLowerCase()}" style="fill:${color}${rest}"`;
    }
  );

  return svg;
}

/**
 * Create a renderer for one plugin instance.
 *
 * `render(source, index, where)` resolves to the post-processed SVG markup, or
 * null when the diagram fails (callers leave the code block as-is). `index` is
 * the diagram's position in its document; with the source hash it forms the SVG
 * id, so output is stable across builds and unique within a page. `where` names
 * the document in warnings.
 *
 * Rendered SVG is cached in memory and, unless `cache` is false, on disk under
 * `cacheDir`, keyed by mermaid version, options, id, and source.
 */
export function createRenderer({
  theme = 'default',
  securityLevel = 'loose',
  cache = true,
  cacheDir = path.join(process.cwd(), 'node_modules', '.cache', 'astro-better-mermaid'),
  experimentalV13 = false,
} = {}) {
  if (NATIVE && !experimentalV13) {
    throw new Error(`[astro-mermaid-ssr] mermaid ${MERMAID_VERSION} is installed, but Mermaid v13 is an alpha that isn't ready for production. To render with it anyway, pass experimentalV13: true. To keep the stable renderer, install mermaid 11: npm install mermaid@^11`);
  }
  if (NATIVE) warnAlphaOnce();

  const mermaidReady = _mermaidImport.then(mermaid => {
    if (!mermaid) return null;
    // v13 dropped securityLevel and htmlLabels, and warns on each render when they're set
    mermaid.initialize(NATIVE ? { startOnLoad: false, theme } : {
      startOnLoad: false,
      theme,
      securityLevel,
      htmlLabels: false, // svgdom loses innerHTML inside <foreignObject>; use SVG text
    });
    return mermaid;
  });

  const memo = new Map();
  const version = MERMAID_VERSION;

  // mermaid keeps render state on the shared window, so renders must not overlap
  let queue = Promise.resolve();

  async function renderUncached(source, id, name) {
    const mermaid = await mermaidReady;
    if (!mermaid) return null;
    try {
      const { svg, warnings = [] } = await mermaid.render(id, source);
      for (const w of warnings) console.warn(`${name}: ${w.message}`);
      return postProcess(svg);
    } catch (err) {
      // parse errors point at the line in a few lines of context
      const detail = String(err?.message ?? err).split('\n').slice(0, 4).join('\n  ');
      console.warn(`${name} failed to render, so the page shows the source instead.\n  ${detail}`);
      return null;
    }
  }

  return function render(source, index, where) {
    const type = diagramType(source);
    const name = `[astro-mermaid-ssr] ${where ? `${where}: ` : ''}${type} diagram ${index + 1}`;
    if (!NATIVE && UNSUPPORTED.has(type)) {
      console.warn(`${name} was skipped, because ${type} diagrams need a canvas that svgdom doesn't provide. The page shows the source instead.`);
      return Promise.resolve(null);
    }
    const tag = NATIVE ? null : htmlTagInLabel(source);
    if (tag) {
      console.warn(`${name} contains ${tag}, so the label renders with no text. For a line break, use a markdown string with a real newline: A["\`line one\n  line two\`"]`);
    }
    const id = diagramId(source, index);
    const key = sha(JSON.stringify([CACHE_FORMAT, version, theme, securityLevel, id, source]));
    if (memo.has(key)) return memo.get(key);

    const file = cache ? path.join(cacheDir, `${key}.svg`) : null;
    const result = queue.then(async () => {
      if (file) {
        try { return fs.readFileSync(file, 'utf-8'); } catch { /* miss */ }
      }
      const svg = await renderUncached(source, id, name);
      if (svg && file) {
        try {
          fs.mkdirSync(cacheDir, { recursive: true });
          // tmp + rename so concurrent builds never read a partial entry
          const tmp = `${file}.${process.pid}.tmp`;
          fs.writeFileSync(tmp, svg, 'utf-8');
          fs.renameSync(tmp, file);
        } catch { /* cache is best-effort */ }
      }
      return svg;
    });
    queue = result.catch(() => {});
    // failures aren't memoized, so a later build retries them
    memo.set(key, result);
    result.then(svg => { if (!svg) memo.delete(key); }, () => memo.delete(key));
    return result;
  };
}

/** Title from `title="..."` code block meta, or an empty string. */
export function metaTitle(meta) {
  return (meta || '').match(/title=["'](.*?)["']/)?.[1] ?? '';
}

/** Title paragraph that mermaidTitleFix emits below a diagram, or null. */
export function titleNode(meta) {
  const title = metaTitle(meta);
  if (!title) return null;
  return {
    type: 'paragraph',
    data: {
      hName: 'p',
      hProperties: { 'data-title-bottom': title },
    },
    children: [{ type: 'text', value: title }],
  };
}
