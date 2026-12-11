# astro-better-toc

Astro integration + component that generates a full **"On This Page"** table-of-contents, server-side, with active-link scroll spy at runtime.

TOC entries are built from the **final rendered HTML** rather than from MDX frontmatter or the AST, so headings produced by imported components, conditional blocks, or non-MDX pages are all captured correctly. No layout shift, no client-side generation.

## Installation

```sh
npm install astro-better-toc
```

## Setup

### 1. Register the integration

```ts
// astro.config.ts
import { defineConfig } from 'astro/config';
import astroToc from 'astro-better-toc';

export default defineConfig({
  integrations: [astroToc()],
});
```

### 2. Add the `<TOC>` component to your layout

Place it inside an element with `data-toc-aside`. The component hides that ancestor automatically when the page has no headings to list.

```astro
---
// layouts/Base.astro
import TOC from 'astro-better-toc/TOC.astro';
---

<aside data-toc-aside>
  <p>On this page</p>
  <TOC />
</aside>
```

The `<TOC>` component renders the `<nav>` placeholder that the integration fills, and includes the scroll spy script that highlights the active entry as the user scrolls.

### 3. Mark pages that need a TOC

The integration only processes pages that contain the `data-server-toc` placeholder rendered by `<TOC>`. Because `<TOC>` always renders the placeholder, any page that uses a layout containing `<TOC>` will get a TOC automatically.

To skip the TOC on a specific page, omit `<TOC>` from that page's layout slot, or wrap it in a condition:

```astro
{!frontmatter.disableTOC && <TOC />}
```

## Component props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `maxDepth` | `number` | `4` | Deepest heading level to include (2 = h2 only, 4 = h2–h4). |
| `class` | `string` | — | CSS classes applied to the `<nav>` container. |
| `label` | `string` | — | `aria-label` for the `<nav>` landmark, such as `On this page`. Omitted when unset. |
| `fields` | `boolean` | — | `true` lists every field on the page, and `false` lists none. When unset, the page follows the `maxFields` option. `<InlineTOC>` takes the same prop. |

```astro
<TOC maxDepth={3} class="overflow-y-auto max-h-screen" />
```

## Integration options

```ts
astroToc({
  // CSS selector(s) for the content area to scan for headings.
  // The first selector that matches an element is used; falls back to
  // the full document if none match.
  // Default: ['article', 'main']
  articleSelector: ['article.my-content', 'main'],
  // List every [data-toc-field] on pages with at most this many fields.
  // Default: 0, which lists only fields inside [data-toc-fields]
  maxFields: 75,
})
```

`articleSelector` accepts a string or an array of strings tried in order.

## Page structure requirements

The integration scans for `h2`–`h6` elements (and `[data-toc-type="api"]` and `[data-toc-field]` markers, see below) inside the element matched by `articleSelector`. Headings outside that element — navigation, footers, sidebars — are ignored.

A minimal layout that works with the default `['article', 'main']` selector:

```html
<body>
  <article>
    <!-- page content with headings -->
  </article>

  <aside data-toc-aside>
    <TOC />
  </aside>
</body>
```

## Duplicate heading IDs

When the same heading text appears more than once (e.g. "Request Headers" in multiple API sections), the integration deduplicates the IDs in the output HTML — `request-headers`, `request-headers-1`, `request-headers-2` — and generates matching unique TOC links, so each entry navigates to the right place.

## API endpoint markers

If your content includes `[data-toc-type="api"]` elements, they appear in the TOC as children of the preceding heading, rendered with a coloured HTTP method badge:

```html
<!-- in page content -->
<div
  data-toc-type="api"
  data-toc-method="GET"
  data-toc-text="/api/users"
  id="get-api-users"
></div>
```

```html
<!-- generated TOC entry -->
<a href="#get-api-users" class="block font-mono text-xs ...">
  <span class="font-bold text-blue-700 dark:text-blue-400">GET</span>
  <span>/api/users</span>
</a>
```

## Field markers

Long reference lists, such as configuration options, can list each field in the TOC. Mark each field with `data-toc-field` and its name in `data-toc-text`. By default, fields appear in the TOC only inside an element with `data-toc-fields`, so you opt in one list at a time. To list fields on every page instead, set the `maxFields` option. Pages with more fields than `maxFields` list only the fields inside `data-toc-fields`, so a page with hundreds of fields keeps a short TOC. To override the cutoff on one page, set the `fields` prop on `<TOC>` and `<InlineTOC>`. The TOC nests each field under the preceding heading and shows the name in monospace:

