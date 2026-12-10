/**
 * Same-site links in a build: links to built pages get .md, including pages
 * another instance converts, and links to pages outside the build keep their URL.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import genMarkdownPages from '../index.mjs';

const page = (title, body = '') =>
  `<!DOCTYPE html><html><head><title>${title}</title></head><body><main><h1>${title}</h1>${body}</main></body></html>`;

test('build: .md links only for built pages', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmp-links-'));
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write('docs/index.html', page('Docs'));
  write('docs/guides/index.html', page('Guides'));
  write('blog/post.html', page('Post'));
  write('docs/a.html', page('A', [
    '<a href="/docs/">Docs</a>',
    '<a href="/docs/guides/?tab=b#x">Guides</a>',
    '<a href="/blog/post">Post</a>',
    '<a href="/contact">Contact</a>',
    '<a href="/pricing?step=plan">Pricing</a>',
  ].join(' ')));

  const integration = genMarkdownPages({ llmsTxt: false, pageFilter: (u) => u.startsWith('/docs') });
  integration.hooks['astro:config:done']({ config: { site: 'https://example.com' } });
  await integration.hooks['astro:build:done']({ dir: pathToFileURL(dir + '/'), logger: { info() {} } });

  const md = fs.readFileSync(path.join(dir, 'docs/a.md'), 'utf-8');
  assert.match(md, /\[Docs\]\(https:\/\/example\.com\/docs\.md\)/);
  assert.match(md, /\[Guides\]\(https:\/\/example\.com\/docs\/guides\.md\?tab=b#x\)/);
  // blog/post.html is built, even though this instance's pageFilter skips it
  assert.match(md, /\[Post\]\(https:\/\/example\.com\/blog\/post\.md\)/);
  assert.match(md, /\[Contact\]\(https:\/\/example\.com\/contact\)/);
  assert.match(md, /\[Pricing\]\(https:\/\/example\.com\/pricing\?step=plan\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});
