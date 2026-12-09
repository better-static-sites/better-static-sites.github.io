/**
 * Code block logic shared by the unified and satteri adapters.
 *
 * Nothing here walks a tree. Each adapter finds the `pre > code` nodes its own
 * way and hands the language, meta string, and text to `buildCodeBlock`, which
 * returns the replacement hast node.
 */

import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { removePosition } from 'unist-util-remove-position';
import { runHighlighterWithAstro } from '@astrojs/prism/dist/highlighter';
import Prism from 'prismjs';
import 'prismjs/components/prism-markup.js';
import 'prismjs/components/prism-javascript.js';
import 'prismjs/components/prism-bash.js';
import 'prismjs/components/prism-shell-session.js';
import 'prismjs/components/prism-typescript.js';
import 'prismjs/components/prism-yaml.js';
import 'prismjs/components/prism-markdown.js';
import 'prismjs/components/prism-css.js';
import 'prismjs/components/prism-json.js';
import 'prismjs/components/prism-jsx.js';

export const DEFAULT_EXCLUDE = ['mermaid'];

/** Parse "1,3-5,-2,9-" -> 1-based [start, end] pairs; an open start means line 1, an open end the last line */
function parseRanges(spec) {
  const ranges = [];
  if (!spec) return ranges;
  for (const part of spec.split(',')) {
    const m = part.trim().match(/^(\d*)(-?)(\d*)$/);
    if (!m || (!m[1] && !m[3])) continue;
    const start = m[1] ? parseInt(m[1], 10) : 1;
    const end = m[3] ? parseInt(m[3], 10) : m[2] ? Infinity : start;
    ranges.push([start, end]);
  }
  return ranges;
}

function inRanges(ranges, line) {
  return ranges.some(([start, end]) => line >= start && line <= end);
}

function parseMeta(meta) {
  if (!meta) return { highlight: [], collapse: [], diff: false, title: null, escape: false };
  const hMatch = meta.match(/\{([^}]+)\}/);
  const cMatch = meta.match(/\[([^\]]+)\]/);
  const tMatch = meta.match(/title="([^"]+)"/);
  return {
    highlight: parseRanges(hMatch?.[1]),
    collapse: parseRanges(cMatch?.[1]),
    diff: /\bdiff\b/.test(meta),
    title: tMatch?.[1] ?? null,
    escape: /\bescape\b/.test(meta),
  };
}


/**
 * Split hast nodes on newlines, one array of children per line.
 * Recurses into element children so Prism tokens that span multiple lines
 * (e.g. multi-line HTML attribute lists) are split per line rather than
 * placed wholesale on the first line with the rest lost.
 */
function splitNodes(nodes) {
  const segs = [[]];
  for (const node of nodes) {
    if (node.type === 'text') {
      const parts = node.value.split('\n');
      for (let i = 0; i < parts.length; i++) {
        if (i > 0) segs.push([]);
        if (parts[i]) segs[segs.length - 1].push({ type: 'text', value: parts[i] });
      }
    } else if (node.type === 'element' && node.children?.length) {
      const inner = splitNodes(node.children);
      for (let i = 0; i < inner.length; i++) {
        if (i > 0) segs.push([]);
        if (inner[i].length) segs[segs.length - 1].push({ ...node, children: inner[i] });
      }
    } else {
      segs[segs.length - 1].push(node);
    }
  }
  return segs;
}

function splitIntoLines(children) {
  const segs = splitNodes(children);
  // drop trailing empty segment (code blocks typically end with \n)
  if (segs.length && segs[segs.length - 1].length === 0) segs.pop();
  return segs;
}

function getLineText(lineChildren) {
  let text = '';
  const walk = (nodes) => {
    for (const n of nodes) {
      if (n.type === 'text') text += n.value;
      else if (n.children) walk(n.children);
    }
  };
  walk(lineChildren);
  return text;
}

