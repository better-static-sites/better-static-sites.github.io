import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRenderer } from './render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
let r, Details;

before(async () => {
  r = await createRenderer(root);
  Details = await r.load(root + 'Details.astro');
});
after(() => r.close());

test('renders exactly as before without a preview', async () => {
  // fixture rendered from the 0.2.0 component
  const expected = fs.readFileSync(new URL('./fixtures/no-preview.html', import.meta.url), 'utf8');
  const out = [
    await r.render(Details, { props: { title: 'Plain title' }, slots: { default: 'Body' } }),
    await r.render(Details, { props: { open: true, class: 'extra', id: 'x' }, slots: { title: '<code>Slot</code> title', default: 'Body' } }),
  ].join('\n') + '\n';
  assert.equal(out, expected);
});

test('preview prop renders inside the summary as its description', async () => {
  const html = await r.render(Details, { props: { title: 'Title', preview: 'A longer <preview>' }, slots: { default: 'Body' } });
  assert.match(html, /<details class="abt-details abt-details-has-preview">/);
  assert.match(html, /<summary class="abt-details-summary" aria-labelledby="abt-details-title-1" aria-describedby="abt-details-preview-1">/);
  assert.match(html, /<span class="abt-details-title" id="abt-details-title-1">Title<\/span>/);
  assert.match(html, /<span class="abt-details-preview" id="abt-details-preview-1">A longer &lt;preview&gt;<\/span><\/summary>/);
});

test('preview slot takes precedence over the prop', async () => {
  const html = await r.render(Details, { props: { title: 'Title', preview: 'from prop' }, slots: { preview: 'from <code>slot</code>' } });
  assert.match(html, /id="abt-details-preview-1">from <code>slot<\/code><\/span>/);
  assert.doesNotMatch(html, /from prop/);
});

test('ids stay unique across panels on one page', async () => {
  const locals = {};
  const a = await r.render(Details, { props: { title: 'A', preview: 'a' }, locals });
  const b = await r.render(Details, { props: { title: 'B', preview: 'b' }, locals });
  assert.match(a, /id="abt-details-preview-1"/);
  assert.match(b, /aria-labelledby="abt-details-title-2" aria-describedby="abt-details-preview-2"/);
});
