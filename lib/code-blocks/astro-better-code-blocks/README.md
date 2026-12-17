# astro-better-code-blocks

Remark/rehype plugins, matching [Sätteri](https://satteri.bruits.org/) plugins (`astro-better-code-blocks/satteri`), and a copy-code web component for enhanced code blocks in Astro.

## Install

```sh
npm install astro-better-code-blocks
```

## What it does

- Line highlights with `{n,m-p}` syntax, including open ranges such as `{-3}` and `{40-}`
- Collapsible line ranges with `[n-p]` syntax, including open ranges such as `[40-]`
- Diff overlay on any language with the `diff` keyword
- File name tabs with `title="..."` syntax
- A copy button that works correctly with all of the above
- Shell-session prompts added per command (not on continuation lines); copying a shell session gives only the commands, without prompts or output
- Focusable code blocks (`tabindex="0"`), so keyboard users can scroll wide code

## Theming

The copy button reads CSS custom properties, so you can restyle the button without overriding package selectors. Every property is optional:

| Property | Default | Controls |
|----------|---------|----------|
| `--ccb-btn-color` | `rgba(255, 255, 255, 0.5)` | Icon color of the copy button |
| `--ccb-btn-hover-bg` | `#4338ca` | Copy button background on hover and keyboard focus |
| `--ccb-btn-hover-color` | `#ffffff` | Icon color on hover and keyboard focus |
| `--ccb-btn-focus-color` | `#ffffff` | Keyboard focus outline of the copy button |
| `--ccb-tooltip-bg` | `#f8fafc` | Background of the "Copied!" label |
| `--ccb-tooltip-color` | `#0f172a` | Text color of the "Copied!" label |
| `--ccb-highlight-bg` | `rgba(255, 215, 0, 0.18)` | Background of highlighted lines |
| `--ccb-highlight-bar` | `rgba(255, 195, 0, 0.9)` | Left accent bar of highlighted lines |
| `--ccb-highlight-bg-dark` | `rgba(255, 230, 0, 0.08)` | Background of highlighted lines under `.dark` |
| `--ccb-highlight-bar-dark` | `rgba(255, 210, 0, 0.6)` | Left accent bar of highlighted lines under `.dark` |
| `--ccb-collapse-color` | `#58a6ff` | Text and dashed borders of the "N hidden lines" toggle. The default suits a dark code background, so set a darker color for a light one |

```css
:root {
  --ccb-btn-color: rgb(255 255 255 / 0.7);
  --ccb-btn-hover-bg: #075985;
  --ccb-btn-hover-color: #ffffff;
}
```

The copy button shows when the pointer hovers the block or keyboard focus enters the block. On touch screens, the copy button always shows. After a copy, a "Copied!" label appears next to the button for 1.5 seconds, and a visually hidden `role="status"` region announces "Copied" to screen readers.

## Documentation

Full documentation, including configuration and examples, is at
[https://better-static-sites.github.io/content/code-blocks](https://better-static-sites.github.io/content/code-blocks).

This package is published from the [Better Static Sites monorepo](https://github.com/better-static-sites/better-static-sites.github.io); the directory it lives in has a combined README covering it and its sibling package.
