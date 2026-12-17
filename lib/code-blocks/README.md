# astro-better-code-blocks

Remark/rehype plugins and a copy-code web component for enhanced code blocks in Astro.

Replaces Astro's built-in Prism integration with a pipeline that adds:

- Line highlights with `{n,m-p}` syntax
- Collapsible line ranges with `[n-p]` syntax
- Diff overlay on any language with the `diff` keyword
- File name tabs with `title="..."` syntax
- A copy button that works correctly with all of the above
- Shell-session prompts excluded from clipboard copy without any client-side string manipulation

## Install

```
npm install astro-better-code-blocks
```

Peer dependencies: `@astrojs/prism`, `prismjs`. Both ship with Astro projects by default.

## Setup

In `astro.config.ts`:

```ts
import { rehypeCodeBlocks, remarkShellSession } from 'astro-better-code-blocks';

export default defineConfig({
  syntaxHighlight: false,
  markdown: {
    remarkPlugins: [remarkShellSession],
    rehypePlugins: [rehypeCodeBlocks],
  },
});
```

In your root layout, import the CSS and web component once:

```astro
---
import 'astro-better-code-blocks/style.css';
import CopyCodeButton from 'astro-better-code-blocks/CopyCodeButton.astro';
---
<html>
  <head>...</head>
  <body>
    <CopyCodeButton />
    <slot />
  </body>
</html>
```

`<CopyCodeButton />` injects an SVG sprite and the web component registration script. Because Astro deduplicates `<script>` tags, it's safe to import in multiple layouts.

## Sätteri

