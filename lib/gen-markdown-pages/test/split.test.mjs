/**
 * data-md-split: each child of the marked element gets its own .md file, the page's .md
 * keeps the first data-md-split-inline children and links to the rest.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlToMarkdown } from '../src/convert.mjs';

const html = `<!DOCTYPE html><html><head><title>Changelog</title></head><body><main><article>
  <p>Intro.</p>
  <div data-md-split data-md-split-inline="1">
    <article><h2 id="v-3">Version 3</h2><p data-md-summary>Third summary.</p><p>Third body.</p></article>
    <article><h2 id="v-2">Version 2</h2><p data-md-summary>Second summary.</p><p>Second body.</p></article>
    <article><h2 id="v-1">Version 1</h2><p>First body.</p></article>
    <article><h2>No id</h2><p>Stays inline.</p></article>
  </div>
</article></main></body></html>`;

const opts = { siteUrl: 'https://example.com', mdUrl: '/notes.md' };

test('writes one file per child with an id, titled by the page and the heading', () => {
  const { sections } = htmlToMarkdown(html, opts);
  assert.deepEqual(sections.map((s) => s.mdUrl), ['/notes/v-3.md', '/notes/v-2.md', '/notes/v-1.md']);
  const second = sections[1].markdown;
  assert.match(second, /^# Changelog: Version 2\n/);
  assert.match(second, /Part of \[Changelog\]\(https:\/\/example\.com\/notes\.md\)/);
  assert.match(second, /Second body\./);
  assert.doesNotMatch(second, /## Version 2/);
});

test('keeps the inline children, and links to the rest with their summaries', () => {
  const { markdown } = htmlToMarkdown(html, opts);
  assert.match(markdown, /Third body\./);
  assert.doesNotMatch(markdown, /Second body\./);
  assert.match(markdown, /- \[Version 2\]\(https:\/\/example\.com\/notes\/v-2\.md\): Second summary\./);
  assert.match(markdown, /- \[Version 1\]\(https:\/\/example\.com\/notes\/v-1\.md\)$/m);
});

test('leaves a child without a heading id on the page', () => {
  const { markdown, sections } = htmlToMarkdown(html, opts);
  assert.match(markdown, /Stays inline\./);
  assert.equal(sections.length, 3);
});

test('splits nothing without mdUrl', () => {
  const { markdown, sections } = htmlToMarkdown(html, { siteUrl: 'https://example.com' });
  assert.equal(sections.length, 0);
  assert.match(markdown, /Second body\./);
});

test('data-md-text keeps the text of an element and drops its link', () => {
  const page = `<!DOCTYPE html><html><head><title>Notes</title></head><body><main><article>
    <p><a href="#fix--1" data-md-text>Fix</a></p><p>Fixed the <a href="/docs/login">login</a> loop.</p>
  </article></main></body></html>`;
  const { markdown } = htmlToMarkdown(page, { siteUrl: 'https://example.com' });
  assert.match(markdown, /^Fix$/m);
  assert.doesNotMatch(markdown, /\(#fix--1\)/);
  assert.match(markdown, /\[login\]\(https:\/\/example\.com\/docs\/login\.md\)/);
});
