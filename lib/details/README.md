# astro-better-details

Expandable `<details>` / `<summary>` disclosure component for Astro MDX. No JavaScript required -- the browser handles expand/collapse natively. The chevron animates with CSS.

## Installation

```shell
npm install astro-better-details
```

## Basic usage

Pass a plain string via the `title` prop:

```mdx
import Details from 'astro-better-details/Details.astro';

<Details title="What is this?">
  This is the expanded content. It can contain any Markdown or MDX.
</Details>
```

Use the `title` slot when the header needs inline markup -- code, links, or components:

```mdx
<Details>
  <span slot="title">Why use <code>astro-better-details</code>?</span>
  This is the expanded content. It can contain any Markdown or MDX.
</Details>
```

The `title` slot takes precedence over the `title` prop if both are provided. The default slot holds the body content shown when expanded.

## Preview

When readers need more than the title to decide whether to open the panel, add a preview. The preview shows below the title in regular-weight text while the panel is closed, clamped to 3 lines. The preview hides when the panel opens, because the body takes its place.

Pass a plain string via the `preview` prop:

```mdx
<Details title="Rotate signing keys" preview="Create a new key, add the key to your JWT configuration, and wait for existing tokens to expire before you remove the old key.">
  Full steps go here.
</Details>
```

Use the `preview` slot when the preview needs inline markup:

```mdx
<Details title="Rotate signing keys">
  <span slot="preview">Create a new key, then set the key as `signingKeyId` before you remove the old key.</span>
  Full steps go here.
</Details>
```

The `preview` slot takes precedence over the `preview` prop. Keep the slot content inline, such as text, links, and `code`, because the preview renders inside the `<summary>` element.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | `string` | -- | Plain-text header label; use the `title` slot for inline markup |
| `preview` | `string` | -- | Plain-text preview shown below the title while collapsed, clamped to 3 lines; use the `preview` slot for inline markup |
| `open` | `boolean` | `false` | Render the component already expanded |
| `class` | `string` | -- | Additional CSS class(es) applied to the `<details>` element |

## Slots

| Slot | Description |
|------|-------------|
| `title` (named) | Header content with inline markup; takes precedence over the `title` prop |
| `preview` (named) | Preview content with inline markup, shown while collapsed; takes precedence over the `preview` prop |
| default | Body content, shown when expanded |

## Theming

The component uses CSS custom properties for all visual values. Override them on `.abt-details` or any parent selector to match your brand:

| Property | Default | Controls |
|----------|---------|----------|
| `--abt-details-border` | `#d1d5db` | Border color around the whole component and between summary/body |
| `--abt-details-border-hover` | `--abt-details-border` | Border color while the summary is hovered or has keyboard focus |
| `--abt-details-separator` | `--abt-details-border` | Line between summary and body when open; set to `transparent` to hide |
| `--abt-details-summary-bg` | `#f9fafb` | Background of the summary bar |
| `--abt-details-summary-hover-bg` | `--abt-details-summary-bg` | Summary background while hovered or focused |
| `--abt-details-summary-color` | inherited | Summary text color; the chevron follows it when `--abt-details-chevron` is `currentColor` |
| `--abt-details-summary-hover-color` | `--abt-details-summary-color` | Summary text color while hovered or focused |
| `--abt-details-chevron` | `#9ca3af` | Chevron icon color |
| `--abt-details-focus` | `currentColor` | Keyboard focus ring on the summary |
| `--abt-details-title-size` | inherited | Title font size |
| `--abt-details-title-weight` | inherited (`500` from the summary) | Title font weight |
| `--abt-details-title-line-height` | inherited | Title line height |
| `--abt-details-preview-color` | inherited | Preview text color |
| `--abt-details-preview-lines` | `3` | Number of lines the preview shows before it cuts off with an ellipsis |

The text color and title variables have no fixed default. When unset, the component leaves those properties alone, so your own stylesheet (including Tailwind `@layer` rules) still applies. Hover and focus styles only change custom properties, so a plain rule such as `.abt-details-summary { background: ... }` keeps working in every state.

The component does not color elements inside the title. If your prose styles color inline `code` or `span` elements, add `.abt-details-title, .abt-details-title * { color: inherit; }` so the whole title takes the summary color.

Example -- purple light mode, orange dark mode to match a common docs site palette:

```css
.abt-details {
  --abt-details-border:     #ddd6fe;
  --abt-details-summary-bg: #f5f3ff;
  --abt-details-chevron:    #7c3aed;
}

.dark .abt-details {
  --abt-details-border:     #1c0e00;
  --abt-details-summary-bg: #0f0f0f;
  --abt-details-chevron:    #fb923c;
}
```

If your project uses a `data-theme` attribute instead of a `.dark` class, adjust the selector accordingly.

## Code blocks inside Details

The body slot renders its content as raw HTML. Code block titles (the `title="..."` meta from `astro-better-code-blocks`) render correctly because that package's CSS targets `.code-figure` globally. Do not add a `.prose` class to the body if you use Tailwind Typography -- the typography plugin styles `<figcaption>` as italic, which would override the `font-style: normal` on code titles.

If your site needs prose-style typography inside the body, apply it via a wrapper element inside the slot rather than on the component itself:

```mdx
<Details>
  <span slot="title">Example</span>
  <div class="prose">
    Content here gets prose styling.
  </div>
</Details>
```

## Accessibility

The component renders a native `<details>` / `<summary>` element pair. Screen readers expose this as a disclosure widget with the summary as the interactive label. No ARIA attributes need to be added manually.

When the component has a preview, the summary takes its accessible name from all of its text: the title, then the full preview, including any text past the 3-line clamp. The component adds no `aria-labelledby`, because a name without the visible preview fails [WCAG 2.5.3 Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html), and voice control users can say any visible text to open the panel.
