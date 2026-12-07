# astro-better-nav-bar

Configurable sticky navigation bar for Astro. Includes a logo slot, section title, dropdown menus, theme selector, search button, login link, and CTA button. No Tailwind required -- all styles are plain CSS with configurable custom properties.

## Installation

```
npm install astro-better-nav-bar
```

Import the stylesheet once in your root layout:

```astro
---
import 'astro-better-nav-bar/style.css';
---
```

## Basic usage

```astro
---
import { NavBar } from 'astro-better-nav-bar';
import MyLogo from './MyLogo.astro';
---

<NavBar
  sectionTitle="Docs"
  sectionTitleHref="/docs"
  dropdowns={[
    { label: 'Products', items: [
      { name: 'Overview', href: '/products' },
      { name: 'Pricing', href: '/pricing' },
    ]},
    { label: 'Resources', items: [
      { name: 'Blog', href: '/blog' },
      { name: 'Community', href: '/community' },
    ]},
  ]}
  loginHref="https://account.example.com/"
  ctaHref="/contact"
  ctaLabel="Get a demo"
  showSearch
>
  <MyLogo slot="logo" />
</NavBar>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `logoHref` | `string` | `'/'` | URL the logo links to |
| `logoAriaLabel` | `string` | `'Home'` | Accessible label for the logo link |
| `sectionTitle` | `string` | — | Text shown next to the logo (e.g. "Docs", "Blog") |
| `sectionTitleHref` | `string` | `'/'` | URL the section title links to |
| `sections` | `{ name: string; href: string; current?: boolean }[]` | `[]` | When set, the section title opens a menu of these links instead of linking to `sectionTitleHref`. On mobile, the menu renders as the first pill. Mark the active section with `current: true`. |
| `links` | `{ name: string; href: string }[]` | `[]` | Plain links shown before the dropdowns, on desktop and mobile. A link is marked `data-current` on every page whose path starts with its `href`. |
| `dropdowns` | `NavDropdown[]` | `[]` | Dropdown menus; see shape below |
| `showThemeSelector` | `boolean` | `true` | Show the built-in Light/Dark/System theme selector |
| `showSearch` | `boolean` | `false` | Show a search icon button |
| `searchPosition` | `'start' \| 'end'` | `'start'` | Where the `search` slot renders on desktop. `start` puts the field after the section title. `end` puts the field before the theme selector, and the links and dropdowns move next to the section title. Focus order follows the visual order in both cases. |
| `loginHref` | `string` | — | If provided, renders a login link |
| `loginLabel` | `string` | `'Log In'` | Text for the login link |
| `ctaHref` | `string` | — | If provided, renders a CTA button |
| `ctaLabel` | `string` | `'Get a demo'` | Text for the CTA button |
| `breadcrumbs` | `{ title: string; href: string }[]` | `[]` | Mobile breadcrumb trail shown in the mobile bar |

### NavDropdown shape

```ts
interface NavDropdown {
  label: string;
  items: { name: string; href: string; current?: boolean }[];
}
```

An item with `current: true` renders with `aria-current="true"` and a bold, accent-colored label.

Dropdowns with zero items are silently omitted.

## Slots

| Slot | Description |
|------|-------------|
| `logo` | Logo SVG or image. Rendered inside a link to `logoHref`. |
| `sidebar-toggle` | Optional button to open a docs sidebar. Rendered at the left of the mobile bar. |
| `extra-actions` | Additional items injected before the search/theme/login/CTA cluster in the desktop action area. |
| `search` | Optional search field rendered on desktop, after the section title or before the theme selector (see `searchPosition`). When filled, it replaces the desktop search icon; the mobile icon still shows if `showSearch` is `true`. |

## Section title per page

Pass `sectionTitle` and `sectionTitleHref` as props from each layout or page to change the label that appears next to the logo:

```astro
<!-- docs layout -->
<NavBar sectionTitle="Docs" sectionTitleHref="/docs" ...>

<!-- blog layout -->
<NavBar sectionTitle="Blog" sectionTitleHref="/blog" ...>
```

## Search button

When `showSearch` is `true`, a search icon button appears in both the desktop and mobile action areas. The button carries `data-widget="search-button"` and dispatches no events itself -- wire up your own search handler:

```js
document.querySelectorAll('[data-widget="search-button"]').forEach(btn => {
  btn.addEventListener('click', () => openSearch());
});
```

To show a full search field on desktop instead of the icon, put it in the `search` slot. It renders after the section title and takes up to `18rem`. The mobile bar keeps the icon button:

```astro
<NavBar sectionTitle="Docs" showSearch>
  <MyLogo slot="logo" />
  <MySearchField slot="search" />
</NavBar>
```

## Theme selector

The built-in theme selector stores the chosen theme in `localStorage` under the key `theme` and toggles the `.dark` class on `<html>`. On desktop it renders as a dropdown with Light, Dark, and System options. On mobile it renders as a single toggle button (moon/sun icon).

`ThemeSelector` is also exported as a standalone component if you need it outside the nav:

```astro
---
import { ThemeSelector } from 'astro-better-nav-bar';
---
<ThemeSelector />
```

## Sidebar toggle

The `sidebar-toggle` slot renders at the left of the mobile bar (hidden on desktop). Use it to place a hamburger that opens a collapsible docs sidebar.

The recommended approach is CSS-only using a hidden checkbox and `:has()`. No JavaScript required.

In your layout:

```astro
---
// layout.astro
---
<!-- checkbox drives sidebar open/close state via CSS :has() -->
<input type="checkbox" id="nav-sidebar-open" class="nav-sidebar-checkbox" aria-hidden="true">

