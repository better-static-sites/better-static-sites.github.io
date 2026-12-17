import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { fromHtml } from 'hast-util-from-html';
import { toText } from 'hast-util-to-text';
import { createRenderer } from './render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
let r, AgentPrompt;

before(async () => {
  r = await createRenderer(root);
  AgentPrompt = await r.load(root + 'AgentPrompt.astro');
});
after(() => r.close());

const render = (props) => r.render(AgentPrompt, { props });
// textContent of the copy source, which is what the copy button writes to the clipboard
const copied = (html) => {
  let found;
  const walk = (node) => {
    if (node.properties?.dataCcbCopy !== undefined) found ??= node;
    node.children?.forEach(walk);
  };
  walk(fromHtml(html, { fragment: true }));
  return toText(found, { whitespace: 'pre' });
};

test('renders a labeled figure with a copy button and the copy source', async () => {
  const html = await render({ prompt: 'Add login to my app.' });
  assert.match(html, /^<figure class="ccb-prompt ccb-wrapper not-prose">/);
  assert.match(html, /<figcaption class="ccb-prompt-header">.*<span class="ccb-prompt-label">Prompt<\/span><\/figcaption>/s);
  assert.match(html, /<copy-code-button label="Copy prompt"><\/copy-code-button>/);
  assert.match(html, /<div class="ccb-prompt-text" data-ccb-copy>Add login to my app\.<\/div><\/figure>$/);
});

test('title shows in the header and names the copy button', async () => {
  const html = await render({ prompt: 'x', title: 'Set up "SSO"' });
  // the space keeps the figure's accessible name from reading "PromptSet up"
  assert.match(html, /Prompt<\/span> <span class="ccb-prompt-title">Set up &quot;SSO&quot;<\/span>/);
  assert.match(html, /label="Copy prompt: Set up &quot;SSO&quot;"/);
});

test('keeps line breaks and inner whitespace exactly', async () => {
  const prompt = 'First line.\n\n  - indented item\nLast line with  two spaces.';
  assert.equal(copied(await render({ prompt })), prompt);
});

test('trims surrounding blank lines and common indentation from template literals', async () => {
  const prompt = '\n    Line one.\n\n      Nested line.\n    Line two.\n  ';
  assert.equal(copied(await render({ prompt })), 'Line one.\n\n  Nested line.\nLine two.');
});

test('escapes markup in the prompt', async () => {
  const html = await render({ prompt: 'Use <Details> & `code`' });
  assert.match(html, /data-ccb-copy>Use &lt;Details&gt; &amp; `code`<\/div>/);
  assert.equal(copied(html), 'Use <Details> & `code`');
});

test('passes class and other attributes to the figure', async () => {
  const html = await render({ prompt: 'x', class: 'mine', id: 'setup' });
  assert.match(html, /^<figure class="ccb-prompt ccb-wrapper not-prose mine" id="setup">/);
});

test('copyButton="field" puts the button inside the field, after the copy source', async () => {
  const html = await render({ prompt: 'Add login.', copyButton: 'field' });
  assert.match(html, /<\/figcaption><div class="ccb-prompt-field"><div class="ccb-prompt-text" data-ccb-copy>Add login\.<\/div><copy-code-button label="Copy prompt"><\/copy-code-button><\/div><\/figure>$/);
  assert.equal(copied(html), 'Add login.');
});
