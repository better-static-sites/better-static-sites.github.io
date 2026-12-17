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

test('preview prop renders inside the summary, which names itself from all of its text', async () => {
  const html = await r.render(Details, { props: { title: 'Title', preview: 'A longer <preview>' }, slots: { default: 'Body' } });
  assert.match(html, /<details class="abt-details abt-details-has-preview">/);
  // aria-labelledby would drop the visible preview from the name (WCAG 2.5.3)
  assert.match(html, /<summary class="abt-details-summary">/);
  assert.doesNotMatch(html, /aria-(labelledby|describedby)/);
  assert.match(html, /<span class="abt-details-title">Title<\/span>/);
  assert.match(html, /<span class="abt-details-preview">A longer &lt;preview&gt;<\/span><\/summary>/);
});

test('preview slot takes precedence over the prop', async () => {
  const html = await r.render(Details, { props: { title: 'Title', preview: 'from prop' }, slots: { preview: 'from <code>slot</code>' } });
  assert.match(html, /<span class="abt-details-preview">from <code>slot<\/code><\/span>/);
  assert.doesNotMatch(html, /from prop/);
});