<NavBar ...>
  <label slot="sidebar-toggle" for="nav-sidebar-open" class="nav-sidebar-toggle" aria-label="Open navigation">
    <!-- hamburger icon -->
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M1 2.75A.75.75 0 011.75 2h12.5a.75.75 0 010 1.5H1.75A.75.75 0 011 2.75zm0 5A.75.75 0 011.75 7h12.5a.75.75 0 010 1.5H1.75A.75.75 0 011 7.75zm0 5a.75.75 0 01.75-.75h12.5a.75.75 0 010 1.5H1.75a.75.75 0 01-.75-.75z"/>
    </svg>
  </label>
</NavBar>

<!-- clicking the backdrop label unchecks the checkbox, closing the sidebar -->
<label class="sidebar-backdrop" for="nav-sidebar-open" aria-hidden="true"></label>

<aside class="doc-sidebar">...</aside>
```

In your CSS:

```css
.nav-sidebar-checkbox { position: fixed; opacity: 0; pointer-events: none; width: 0; height: 0; }

/* style the label to look like an icon button */
.nav-sidebar-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 1.75rem;
  width: 1.75rem;
  border-radius: 0.25rem;
  color: var(--nav-text, #fff);
  cursor: pointer;
}
/* hide when sidebar is already visible inline */
@media (min-width: 769px) { .nav-sidebar-toggle { display: none; } }

.sidebar-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 39;
  background: rgba(0, 0, 0, 0.4);
  cursor: pointer;
}

@media (max-width: 768px) {
  .doc-sidebar {
    position: fixed;
    left: 0; top: 3.75rem; bottom: 0;
    z-index: 40;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
  }
  body:has(.nav-sidebar-checkbox:checked) .doc-sidebar { transform: translateX(0); }
  body:has(.nav-sidebar-checkbox:checked) .sidebar-backdrop { display: block; }
}
```

## CSS custom properties

All colors and the max-width are overridable. Set these on `:root` or any ancestor of `.nav-header`:

| Property | Default | Description |
|----------|---------|-------------|
| `--nav-bg` | `#000000` | Header background |
| `--nav-border` | `#404040` | Header bottom border |
| `--nav-text` | `#ffffff` | Primary nav text |
| `--nav-text-muted` | `#a3a3a3` | Muted text (breadcrumbs, separator) |
| `--nav-hover` | `#a3a3a3` | Hover color for links and icons |
| `--nav-mobile-item-bg` | `#171717` | Mobile dropdown pill background |
| `--nav-mobile-item-border` | `#525252` | Mobile dropdown pill border |
| `--nav-mobile-item-text` | `#e5e5e5` | Mobile dropdown pill text |
| `--nav-mobile-item-hover-bg` | `#404040` | Mobile dropdown pill hover and current background |
| `--nav-dropdown-bg` | `#ffffff` | Dropdown panel background |
| `--nav-dropdown-bg-dark` | `#000000` | Dropdown panel background in dark mode |
| `--nav-dropdown-border` | `#737373` | Dropdown panel border |
| `--nav-dropdown-text` | `#171717` | Dropdown item text |
| `--nav-dropdown-hover-bg` | `#f5f5f5` | Dropdown item hover background |
| `--nav-dropdown-hover-text` | `#000000` | Dropdown item hover text |
| `--nav-dropdown-border-dark` | `#404040` | Dropdown panel border in dark mode |
| `--nav-dropdown-text-dark` | `#e5e5e5` | Dropdown item text in dark mode |
| `--nav-dropdown-hover-bg-dark` | `#262626` | Dropdown item hover background in dark mode |
| `--nav-dropdown-hover-text-dark` | `#ffffff` | Dropdown item hover text in dark mode |
| `--nav-cta-bg` | `#ffffff` | CTA button background |
| `--nav-cta-hover-bg` | `#d4d4d4` | CTA button hover background |
| `--nav-cta-text` | `#000000` | CTA button text |
| `--nav-max-width` | `90rem` | Maximum width of the desktop bar content |

Example:

```css
:root {
  --nav-hover: #7c3aed;
  --nav-cta-bg: #16a34a;
  --nav-cta-hover-bg: #15803d;
  --nav-max-width: 80rem;
}
```

## Dark mode

The stylesheet uses a `.dark` ancestor class (compatible with Tailwind's `darkMode: 'class'`). The dropdown panels switch background automatically when `.dark` is on `<html>` or any ancestor.

No `@media (prefers-color-scheme: dark)` rules are included. The built-in `ThemeSelector` handles setting the `.dark` class based on `localStorage` and OS preference.

## Mobile breakpoint

The desktop bar is shown at `min-width: 1024px`. Below that, the mobile bar is shown instead. This matches Tailwind's `lg` breakpoint. The breakpoint is not currently configurable via a CSS variable.