function buildLineNodes(rawLines, highlight, collapse, diff) {
  const nodes = [];
  let collapseStart = null;

  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const lineChildren = rawLines[i];
    const isHighlighted = inRanges(highlight, lineNum);
    const isCollapsed = inRanges(collapse, lineNum);

    const classes = ['line'];
    if (isHighlighted) classes.push('line-highlighted');
    if (isCollapsed) classes.push('line-collapsed');
    // marks the end of a run so CSS can draw its bottom border without :has(~), which is quadratic
    if (isCollapsed && (lineNum === rawLines.length || !inRanges(collapse, lineNum + 1))) classes.push('line-collapsed-last');

    if (diff) {
      const text = getLineText(lineChildren);
      if (/^[+]/.test(text)) classes.push('diff-inserted');
      else if (/^[-]/.test(text)) classes.push('diff-deleted');
    }

    if (isCollapsed && collapseStart === null) {
      collapseStart = lineNum;
      let count = 0;
      for (let j = lineNum; j <= rawLines.length && inRanges(collapse, j); j++) count++;
      nodes.push({
        type: 'element',
        tagName: 'button',
        properties: { type: 'button', className: ['line', 'line-collapse-toggle'], ariaExpanded: 'false', dataCount: String(count) },
        children: [{ type: 'text', value: `${count} hidden line${count === 1 ? '' : 's'}` }],
      });
    }
    if (!isCollapsed) collapseStart = null;

    nodes.push({
      type: 'element',
      tagName: 'span',
      properties: { className: classes },
      children: lineChildren,
    });
  }

  return nodes;
}

/** Add data-no-copy to shell-symbol.important tokens, and the space after them, so the copy button skips both */
function markShellPrompts(nodes) {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (
      n.type === 'element' &&
      Array.isArray(n.properties?.className) &&
      n.properties.className.includes('shell-symbol')
    ) {
      n.properties['data-no-copy'] = '';
      const next = nodes[i + 1];
      const space = next?.type === 'text' ? next.value.match(/^[ \t]+/)?.[0] : undefined;
      if (space) {
        // still rendered, just not copied
        const rest = next.value.slice(space.length);
        const marked = { type: 'element', tagName: 'span', properties: { 'data-no-copy': '' }, children: [{ type: 'text', value: space }] };
        nodes.splice(i + 1, 1, marked, ...(rest ? [{ type: 'text', value: rest }] : []));
        i++;
      }
    }
    if (n.children?.length) markShellPrompts(n.children);
  }
}

/** markShellPrompts for Prism HTML strings, for components that highlight outside the rehype pipeline */
export function markShellPromptsHtml(html) {
  return html.replace(
    /<span class="token shell-symbol important">([^<]*)<\/span>([ \t]*)/g,
    (_, symbol, space) => `<span class="token shell-symbol important" data-no-copy="">${symbol}</span>` +
      (space ? `<span data-no-copy="">${space}</span>` : '')
  );
}

// Prism component names for common aliases (sh→bash, ts→typescript, etc.)
const LANG_ALIASES = { sh: 'bash', zsh: 'bash', ts: 'typescript', md: 'markdown', mdx: 'jsx', astro: 'jsx' };

/** Read the `language-*` class off a `code` element, or 'plaintext'. */
export function getLanguage(codeNode) {
  const classList = codeNode.properties?.className ?? [];
  const classes = Array.isArray(classList) ? classList : [classList];
  const langClass = classes.find(c => typeof c === 'string' && c.startsWith('language-'));
  return langClass?.slice('language-'.length) ?? 'plaintext';
}

/** Meta string of a `code` element, wherever the pipeline put it. */
export function getMeta(codeNode) {
  return codeNode.data?.meta ?? codeNode.properties?.metastring ?? '';
}

/**
 * Build the hast node that replaces a `pre` block.
 *
 * @param {{ language: string, meta: string, code: string }} block
 * @param {{ copyButton?: boolean, titlePosition?: 'top' | 'bottom' }} [opts]
 */
export async function buildCodeBlock({ language, meta, code }, opts) {
  return buildFromOptions(language, code, parseMeta(meta), opts);
}