```html
<div data-toc-fields>
  <div data-toc-field data-toc-text="database.url">
    <code>database.url</code>
    <a data-toc-field-link aria-label="Link to database.url">#</a>
  </div>
</div>
```

Every `[data-toc-field]` element gets an anchor, inside `data-toc-fields` or not. When the element has no `id`, the integration builds one from `data-toc-text`, such as `database-url`. A repeated name or a name that matches another id gets a suffix, such as `database-url-1`. The integration sets the `href` of a `[data-toc-field-link]` inside the field to the field's id. Hide the link until the integration sets the `href`, with a rule such as `a[data-toc-field-link]:not([href]) { display: none; }`, because pages without a `<TOC>` component skip this step.

## Controlling depth

Pass `maxDepth` to `<TOC>` or set `data-max-depth` directly on the placeholder:

```astro
<TOC maxDepth={3} />
<!-- equivalent raw HTML -->
<nav id="toc-container" data-server-toc data-max-depth="3"></nav>
```

Default is `4` (h2–h4 and API markers one level below their enclosing heading).

## Generated markup

The TOC is a nested `<ul>` list. Active entries (managed by the scroll spy) receive an `active` class on their `[data-widget="scroll-spy-item"]` wrapper:

```html
<ul id="toc-list" class="space-y-[...] pt-[...]" data-widget="scroll-spy">
  <li>
    <div class="group" data-widget="scroll-spy-item">
      <a href="#overview" class="block ... font-medium text-sm ...">Overview</a>
    </div>
    <ul class="space-y-[...] ml-[...] pt-[...]" data-widget="scroll-spy">
      <li>
        <div class="group" data-widget="scroll-spy-item">
          <a href="#details" class="...">Details</a>
        </div>
      </li>
    </ul>
  </li>
</ul>
```

The classes on `<a>` and `<ul>` elements are Tailwind utility classes. If you are not using Tailwind, you can target the `data-widget` attributes for styling instead.

## Theme variables

The utility classes on the generated links and lists read CSS custom properties, so you can restyle the TOC by setting variables instead of overriding package markup. Every variable is optional, and the fallback reproduces the stock look. The light and dark defaults come from separate `dark:` utilities, so when you set a color variable for one mode, set it for the other too (for example in `:root` and `.dark`).

The `<TOC>` and `<InlineTOC>` components share the same generated markup. To style only one of them, set the variables on a wrapper, such as your `[data-toc-aside]` element or `.toc-inline`.

| Variable | Default (light / dark) | Styles |
|----------|------------------------|--------|
| `--abt-toc-link-color` | `slate-600` / `slate-400` | Link text color. |
| `--abt-toc-hover-color` | `slate-800` / `slate-100` | Link text color on hover. |
| `--abt-toc-active-color` | `indigo-600` / `indigo-400` | Text color of the scroll spy's active link. |
| `--abt-toc-active-hover-color` | `--abt-toc-hover-color` | Text color of the active link on hover. |
| `--abt-toc-active-weight` | `500` (API links inherit) | Font weight of the active link. |
| `--abt-toc-link-padding` | `0` | Padding around each link. |
| `--abt-toc-accent-width` | `0` | Width of the left border on each link. |
| `--abt-toc-accent-color` | `transparent` | Color of the left border. |
| `--abt-toc-active-accent-color` | `--abt-toc-accent-color` | Color of the left border on the active link. |
| `--abt-toc-item-gap` | `calc(var(--spacing) * 2)` | Vertical space between items in a list. |
| `--abt-toc-padding-top` | `calc(var(--spacing) * 4)` | Top padding of the top-level list. |
| `--abt-toc-nested-padding-top` | `calc(var(--spacing) * 2)` | Top padding of each nested list. |
| `--abt-toc-indent` | `calc(var(--spacing) * 4)` | Left margin of each nested list. |

Colors default to the Tailwind palette variables, such as `var(--color-slate-600)`.

An accent bar on the active link:

```css
:root {
  --abt-toc-link-padding: 0.125rem 0.5rem;
  --abt-toc-accent-width: 3px;
  --abt-toc-active-accent-color: #0284c7;
  --abt-toc-active-color: #075985;
  --abt-toc-active-weight: 700;
}
.dark {
  --abt-toc-active-accent-color: #38bdf8;
  --abt-toc-active-color: #7dd3fc;
}
```
