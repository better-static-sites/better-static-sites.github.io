import { parse } from 'node-html-parser';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const BLOCK_TAGS = new Set(['div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'header', 'figure', 'blockquote', 'ul', 'ol']);

export function createConverter() {
  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    bulletListMarker: '-',
  });
  td.use(gfm);

  // "- item" and "1. item" with one space; Turndown pads the marker to four characters ("*   item")
  td.addRule('listItem', {
    filter: 'li',
    replacement: (content, node) => {
      const parent = node.parentNode;
      let prefix = '- ';
      if (parent.nodeName === 'OL') {
        const start = Number(parent.getAttribute('start') ?? 1);
        prefix = `${start + Array.from(parent.children).indexOf(node)}. `;
      }
      const isParagraph = /\n$/.test(content);
      const body = content.replace(/^\n+|\n+$/g, '') + (isParagraph ? '\n' : '');
      return prefix + body.replace(/\n(?=[^\n])/g, `\n${' '.repeat(prefix.length)}`) + (node.nextSibling ? '\n' : '');
    },
  });

  td.addRule('links', {
    filter: (node) => node.nodeName === 'A' && !!node.getAttribute('href'),
    replacement: (content, node) => {
      const href = node.getAttribute('href');
      if (!href) return content;
      // Derive text from the Turndown-converted content rather than node.textContent.
      // node.textContent loses spacing when adjacent block children like <div> have no
      // whitespace text node between them (e.g. card components mash "TitleDesc" together).
      // Turndown's content already has \n\n between those blocks, so replacing them with
      // spaces gives proper spacing: "Title\n\nDesc" → "Title Desc".
      const text = content
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // unwrap nested link/image text
        .replace(/[`*#_~]/g, '')                    // strip inline markdown markers
        .replace(/\n+/g, ' ')                     // block-children newlines → space
        .trim()
        .replace(/\s+/g, ' ');
      if (!text) return '';
      return `[${text}](${href})`;
    },
  });

  // turndown only lengthens the fence past runs at column 0, but an indented run can also close it
  td.addRule('fencedCodeBlock', {
    filter: (node, options) =>
      options.codeBlockStyle === 'fenced' && node.nodeName === 'PRE' && node.firstChild?.nodeName === 'CODE',
    replacement: (content, node, options) => {
      const language = ((node.firstChild.getAttribute('class') || '').match(/language-(\S+)/) || [])[1] || '';
      const code = node.firstChild.textContent;
      const fenceChar = options.fence.charAt(0);
      const runs = code.match(new RegExp(`^[ \\t]*${fenceChar}{3,}`, 'gm')) || [];
      const fence = fenceChar.repeat(Math.max(2, ...runs.map((run) => run.trim().length)) + 1);
      return `\n\n${fence}${language}\n${code.replace(/\n$/, '')}\n${fence}\n\n`;
    },
  });

  td.addRule('tabLabels', {
    filter: (node) =>
      node.nodeName === 'LABEL' && (node.getAttribute('class') || '').includes('tab-label'),
    replacement: (content) => `\n### ${content.trim()}\n\n`,
  });

  return td;
}

export function transformUrl(url, siteUrl, pages) {
  if (!siteUrl) return url;
  // Absolutize root-relative URLs (but not protocol-relative like //cdn.example.com)
  if (url.startsWith('/') && !url.startsWith('//')) url = siteUrl + url;
  // Leave external links alone
  if (!url.startsWith(`${siteUrl}/`)) return url;
  // .md goes on the path, before any query string or fragment
  const [, pathPart, suffix] = url.match(/^([^?#]*)(.*)$/s);
  const bare = pathPart.replace(/\/$/, '');
  const lastSegment = bare.split('/').pop() || '';
  // Add .md only when the last segment has no file extension
  if (lastSegment.includes('.')) return url;
  // links to pages outside the build, such as another app on the same domain, have no .md
  if (pages && !pages.has(bare.slice(siteUrl.length))) return url;
  return `${bare}.md${suffix}`;
}

/**
 * Convert an HTML page to LLM-friendly markdown.
 *
 * Returns { markdown, title, description } where title and description
 * are extracted from the page's meta tags for use in index files.
 *
 * @param {string} html
 * @param {object} [opts]
 * @param {string} [opts.siteUrl]          Base URL for rewriting internal links (e.g. 'https://example.com')
 * @param {string} [opts.indexUrl]         URL linked in the top preamble (e.g. 'https://example.com/llms.txt')
 * @param {TurndownService} [opts.converter]  Pre-built converter; pass one to avoid re-initializing per call
 * @param {string} [opts.trimTitleSuffix]  Trailing substring to strip from extracted page titles
 *   (e.g. ' | My Site'). Matched exactly and case-sensitively after trimming. Useful when your
 *   HTML `<title>` and `og:title` include a site-name suffix that should not appear in llms.txt
 *   link text or .md headings.
 * @param {string} [opts.docsIndexUrl]  When set, a second blockquote line is appended to the
 *   preamble pointing to the full documentation index (e.g. for blog/article pages).
 * @param {string} [opts.mdUrl]  Root-relative URL of this page's .md file (e.g. '/docs/notes.md').
 *   Required for `data-md-split`: section files are written next to it, at `/docs/notes/{id}.md`.
 * @param {Set<string>} [opts.pages]  Root-relative paths of the built pages, without a trailing slash
 *   (e.g. '/docs/intro'). When set, only links to these pages get `.md`; other same-site links keep their URL.
 *
 * Returns `sections`, one `{ mdUrl, markdown }` per section split out by `data-md-split`.
 */
export function htmlToMarkdown(html, opts = {}) {
  const { siteUrl = '', indexUrl = '', converter, trimTitleSuffix = '', docsIndexUrl = '', mdUrl = '', pages } = opts;
  const td = converter ?? createConverter();
  const root = parse(html);

  const container =
    root.querySelector('article') ??
    root.querySelector('main') ??
    root.querySelector('body');
  if (!container) return { markdown: '', title: '', description: '', sections: [] };

  const rawTitle =
    root.querySelector('meta[name="markdown-title"]')?.getAttribute('content') ||
    root.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
    root.querySelector('title')?.textContent?.trim() ||
    '';
  const title =
    trimTitleSuffix && rawTitle.endsWith(trimTitleSuffix)
      ? rawTitle.slice(0, -trimTitleSuffix.length).trimEnd()
      : rawTitle;
  const description =
    root.querySelector('meta[name="description"]')?.getAttribute('content') || '';

  // Reveal hidden tab panels and markdown-only elements so their content is included
  container.querySelectorAll('.tab-panel, [data-mdonly]').forEach(el => el.classList.remove('hidden'));

  // AgentPrompt (astro-better-code-blocks) → optional title plus a text code block, without the "Prompt" label
  container.querySelectorAll('figure.ccb-prompt').forEach(el => {
    const text = el.querySelector('.ccb-prompt-text')?.textContent.replace(/^\n+|\s+$/g, '') ?? '';
    const title = el.querySelector('.ccb-prompt-title')?.textContent.trim();
    el.replaceWith(parse(`<div>${title ? `<p>${escapeHtml(title)}:</p>` : ''}${text ? `<pre><code class="language-text">${escapeHtml(text)}</code></pre>` : ''}</div>`).firstChild);
  });

  // Swap SSR-rendered mermaid diagrams back to fenced code blocks
  container.querySelectorAll('[data-mermaid-src]').forEach(el => {
    const src = el.getAttribute('data-mermaid-src');
    if (src) {
      const escaped = src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      el.replaceWith(parse(`<pre><code class="language-mermaid">${escaped}</code></pre>`).firstChild);
    }
  });

  // Convert .aside callout divs to blockquotes so Turndown emits "> " prefix.
  // The .aside-title div (icon + type label) is discarded; type is read from the class name.
  // Inject "TYPE: " inline into the first <p> of the content so there's no blank-line gap.
  container.querySelectorAll('.aside').forEach(el => {
    const cls = el.getAttribute('class') || '';
    const match = cls.match(/\baside-(\w+)\b/);
    const type = match ? match[1] : 'note';
    const contentDiv = el.querySelector('.aside-content');
    const inner = contentDiv ? contentDiv.innerHTML : '';
    const label = `<strong>${type.toUpperCase()}:</strong> `;
    const body = /^\s*<p(?:\s[^>]*)?>/i.test(inner)
      ? inner.replace(/^(\s*<p(?:\s[^>]*)?>)/i, `$1${label}`)
      : `<p>${label}</p>${inner}`;
    el.replaceWith(parse(`<blockquote>${body || `<p>${label}</p>`}</blockquote>`).firstChild);
  });

  // Restructure .api-field-row: field name stays as <code>, remaining badges become <ul> bullets.
  container.querySelectorAll('.api-field-row').forEach(row => {
    let nameHtml = '';
    const attrTexts = [];
    for (const child of row.childNodes) {
      if (!child.tagName) continue; // skip text nodes
      const cls = child.getAttribute('class') || '';
      if (cls.includes('api-field-name')) {
        nameHtml = child.outerHTML;
      } else {
        const text = (child.textContent || '').trim();
        if (text) attrTexts.push(text);
      }
    }
    if (!nameHtml) return;
    const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const items = attrTexts.map(t => `<li>${esc(t)}</li>`).join('');
    row.innerHTML = attrTexts.length
      ? `${nameHtml}<ul>${items}</ul>`
      : nameHtml;
  });

  // Collapse the API method/URI bar into a single clean code span using data attributes.
  container.querySelectorAll('[data-toc-type="api"]').forEach(el => {
    const method = el.getAttribute('data-toc-method') || '';
    const path = el.getAttribute('data-toc-text') || '';
    if (method && path) el.replaceWith(parse(`<p><code>${method} ${path}</code></p>`).firstChild);
  });

  // Wrap card-style <a> elements (those with block-level direct children) in a <div>.
  // Turndown treats <a> as inline and strips surrounding blank lines; the <div> wrapper
  // makes Turndown emit \n\n before and after each card, so adjacent cards are separated.
  container.querySelectorAll('a[href]').forEach(el => {
    const hasBlock = el.childNodes.some(n => BLOCK_TAGS.has(n.tagName?.toLowerCase()));
    if (hasBlock) {
      const div = parse('<div></div>').firstChild;
      el.replaceWith(div);
      div.appendChild(el);
    }
  });

  // Rescue accessible text from icon/image elements before stripping SVGs.
  // ARIA pattern: role="img" + aria-label means "this element is an image with this label."
  container.querySelectorAll('[role="img"][aria-label]').forEach(el => {
    const label = el.getAttribute('aria-label');
    if (label) el.replaceWith(label);
  });

  // Keep only the text of elements such as permalink badges, whose links point back into the page itself
  container.querySelectorAll('[data-md-text]').forEach(el => {
    el.replaceWith(parse(`<span>${escapeHtml(el.textContent.trim())}</span>`).firstChild);
  });

  // SVG accessibility: a <title> child element names the SVG for screen readers.
  container.querySelectorAll('svg').forEach(el => {
    if (!el.parentNode) return; // already replaced by [role="img"] pass above
    const titleText = el.querySelector('title')?.textContent?.trim();
    if (titleText) { el.replaceWith(titleText); return; }
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) el.replaceWith(ariaLabel);
    else el.remove();
  });

  container
    .querySelectorAll(
      'script, style, svg, button, nav, footer, aside, ' +
      '.not-prose.hidden, [aria-hidden="true"], .hidden, .sr-only, dialog, noscript, ' +
      '[data-nomd], [data-markdown-ignore]'
    )
    .forEach(el => el.remove());

  const toMarkdown = (fragment) => td
    .turndown(fragment)
    .replace(/\]\(([^)]+)\)/g, (_, url) => `](${transformUrl(url, siteUrl, pages)})`);

  const sections = splitSections(container, { title, mdUrl, siteUrl, toMarkdown });

  const rawHtml = container.innerHTML;
  if (!rawHtml) return { markdown: '', title, description, sections };

  const body = toMarkdown(rawHtml);

  let markdown = '';
  if (title) markdown += `# ${title}\n\n`;
  if (description) markdown += `${description}\n\n`;
  if (indexUrl || docsIndexUrl) {
    if (indexUrl) markdown += `> For the index of this section of the site, see [llms.txt](${indexUrl})\n`;
    if (indexUrl && docsIndexUrl) markdown += `>\n`;
    if (docsIndexUrl) markdown += `> For the complete documentation index, see [llms.txt](${docsIndexUrl})\n`;
    markdown += '\n';
  }
  markdown += body;

  return { markdown, title, description, sections };
}

const escapeHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Move each child of a `data-md-split` element into its own .md file, so a long page
 * such as a changelog has a short .md index. The child's first heading names the file
 * (its `id`) and the file's title. `data-md-split-inline="N"` keeps the first N children
 * in the page's .md as well. A `data-md-summary` element in a child supplies the text
 * after the child's link in the index. A child with no heading id stays in the page.
 */
function splitSections(container, { title, mdUrl, siteUrl, toMarkdown }) {
  const sections = [];
  if (!mdUrl) return sections;
  const base = mdUrl.replace(/\.md$/, '');
  const pageUrl = siteUrl + mdUrl;

  for (const split of container.querySelectorAll('[data-md-split]')) {
    const inline = Number(split.getAttribute('data-md-split-inline') || 0);
    const links = [];
    split.childNodes.filter((n) => n.tagName).forEach((child, i) => {
      const heading = child.querySelector('h1, h2, h3, h4, h5, h6');
      const id = heading?.getAttribute('id') || child.getAttribute('id');
      if (!id) return;
      const sectionTitle = (heading?.textContent || id).trim().replace(/\s+/g, ' ');
      const sectionUrl = `${base}/${id}.md`;

      // the file's h1 names the section, so drop the section's own heading
      const clone = parse(child.outerHTML).firstChild;
      clone.querySelector('h1, h2, h3, h4, h5, h6')?.remove();
      let markdown = `# ${title ? `${title}: ` : ''}${sectionTitle}\n\n`;
      markdown += `> Part of [${title || 'this page'}](${pageUrl}).\n\n`;
      markdown += toMarkdown(clone.innerHTML);
      sections.push({ mdUrl: sectionUrl, markdown });

      if (i < inline) return;
      const summary = child.querySelector('[data-md-summary]')?.textContent?.trim().replace(/\s+/g, ' ');
      links.push(`<li><a href="${sectionUrl}">${escapeHtml(sectionTitle)}</a>${summary ? `: ${escapeHtml(summary)}` : ''}</li>`);
      child.remove();
    });
    if (links.length) split.insertAdjacentHTML('beforeend', `<ul>${links.join('')}</ul>`);
  }
  return sections;
}
