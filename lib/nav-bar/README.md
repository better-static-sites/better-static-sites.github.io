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

A closed menu stays out of the browser's find-in-page search (since `0.6.2`). The nav bar marks the panel of each closed dropdown, the section menu, and the theme selector `inert`, so a match in a menu item doesn't open the menu. Without JavaScript, the menus work as before and find-in-page still searches them.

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
<!-- checkbox drives sidebar open/close state via CSS :has(); keyboard and screen readers use it directly -->
<input type="checkbox" id="nav-sidebar-open" class="nav-sidebar-checkbox" aria-label="Open navigation">

<NavBar ...>
  <label slot="sidebar-toggle" for="nav-sidebar-open" class="nav-sidebar-toggle">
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
@media (min-width: 769px) { .nav-sidebar-checkbox, .nav-sidebar-toggle { display: none; } }
/* the checkbox is invisible, so its keyboard focus shows on the hamburger */
body:has(.nav-sidebar-checkbox:focus-visible) .nav-sidebar-toggle { outline: 2px solid currentColor; outline-offset: 2px; }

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

All colors, sizes, and the max-width are overridable. Set these on `:root` or any ancestor of `.nav-header`:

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

The following properties restyle the bar's shape, labels, and controls. Every default reproduces the plain bar, so you only set the ones you change.

| Property | Default | Description |
|----------|---------|-------------|
| `--nav-border-width` | `1px` | Header bottom border width. Set `0` to drop the border. |
| `--nav-header-padding` | `0` | Padding around the desktop and mobile bars, inside the header |
| `--nav-bar-bg` | `transparent` | Desktop and mobile bar background |
| `--nav-bar-border` | `none` | Desktop and mobile bar border (shorthand, such as `1px solid #ddd`) |
| `--nav-bar-radius` | `0` | Desktop and mobile bar corner radius |
| `--nav-bar-shadow` | `none` | Desktop and mobile bar `box-shadow` |
| `--nav-bar-backdrop` | `none` | Desktop and mobile bar `backdrop-filter`, such as `blur(16px)` |
| `--nav-desktop-padding` | `0.5rem 1rem` | Desktop bar padding |
| `--nav-scrim` | `none` | Background (shorthand) of a layer behind the bars, the header's `::before`. Paints nothing by default. |
| `--nav-scrim-inset` | `0` | Scrim `inset`. A negative bottom value extends the scrim below the header. |
| `--nav-scrim-mask` | `none` | Scrim `mask-image`, such as a gradient that fades the scrim out |
| `--nav-scrim-animation` | `none` | Scrim `animation` shorthand. Define the `@keyframes` in your stylesheet. |
| `--nav-scrim-timeline` | `auto` | Scrim `animation-timeline`, such as `scroll(root)` |
| `--nav-scrim-range` | `normal` | Scrim `animation-range` |
| `--nav-label-font` | `inherit` | Font family of the desktop links and dropdown labels, mobile pills, login link, and CTA |
| `--nav-label-size` | per element | Font size of the same labels. Defaults: `0.875rem` desktop links and login, `0.6875rem` mobile pills, `0.75rem` CTA. |
| `--nav-label-transform` | per element | `text-transform` of the same labels. Defaults: inherited on desktop links and login, `uppercase` on mobile pills and the CTA. |
| `--nav-label-tracking` | per element | `letter-spacing` of the same labels. Defaults: inherited on desktop links and login, `0.05em` mobile pills, `-0.025em` CTA. |
| `--nav-link-padding` | `0.25rem 0.75rem` | Desktop link and dropdown label padding |
| `--nav-link-radius` | `0` | Desktop link and dropdown label corner radius |
| `--nav-link-hover-text` | `var(--nav-hover)` | Desktop link and dropdown label text on hover, when open, and when current |
| `--nav-link-hover-bg` | `transparent` | Desktop link and dropdown label background on hover, when open, and when current |
| `--nav-link-chevron-offset` | `0.125rem` | Bottom margin of the desktop dropdown chevron |
| `--nav-link-chevron-offset-open` | `-0.125rem` | Bottom margin of the desktop dropdown chevron when open |
| `--nav-mobile-item-border-width` | `1px` | Mobile pill border width |
| `--nav-mobile-item-padding` | `0.375rem 0.5rem` | Mobile pill padding |
| `--nav-mobile-item-radius` | `0.25rem` | Mobile pill corner radius |
| `--nav-mobile-item-weight` | `600` | Mobile pill font weight |
| `--nav-mobile-item-hover-text` | `var(--nav-text)` | Mobile pill text on hover and when current |
| `--nav-mobile-item-open-text` | `var(--nav-mobile-item-text)` | Mobile dropdown pill text while its menu is open |
| `--nav-mobile-item-open-bg` | `var(--nav-mobile-item-bg)` | Mobile dropdown pill background while its menu is open |
| `--nav-login-border-width` | `0` | Login link border width. Set `1px` for an outlined button. |
| `--nav-login-border-color` | `currentColor` | Login link border color |
| `--nav-login-radius` | `0` | Login link corner radius |
| `--nav-login-padding` | `0 0.75rem` | Login link padding |
| `--nav-login-hover-text` | `var(--nav-hover)` | Login link text on hover |
| `--nav-login-hover-border-color` | `var(--nav-login-border-color)` | Login link border color on hover |
| `--nav-login-hover-bg` | `transparent` | Login link background on hover |
| `--nav-cta-radius` | `0.25rem` | CTA button corner radius |
| `--nav-cta-weight` | `800` | CTA button font weight |
| `--nav-icon-hover-bg` | `rgba(255,255,255,0.1)` | Icon button (search, theme) hover background |
| `--nav-search-icon` | `var(--nav-text)` | Search button icon color |
| `--nav-search-icon-hover` | `var(--nav-hover)` | Search button icon color on hover |
| `--nav-brand-title-size` | `1.5rem` | Section title font size |
| `--nav-brand-title-weight` | `700` | Section title font weight |
| `--nav-brand-sep-size` | `1.5rem` | Font size of the `/` between the logo and the section title |
| `--nav-focus` | `currentColor` | Keyboard focus ring on the theme selector controls |