The `astro-better-code-blocks/satteri` entry point exports [Sätteri](https://satteri.bruits.org/) plugins that render the same HTML as the unified ones:

```ts
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { codeBlocks, shellSession } from 'astro-better-code-blocks/satteri';

const processor = satteri({
  mdastPlugins: [shellSession()],
  hastPlugins: [codeBlocks()],
});

export default defineConfig({
  markdown: { syntaxHighlight: false, processor },
  integrations: [mdx({ syntaxHighlight: false, processor })],
});
```

`shellSession` and `codeBlocks` take the same options as `remarkShellSession` and `rehypeCodeBlocks`.

## Configuration

Both plugins accept an options object. The Sätteri plugins take the same options.

### rehypeCodeBlocks

```ts
rehypeCodeBlocks({
  // Languages to skip entirely -- no highlighting, no copy button.
  excludeLangs: ['mermaid'],

  // Set to false to disable the copy button.
  copyButton: true,

  // Title tab position relative to the code block.
  title: { position: 'top' }, // 'top' | 'bottom'
})
```

### remarkShellSession

```ts
remarkShellSession({
  // Prompt string prepended to lines that don't already have one.
  prompt: '$ ',
})
```

## Syntax

### Line highlights

```js {2,4-6}
const a = 1;
const b = 2;  // highlighted
const c = 3;
const d = 4;  // highlighted
const e = 5;  // highlighted
const f = 6;  // highlighted
```

### Collapsible ranges

```json [3-8]
{
  "name": "my-project",
  "dependencies": {
    "astro": "^4.0.0",
    "prismjs": "^1.29.0",
    "hast-util-from-html": "^2.0.0",
    "unist-util-visit": "^5.0.0"
  },
  "version": "1.0.0"
}
```

Lines 3-8 are hidden by default behind a "N hidden lines" toggle. The toggle is a `<button>` with `aria-expanded`, so keyboard and screen reader users can open and close the range. Activating the toggle expands the lines inline.

### Diff overlay

Add `diff` to the meta string (after the language identifier) to overlay diff colors on syntax-highlighted code:

````
```ts diff
- const x: string = 'hello';
+ const x: string = 'world';
```
````

Lines starting with `+` get a green background; lines starting with `-` get a red background. Syntax highlighting still applies.

Note: this is different from writing ` ```diff ` with no language. That tells Prism to use the `diff` grammar (diff file format highlighting), and our overlay does not activate.

### File name tab

````
```ts title="src/config.ts"
export const siteTitle = 'My Site';
```
````

Renders a tab above the code block using `<figure>`/`<figcaption>` for semantic HTML. The tab style is controlled by `.code-figure .code-title` in the stylesheet.

### Shell sessions

Use the `shell-session` language for interactive terminal sessions:

````
```shell-session
npm install astro-better-code-blocks
```
````

`remarkShellSession` prepends `$ ` to each command. Prism then tokenizes the `$ ` as a `shell-symbol.important` token. The rehype plugin marks those tokens, and the space after them, with `data-no-copy` so the copy button skips them entirely -- no client-side string manipulation.

Users who manually select and copy also get clean output because `[data-no-copy]` has `user-select: none`.

When a component highlights code with Prism itself, such as `ExtractedCode`, import `addShellPrompts` and `markShellPromptsHtml` from `astro-better-code-blocks`. Call `addShellPrompts` on the code before highlighting, and `markShellPromptsHtml` on Prism's HTML, to get the same prompts and copy behavior.

Lines that continue a command get no prompt: lines after a trailing `\`, `&&`, `||`, or `|`, lines inside a multi-line single- or double-quoted string, and the body of a heredoc.

````
```shell-session
npm install \
    astro-better-code-blocks && \
npx astro dev
```
````

To include output lines, write the prompts yourself. If any line in a block starts with `$ `, the block is left exactly as written: prompted lines render as commands and everything else renders as output. The copy button copies only the commands, not the output.

````
```shell-session
$ npm run build
  > my-project@1.0.0 build
  > astro build
```
````

## Stylesheet

`style.css` is plain CSS with no dependencies. Dark mode uses a `.dark` ancestor class, such as Tailwind's class-based dark mode.

When your project follows the OS setting instead, set the `.dark` class on `<html>` from `prefers-color-scheme` in a script.

The stylesheet uses no `!important` except where Prism's own styles require it.

### Copy button theming

The copy button reads CSS custom properties. Every property is optional:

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

## Custom Prism languages

Register additional languages before importing the plugin:

```ts
// prism-ftl.ts
import Prism from 'prismjs';
Prism.languages.ftl = { ... };

// astro.config.ts
import './src/prism-ftl.ts';
import { rehypeCodeBlocks } from 'astro-better-code-blocks';
```

Because Node caches modules, the registration runs once and the Prism instance used by `rehypeCodeBlocks` sees it.

## Copy button and build-time wrapping

`rehypeCodeBlocks` wraps every `<pre>` block in a `<div class="ccb-wrapper">` and injects a `<copy-code-button>` custom element at build time. The `CopyCodeButton.astro` component provides the runtime behavior.

Code blocks that don't go through the markdown/MDX pipeline (e.g., `<Prism>` components rendered directly in `.astro` files) are wrapped at runtime by the web component script as a fallback.

A `label` attribute on `<copy-code-button>` sets the button's accessible name and tooltip, which default to "Copy contents". When the wrapper holds an element with `data-ccb-copy`, the button copies that element's text exactly instead of reading a `<code>` element.

## Agent prompts

`AgentPrompt.astro` shows a natural-language prompt that readers paste into an AI agent. The component renders a light panel with a violet accent bar, a "Prompt" label, and a monospace field for the prompt text, so a prompt doesn't read as prose or as a code block. The copy button stays visible on every device, including touch screens and keyboard navigation.

The component needs `style.css` and `<CopyCodeButton />` in your layout, the same setup code blocks use. The component doesn't need the remark or rehype plugins. The figure carries the `not-prose` class, so Tailwind Typography leaves the panel's colors and margins alone, even when you import `style.css` into a lower cascade layer than the typography styles.

```mdx
import AgentPrompt from 'astro-better-code-blocks/AgentPrompt.astro';

<AgentPrompt
  title="Add login"
  prompt={`Add FusionAuth login to my Next.js app.
Use the hosted login pages and store the session in a cookie.`}
/>
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `prompt` | `string` | required | Prompt text. Line breaks and inner spacing render and copy as written |
| `title` | `string` | -- | Short description shown after the "Prompt" label, also added to the copy button's name |
| `copyButton` | `'header' \| 'field'` | `'header'` | Where the copy button sits: at the right end of the header bar, or inside the text field next to the prompt |
| `class` | `string` | -- | Extra class(es) added to the `<figure>` element |

The component removes blank lines around the prompt and the indentation every line shares, so you can indent a template literal to match your MDX. The text wraps, with no horizontal scroll. The copy button writes the text exactly as the page shows the text, with no added whitespace. Without JavaScript, the copy button doesn't render, and readers can still read and select the text.

The component renders a `<figure>` with a `<figcaption>` that names the prompt for screen readers. The copy button's name is "Copy prompt", or "Copy prompt: " plus the `title`. After a copy, a `role="status"` region announces "Copied". When the reader prefers reduced motion, the button and the "Copied!" label change without a fade.

Theme the panel with CSS custom properties. Each property has a `-dark` twin that applies under a `.dark` ancestor:

| Property | Light default | Dark default (`-dark`) | Controls |
|----------|---------------|------------------------|----------|
| `--ccb-prompt-bg` | `#faf5ff` | `#1c1628` | Panel background |
| `--ccb-prompt-color` | `#1f2937` | `#e5e7eb` | Prompt text color |
| `--ccb-prompt-text-bg` | `#ffffff` | `#110d19` | Background of the field that holds the prompt text |
| `--ccb-prompt-font` | `ui-monospace` stack | `ui-monospace` stack | Font of the prompt text |
| `--ccb-prompt-border` | `#ddd6fe` | `#3b2f5c` | Outer border and the border of the text field |
| `--ccb-prompt-accent` | `#7c3aed` | `#a78bfa` | Left accent bar and the copy button focus ring |
| `--ccb-prompt-label-color` | `#6d28d9` | `#c4b5fd` | Header icon, label, and title |
| `--ccb-prompt-btn-color` | `#5b21b6` | `#c4b5fd` | Copy button icon |
| `--ccb-prompt-btn-hover-bg` | `#6d28d9` | `#7c3aed` | Copy button background on hover and focus |
| `--ccb-prompt-btn-hover-color` | `#ffffff` | `#ffffff` | Copy button icon on hover and focus |
| `--ccb-prompt-tooltip-bg` | `#1f2937` | `#f8fafc` | Background of the "Copied!" label |
| `--ccb-prompt-tooltip-color` | `#ffffff` | `#0f172a` | Text color of the "Copied!" label |

---

## astro-better-code-snippet-extractor

A companion package for loading [Bluehawk](https://mongodb-university.github.io/Bluehawk/)-annotated code snippets and raw source files into Astro pages.

Useful when your code examples live in a separate tested project rather than inline in your docs.

### Install

```
npm install astro-better-code-snippet-extractor
```

### Astro integration

The package includes an Astro integration that runs `bluehawk snip` automatically at build time and dev server start, replacing any manual `bluehawk snip` script calls. Each subdirectory of the source directory gets its own run, and the runs happen in parallel.

In `astro.config.ts`:

```ts
import { extractedCodeSnippets } from 'astro-better-code-snippet-extractor';

export default defineConfig({
  integrations: [
    extractedCodeSnippets(),
    // ...
  ],
});
```

The integration hashes the source directory on each startup and skips re-running bluehawk if nothing has changed, so dev server restarts are fast.

Options:

| Option | Default | Description |
|--------|---------|-------------|
| `sourceDir` | `'extractedcode'` | Directory containing tested source projects, relative to the Astro project root |
| `outputDir` | `'src/generated-code-snippets'` | Where generated snippets are written |
| `ignore` | (common patterns) | Array of glob patterns forwarded to bluehawk `--ignore` |
| `plugin` | - | Optional bluehawk plugin path, relative to the project root |

If you use a custom bluehawk language plugin:

```ts
extractedCodeSnippets({ plugin: 'bluehawk-languages.js' })
```

### GitHub Actions templates

`templates/github-actions/` in the package repository contains three ready-to-copy workflow templates:

- `validate-snippets.yml` - validates Bluehawk annotations on PRs
- `test-extractedcode.yml` - runs `tests/test.sh` per changed directory on PRs (parallel matrix)
- `export-to-github.yml` - mirrors changed directories to external repos on push to main

Each template has `# REPLACE:` comments marking the parts you need to customize.

### Usage

```astro
---
import ExtractedCode from 'astro-better-code-snippet-extractor/ExtractedCode.astro';
---

<!-- Load a Bluehawk snippet (path contains ".snippet.") -->
<ExtractedCode
  src="myapp/login.snippet.login-handler.ts"
  lang="typescript"
  title="src/auth/login.ts"
/>

<!-- Load a raw source file -->
<ExtractedCode
  src="myapp/src/main.tsx"
  lang="tsx"
/>
```

### How it works

Paths containing `.snippet.` are resolved relative to `snippetRoot` (default: `src/generated-code-snippets`). All other paths are resolved relative to `sourceRoot` (default: `extractedcode`). Both defaults assume the standard Bluehawk workflow where you run `bluehawk snip` into `src/generated-code-snippets` and check in the annotated source under `extractedcode/`.

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `src` | `string` | required | Path to the file |
| `lang` | `string` | `'plaintext'` | Prism language identifier. `shell-session` adds a `$ ` prompt to each command, and the copy button skips the prompts |
| `title` | `string` | - | Optional title tab |
| `snippetRoot` | `string` | `src/generated-code-snippets` | Root for snippet files |
| `sourceRoot` | `string` | `extractedcode` | Root for source files |

### With titles

When a `title` is provided, `ExtractedCode` renders:

```html
<figure class="code-figure">
  <figcaption class="code-title">src/auth/login.ts</figcaption>
  <!-- Prism output here -->
</figure>
```

This matches the markup that `rehypeCodeBlocks` produces for inline code blocks with `title="..."`, so both render identically if you import `astro-better-code-blocks/style.css`.