async function buildFromOptions(language, code, { highlight, collapse, diff, title, escape }, { copyButton = true, titlePosition = 'top' } = {}) {

  let resultNode;

  if (escape) {
    // Highlight with JSX grammar. Prism HTML-escapes < and > within token
    // spans, so component tags like <Tabs> display as literal text instead
    // of rendering. data-language preserves the declared language label.
    const { html, classLanguage } = await runHighlighterWithAstro('jsx', code);
    // tabindex lets keyboard users scroll wide code (WCAG 2.1.1)
    const fragment = fromHtml(
      `<pre class="${classLanguage}" data-language="${language}" tabindex="0"><code class="${classLanguage}">${html}</code></pre>`,
      { fragment: true }
    );
    removePosition(fragment, { force: true });
    resultNode = fragment.children[0];
  } else {
    const prismLang = LANG_ALIASES[language] ?? language;
    const { html, classLanguage } = await runHighlighterWithAstro(prismLang, code);

    const fragment = fromHtml(
      `<pre class="${classLanguage}" data-language="${language}" tabindex="0"><code class="${classLanguage}">${html}</code></pre>`,
      { fragment: true }
    );
    removePosition(fragment, { force: true });
    const newPre = fragment.children[0];
    const newCode = newPre.children[0];

    if (highlight.length > 0 || collapse.length > 0 || diff) {
      const rawLines = splitIntoLines(newCode.children);
      newCode.children = buildLineNodes(rawLines, highlight, collapse, diff);
      newPre.properties['data-has-line-meta'] = 'true';
    }

    if (language === 'shell-session') {
      markShellPrompts(newCode.children);
    }

    resultNode = newPre;
  }

  // Build the replacement node: optionally wrap with copy button, then title
  if (copyButton) {
    resultNode = {
      type: 'element',
      tagName: 'div',
      properties: { className: ['ccb-wrapper'] },
      children: [
        resultNode,
        { type: 'element', tagName: 'copy-code-button', properties: {}, children: [] },
      ],
    };
  }

  if (title) {
    const figcaption = {
      type: 'element',
      tagName: 'figcaption',
      properties: { className: ['code-title'] },
      children: [{ type: 'text', value: title }],
    };
    resultNode = {
      type: 'element',
      tagName: 'figure',
      properties: { className: ['code-figure'] },
      children: titlePosition === 'bottom'
        ? [resultNode, figcaption]
        : [figcaption, resultNode],
    };
  }

  return resultNode;
}

/**
 * HTML for the same block a fence builds, for components that render code outside the
 * markdown pipeline. Takes each meta option directly, so a title needs no quoting.
 *
 * @param {{ language: string, code: string, highlight?: string, collapse?: string, diff?: boolean, title?: string }} block
 *   `highlight` and `collapse` take the range syntax inside a fence's `{}` and `[]`, such as `2,4-6`.
 * @param {{ copyButton?: boolean, titlePosition?: 'top' | 'bottom' }} [opts]
 */
export async function buildCodeBlockHtml({ language, code, highlight, collapse, diff = false, title }, opts) {
  const options = { highlight: parseRanges(highlight), collapse: parseRanges(collapse), diff, title: title ?? null, escape: false };
  return toHtml(await buildFromOptions(language, code, options, opts));
}

// Scan one line of shell. Returns the quote still open at the end of the line, whether the
// line ends with a continuation (\, &&, ||, |), and any heredoc it starts.
function scanShellLine(line, quote) {
  let code = '';
  let heredoc = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote === "'") { if (c === "'") quote = null; continue; }
    if (quote === '"') {
      if (c === '\\') i++;
      else if (c === '"') quote = null;
      continue;
    }
    if (c === '\\') { code += line.slice(i, i + 2); i++; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    // a comment ends the line's code
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) break;
    if (c === '<' && line[i + 1] === '<' && line[i + 2] !== '<') {
      const m = line.slice(i).match(/^<<(-?)\s*(['"]?)([A-Za-z_]\w*)\2/);
      if (m) heredoc = { tag: m[3], stripTabs: m[1] === '-' };
    }
    code += c;
  }
  const tail = code.trimEnd();
  // an odd run of trailing backslashes escapes the newline; an even run is literal backslashes
  const trailingBackslashes = tail.match(/\\*$/)[0].length;
  const continues = !quote && (trailingBackslashes % 2 === 1 || /(&&|\|\||\|)$/.test(tail));
  return { quote, continues, heredoc };
}

/**
 * Prepend `prompt` to each shell-session command so Prism's shell-session grammar
 * can tokenize it. Lines that continue a command get no prompt: after a trailing
 * \, &&, ||, or |, inside a multi-line quoted string, and inside a heredoc.
 * Blocks that already contain a `$ ` prompt are left as written.
 */
export function addShellPrompts(value, prompt = '$ ') {
  const lines = value.split('\n');
  if (lines.some(line => /^\$( |$)/.test(line))) return value;

  let quote = null;
  let continued = false;
  let heredoc = null;

  return lines.map(line => {
    if (heredoc) {
      if ((heredoc.stripTabs ? line.replace(/^\t+/, '') : line) === heredoc.tag) heredoc = null;
      return line;
    }
    // blank lines end a command, except inside a quoted string
    if (!line.trim() && !quote) {
      continued = false;
      return line;
    }

    const isContinuation = continued || quote !== null;
    const scan = scanShellLine(line, quote);
    quote = scan.quote;
    continued = scan.continues;
    if (scan.heredoc && !quote) heredoc = scan.heredoc;

    if (isContinuation) return line;
    if (line.startsWith('# ')) return line;
    return prompt + line;
  }).join('\n');
}
