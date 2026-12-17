# astro-better-docs-sidebar

A documentation sidebar component for Astro that builds navigation trees from your content collection's folder structure. Supports customizable titles for pages and sidebar entries, ignorable shared content, and configurable folder behavior.

## Installation

```sh
npm install astro-better-docs-sidebar
```

## Basic usage

```astro
---
import { getCollection } from 'astro:content';
import Sidebar from 'astro-better-docs-sidebar/Sidebar.astro';

const collection = await getCollection('docs');
---

<Sidebar
  frontmatter={frontmatter}
  collection={collection}
  basePath="/docs"
/>
```

The sidebar renders into whatever element you place it in. The `aside.aside` CSS class is styled automatically if you wrap it in `<aside class="aside">`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `frontmatter` | `Record<string, any>` | required | The current page's front matter. |
| `collection` | `any[]` | required | The Astro content collection to build the tree from. |
| `basePath` | `string` | required | URL prefix for all links, e.g. `"/docs"`. |
| `folderBehavior` | `'page' \| 'unclickable' \| 'overview'` | `'page'` | Default behavior for folders that have an index page. See below. |
| `overviewLabel` | `string` | `'Overview'` | Label for the synthetic overview child in `overview` mode. |
| `root` | `string` | -- | Folder path, such as `"apis"`. Lists that folder's contents at the top level, with the folder's overview link first. Use it to give a section its own sidebar. |
| `linkFolders` | `string[]` | `[]` | Folder paths to render as one link to the folder's index page, without children. Use it to point to a section that has its own sidebar. |

## Folder behavior

When a folder contains an `index.mdx` (or `index.md`), the sidebar needs to decide what to do with it. The `folderBehavior` prop sets the global default, and individual folders can override it via front matter.

### Modes

**`page`** (default) - The folder heading is a clickable link to the index page. The chevron next to the link is a separate control that opens and closes the folder.

```
> Core Concepts          <- clickable, links to /docs/core-concepts/
    What is FusionAuth
    Architecture
```

**`unclickable`** - The folder heading is a plain label. The index page is not linked anywhere in the sidebar. Use this when the index page is shared boilerplate or auto-generated content that users should not navigate to directly.

```
  Core Concepts          <- not clickable, just a label
    What is FusionAuth
    Architecture
```

**`overview`** - The folder heading is a plain label, but a synthetic child entry is inserted at the top of the folder linking to the index page. Use this when the index page has real content but you want the folder itself to stay unclickable.

```
  Core Concepts          <- not clickable
    Overview             <- synthetic child, links to /docs/core-concepts/
    What is FusionAuth
    Architecture
```

The `overviewLabel` prop controls the text of this synthetic child globally. It defaults to `'Overview'`.

### Per-folder override

Set `sidebar.folderBehavior` in the front matter of a folder's index page to override the global default for that folder:

```yaml
---
title: Core Concepts
sidebar:
  folderBehavior: overview
---
```

Valid values are the same three strings: `page`, `unclickable`, `overview`.

## Customizing titles

### Page title vs sidebar label

By default the sidebar uses the page's `title` front matter field as the link text. To show a different label in the sidebar without changing the page's `<title>`, set `sidebar.label`:

```yaml
---
title: Introduction to Authentication Concepts
sidebar:
  label: Introduction
---
```

### Folder titles

A folder's display name comes from its `index.mdx` front matter. Set `title` (or `sidebar.label`) there to control how the folder heading reads:

```yaml
# docs/core-concepts/index.mdx
---
title: Core Concepts
---
```

If no index page exists, the folder name is derived from the directory slug by splitting on hyphens and capitalizing each word (`core-concepts` becomes `Core Concepts`).

## Hiding pages

Set `hidden: true` in a page's front matter to exclude it from the sidebar entirely:

```yaml
---
title: Internal Draft
hidden: true
---
```

## Non-routable folder index pages

Set `route: false` in a folder's `index.mdx` to prevent the sidebar from linking to it while still using it to set the folder's title and `order`. The folder heading appears as a plain label with no link.

```yaml
# docs/core-concepts/index.mdx
---
title: Core Concepts
order: 2
route: false
---
```

This is equivalent to `sidebar.folderBehavior: unclickable` but scoped to the index page itself rather than the `folderBehavior` prop. Use it when a folder should never have a clickable header, regardless of the global `folderBehavior` setting.

Make sure your content collection schema includes `route`:

```ts
const docs = defineCollection({
  schema: z.object({
    title: z.string(),
    order: z.number().optional(),
    hidden: z.boolean().optional(),
    route: z.boolean().optional(),
    sidebar: z.object({
      label: z.string().optional(),
      folderBehavior: z.enum(['page', 'unclickable', 'overview']).optional(),
    }).optional(),
  }),
});
```

## Controlling sort order

Set `order` in front matter to control sort position within a folder. Lower numbers sort first. Pages without `order` sort last, then alphabetically by title.

```yaml
---
title: Getting Started
order: 1
---
```

## Styling

The component uses Tailwind CSS `@apply` directives and expects Tailwind to be configured in the consuming project. All styles are injected with `<style is:global>` so they apply regardless of where the component is placed.

The sidebar renders a `<nav class="abt-sidebar">` element, and every style is scoped to that class, so the sidebar works in any wrapper. Wrap the sidebar in `<aside class="aside">` to get the default width, border, and background:

```astro
<aside class="aside">
  <Sidebar ... />
</aside>
```

Dark mode is supported via the `.dark` class on a parent element.

### Theme variables

To restyle the sidebar, set CSS custom properties on `:root` or any ancestor of the sidebar. Each variable falls back to the default below, so you only set the ones you change. Light and dark mode read the same variable, so set the dark value in a `.dark` rule:

| Variable | Default (light / dark) | Styles |
|----------|------------------------|--------|
| `--abt-sidebar-text` | slate-700 / slate-400 | link and label text |
| `--abt-sidebar-hover-bg` | slate-100 / slate-800 | hover fill on links, folder rows, and the chevron |
| `--abt-sidebar-hover-text` | indigo-600 / indigo-400 | link and label text on hover |
| `--abt-sidebar-current-text` | indigo-600 / indigo-400 | current page text |
| `--abt-sidebar-current-bg` | indigo-50 / indigo-950 at 40% | current page fill |
| `--abt-sidebar-current-weight` | `600` | current page font weight |
| `--abt-sidebar-current-radius` | `0.25rem` | current page corner radius |
| `--abt-sidebar-ancestor-text` | slate-900 / white | text of folders and links above the current page |
| `--abt-sidebar-ancestor-weight` | `600` | font weight of folders and links above the current page |
| `--abt-sidebar-chevron` | gray-400 | folder chevron |
| `--abt-sidebar-chevron-current` | indigo-500 | chevron of the folders that contain the current page |
| `--abt-sidebar-chevron-hover` | slate-700 / slate-200 | chevron on hover, in a folder with a link |
| `--abt-sidebar-focus` | indigo-600 / indigo-400 | keyboard focus ring on links and folder rows |

The following example sets a blue hover fill and current page:

```css
:root {
  --abt-sidebar-hover-bg: #e0f2fe;
  --abt-sidebar-current-text: #075985;
  --abt-sidebar-current-bg: #bae6fd;
}
.dark {
  --abt-sidebar-hover-bg: rgb(14 165 233 / 0.2);
  --abt-sidebar-current-text: #7dd3fc;
  --abt-sidebar-current-bg: rgb(56 189 248 / 0.14);
}
```

Links and folder rows show a 2px focus ring inset by 2px, so a scrolling container doesn't clip the ring.

## Upgrading to 1.2.0

Styles are scoped to `nav.abt-sidebar` instead of `#side-nav nav`, so the sidebar no longer needs a `#side-nav` ancestor. The new selectors are less specific than the old ones. If your site overrides sidebar styles with selectors weaker than `#side-nav nav ...`, check that the overrides still apply.

## Upgrading to 1.4.0

Sidebar colors, the current page and ancestor font weights, the current page radius, and the focus ring read the theme variables above. The default look stays the same. Links and folder rows now show an inset focus ring by default, in place of the browser's focus outline. To keep a site's override selectors working, replace them with variable assignments.

## SidebarItem

The `SidebarItem` component renders individual tree nodes recursively. It is exported separately if you need to build a custom tree and render nodes manually:

```astro
import SidebarItem from 'astro-better-docs-sidebar/SidebarItem.astro';
```

A node object passed to `SidebarItem` should have:

| Field | Type | Description |
|-------|------|-------------|
| `title` | `string` | Display text (may contain inline markdown). |
| `href` | `string \| null` | Link URL, or `null` for an unclickable label. |
| `sortedChildren` | `any[]` | Pre-sorted child nodes. |
| `isOpen` | `boolean` | Whether the `<details>` element starts open. |
| `isCurrentPage` | `boolean` | Whether to set `aria-current="page"`. |
| `isActive` | `boolean` | Whether this node is an ancestor of the current page. |
