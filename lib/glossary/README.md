# astro-better-glossary

A JSON glossary for Astro sites. Write `[[term]]` in MDX, and the term renders as a link to its page, with the definition in a tooltip that works with a keyboard and a screen reader. The `<Glossary>` component renders every entry on one page. An unknown term fails the build and suggests the closest matches.

## Installation

```sh
npm install astro-better-glossary
```

## Setup

Create a glossary file. Each key is the full name of a term:

```json
{
  "JSON Web Token": {
    "definition": "A signed, URL-safe token that carries claims. See [RFC 7519](https://www.rfc-editor.org/rfc/rfc7519).",
    "link": "/concepts/tokens",
    "abbreviations": ["JWT"]
  }
}
```

Add the integration, and add the plugin to every markdown processor that renders MDX. Use the remark plugin with the unified processor, or the Sätteri plugin with Sätteri:

```js
// astro.config.mjs
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import glossary from 'astro-better-glossary';
import { remarkGlossaryTerms } from 'astro-better-glossary/remark';
// with Sätteri: import { glossaryTerms } from 'astro-better-glossary/satteri';

const terms = { file: 'src/data/glossary.json', path: '/glossary' };
const processor = unified({ remarkPlugins: [[remarkGlossaryTerms, terms]] });
// with Sätteri: satteri({ mdastPlugins: [glossaryTerms(terms)] })

export default defineConfig({
  markdown: { processor },
  integrations: [mdx({ processor }), glossary(terms)],
});
```

The plugin imports the term component into each document that uses a term, so you don't need to import anything.

## Writing Terms

```md
Each [[JSON Web Token]] carries claims.
Send the [[JWT]] in the header.
Each [[JSON Web Token::token]] expires.
```

The name can be the term, an alias, or an abbreviation, in any case. Add `::` and a label to show different text. Terms work in MDX only. A term inside a heading or a link fails the build.

In an `.astro` file, use the component:

```astro
---
import GlossaryTerm from 'astro-better-glossary/GlossaryTerm.astro';
---
<GlossaryTerm term="JWT" />
```

## Glossary Page

Create the page at the `path` you configured:

```mdx
import Glossary from 'astro-better-glossary/Glossary.astro';

<Glossary />
```

To render extra entry fields, allow the fields with the `fields` option and pass a function as the child. The function's output appears at the bottom of each card:

```mdx
<Glossary>{(entry) => entry.status && <StatusBadge status={entry.status} />}</Glossary>
```

The glossary's link styles don't reach the function's output, so a badge or other component keeps its own styles.

Pass `listClass="not-prose"` when the page uses Tailwind Typography.

## Entry Fields

| Field | Description |
|---|---|
| `definition` | Required. One or two sentences. Inline markdown works: links, code, bold, and italics. Tooltips show link text without the link, because keyboard focus can't reach a tooltip. |
| `link` | Required. The page that explains the term. A term links to its glossary entry instead when `link` is external or points to the current page. |
| `abbreviations` | Optional array of abbreviations that also resolve to the term. |
| `aliases` | Optional array of other names that resolve to the term. |
| `standards` | Optional array of `{ name, url }` for the specifications that define the term. |

## Options

The integration and both plugins take the same options object.

| Option | Description |
|---|---|
| `file` | Required. Path to the glossary JSON, relative to the project root. |
| `path` | Required. URL of the glossary page. |
| `fields` | Extra entry fields to allow, such as `["status"]`. Any other unknown field fails the build. |
| `linkPattern` | A RegExp every `link` must match. The default allows root-relative paths and `https://` URLs. |
| `validateEntry` | `(id, entry) => message` to check extra fields. Return an error message to fail the build. |
| `help` | A line appended to every build error, such as where your docs explain glossary terms. |

## Styling

The components import `astro-better-glossary/styles.css`. Override the custom properties to match your site. The defaults use `light-dark()`, which follows the page's `color-scheme`:

```css
:root {
  --glossary-accent: light-dark(#4338ca, #818cf8);
  --glossary-tooltip-bg: light-dark(#0f172a, #334155);
}
```

The package sets its defaults on `:where(:root)`, so a plain `:root` rule in your stylesheet wins in any load order. The stylesheet reads the following custom properties:

| Property | Default | Controls |
|----------|---------|----------|
| `--glossary-accent` | `light-dark(#4338ca, #818cf8)` | Dotted underline on terms and the color of links in glossary entries |
| `--glossary-tooltip-bg` | `light-dark(#0f172a, #334155)` | Tooltip background |
| `--glossary-tooltip-fg` | `#ffffff` | Tooltip text |
| `--glossary-tooltip-max-width` | `24rem` | Tooltip maximum width |
| `--glossary-tooltip-z` | `100` | Tooltip stacking order |
| `--glossary-tooltip-shadow` | `0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)` | Tooltip `box-shadow`, such as a drop shadow or a ring |
| `--glossary-entry-bg` | `light-dark(#ffffff, #0f172a)` | Glossary entry card background |
| `--glossary-entry-border` | `light-dark(#cbd5e1, #475569)` | Glossary entry card border |
| `--glossary-entry-text` | `light-dark(#334155, #cbd5e1)` | Entry definition text |
| `--glossary-entry-muted` | `light-dark(#475569, #94a3b8)` | Entry metadata text |
| `--glossary-entry-min-width` | `16rem` | Minimum card width in the default auto-fill grid |
| `--glossary-entry-link-hover` | `--glossary-accent` | Hover color of links in glossary entries |
| `--glossary-list-columns` | `repeat(auto-fill, minmax(min(var(--glossary-entry-min-width), 100%), 1fr))` | `grid-template-columns` of the glossary list. Set the property in media queries for fixed column counts. |

To reuse the tooltip styles in other components, import the stylesheet globally. Give each reused tooltip an inline `style="display: none"` and a `data-nosnippet` attribute, as `<GlossaryTerm>` does. The inline style keeps the definition out of reader views, such as Firefox Reader View, and `data-nosnippet` keeps the definition out of Google search snippets.
