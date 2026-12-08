# astro-better-cards

Components for cards and navigation in Astro documentation sites.

## Card

A single card with three display variants.

```astro
import Card from 'astro-better-cards/Card.astro';

<Card
  href="/docs/section/page"
  title="Page Title"
  description="Optional description text."
  icon="/img/icons/example.svg"
  variant="full"
/>
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `href` | `string` | required | Link destination |
| `title` | `string` | required | Card title (HTML allowed) |
| `description` | `string` | — | Subtitle text |
| `icon` | `string` | — | Icon image URL (light mode) |
| `darkIcon` | `string` | — | Icon image URL (dark mode) |
| `cardImage` | `string` | — | Hero image URL |
| `variant` | `'full' \| 'compact' \| 'quickstart'` | `'full'` | Display style |
| `comingSoon` | `boolean` | `false` | Greys out the card |
| `label` | `string` | — | Small label text |
| `labelFirst` | `boolean` | `false` | Render label before title |
| `version` | `string` | — | Version string shown below the title |
| `badges` | `string[]` | — | Badge labels shown beside the version |

## ChildCards

Automatically renders cards for child pages of the current section, pulled from an Astro content collection.

```astro
import ChildCards from 'astro-better-cards/ChildCards.astro';

<!-- direct children of the current page's folder -->
<ChildCards />

<!-- grandchildren grouped by subfolder with section headers -->
<ChildCards depth={2} />

<!-- deeper nesting (up to 4) with h2/h3/h4 section headers -->
<ChildCards depth={4} />

<!-- explicit folder, 3 columns -->
<ChildCards folder="get-started/quickstarts" columns={3} />

<!-- children from a different collection -->
<ChildCards collection="articles" />
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `collection` | `string` | `'docs'` | Astro content collection name |
| `folder` | `string` | current page folder | Collection-relative path (`get-started/foo`), URL-absolute path (`/docs/get-started/foo`), or relative path (`./sub`, `../other`) |
| `depth` | `1 \| 2 \| 3 \| 4` | `1` | `1` = direct children; `2`-`4` = deeper pages grouped under section headers (h2, then h3, then h4) |
| `columns` | `1 \| 2 \| 3 \| 4` | `2` | Number of columns in the card grid |

Pages with `excludeFromNav: true` or `route: false` are excluded.

## PageNav

Renders previous/next navigation links at the bottom of a page. Reads `prev` and `next` from the
current page's frontmatter and resolves titles automatically from the collection. Prop values
override frontmatter when both are present.

Add `prev` and `next` to the page's frontmatter:

```yaml
prev: "step-1"
next: "step-3"
```

Then use the component with no props:

```astro
import PageNav from 'astro-better-cards/PageNav.astro';

<PageNav />
```

Or override frontmatter on a specific instance:

```astro
<PageNav prev="other-page" next="another-page" />
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `collection` | `string` | `'docs'` | Astro content collection name |
| `prev` | `string` | frontmatter `prev` | Path to the previous page (relative filename, collection-relative, or absolute `/`) |
| `next` | `string` | frontmatter `next` | Path to the next page |

## Theming

Cards and PageNav links read optional CSS custom properties through Tailwind arbitrary-value utilities. Each default reproduces the original utility class, so nothing needs to be defined. Set the properties on `:root`, and again on `.dark` for dark-mode values, with a plain rule. No `!important` or extra specificity is needed.

| Property | Default | Controls |
|----------|---------|----------|
| `--abc-card-hover-border` | `indigo-500` (dark: `indigo-600` on full cards, `indigo-500` on compact and quickstart cards, `indigo-400` on PageNav) | Border color on hover |
| `--abc-card-hover-ring` | none (`revert-layer`) | `box-shadow` on hover, such as `inset 0 0 0 1px <color>` to thicken the border without shifting layout |
| `--abc-card-hover-bg` | `slate-300` on full cards, `slate-100` on compact and quickstart cards (dark: `slate-700`, `slate-800`) | Card background on hover. PageNav links have no fill and ignore this property. |
| `--abc-card-hover-text` | `indigo-500` on cards, `indigo-600` on PageNav titles (dark: `indigo-400`) | Title color on hover. Set to `currentColor` to keep the resting title color. |
| `--abc-card-arrow-hover` | `--abc-card-hover-text`, then `indigo-500` (dark: `indigo-400`) | PageNav arrow color on hover |
| `--abc-card-muted` | `slate-400` (dark: `slate-500`) for the version line and the Previous and Next labels; `slate-300` (dark: `slate-600`) for PageNav arrows | Secondary text color |
| `--abc-card-focus-outline` | browser default (`revert-layer`) | `outline` on keyboard focus, such as `2px solid <color>` |
| `--abc-card-focus-offset` | browser default (`revert-layer`) | `outline-offset` on keyboard focus |

```css
:root {
  --abc-card-hover-border: #0284c7;
  --abc-card-hover-ring: inset 0 0 0 1px #0284c7;
  --abc-card-hover-text: currentColor;
  --abc-card-focus-outline: 2px solid #0284c7;
  --abc-card-focus-offset: 2px;
}
.dark {
  --abc-card-muted: #94a3b8;
}
```

Each card link has the class `abc-card`, and each PageNav link has the class `abc-pagenav-link`, for rules the properties don't cover.

The defaults read Tailwind v4 theme variables such as `--color-indigo-500`, so the cards require Tailwind v4. Add the package files to Tailwind's sources, for example `@source "../node_modules/astro-better-cards";`.