Example:

```css
:root {
  --nav-hover: #7c3aed;
  --nav-cta-bg: #16a34a;
  --nav-cta-hover-bg: #15803d;
  --nav-max-width: 80rem;
}
```

### Floating bar

To float the bar as a rounded, frosted panel with a gap around it, set the bar properties. A scrim behind the bar hides the page content that scrolls through the gap:

```css
:root {
  --nav-bg: transparent;
  --nav-border-width: 0;
  --nav-header-padding: 0.25rem 0.75rem;
  --nav-bar-bg: rgb(255 255 255 / 0.6);
  --nav-bar-border: 1px solid rgb(15 23 42 / 0.1);
  --nav-bar-radius: 1rem;
  --nav-bar-shadow: 0 4px 24px rgb(15 23 42 / 0.1);
  --nav-bar-backdrop: blur(16px) saturate(1.4);
  --nav-scrim: #ffffff;
  --nav-scrim-inset: 0 0 -1rem 0;
  --nav-scrim-mask: linear-gradient(to bottom, #000 1.25rem, transparent);
}
```

### Uppercase monospace labels

```css
:root {
  --nav-label-font: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --nav-label-size: 0.75rem;
  --nav-label-tracking: 0.04em;
  --nav-label-transform: uppercase;
}
```

The theme selector's desktop summary and mobile toggle show a 2px focus ring in `--nav-focus` on keyboard focus.

## Dark mode

The stylesheet uses a `.dark` ancestor class (compatible with Tailwind's `darkMode: 'class'`). The dropdown panels switch background automatically when `.dark` is on `<html>` or any ancestor.

No `@media (prefers-color-scheme: dark)` rules are included. The built-in `ThemeSelector` handles setting the `.dark` class based on `localStorage` and OS preference.

## Mobile breakpoint

The desktop bar is shown at `min-width: 1024px`. Below that, the mobile bar is shown instead. This matches Tailwind's `lg` breakpoint. The breakpoint is not currently configurable via a CSS variable.

When the mobile bar runs out of room, the section, dropdown, and link pills shrink and cut off long labels with an ellipsis (since `0.6.1`). The breadcrumbs give up their space first. The sidebar toggle, the action buttons, and the dropdown menus keep their full size.
