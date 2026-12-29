# AstraVita Theme (plugin)

The **AstraVita bar**: one top menu on every site of the AstraVita network, in the AstraVita theme's design.

- Shown on the main site, every member site (whatever theme it uses), `wp-signup.php` and `wp-login.php`.
- Design taken from the [AstraVita theme](https://github.com/kangarooo/astravita.pro) header: glass bar, the AstraVita logo mark, Unbounded / Manrope fonts, pill links with the red dot, gold **Join** button.
- Left: logo and search. Centre: main links. Right: Create my site / My site, messages, notifications, account menu (or **Log in** / **Join**).
- **Live counts:** unread messages and notifications refresh every 30 seconds without reloading the page (REST endpoint `avtp/v1/counts`, only for logged-in members). Paused while the tab is hidden, refreshed when it comes back. The menu itself is built on the server.
- The AstraVita theme hides its own header while the bar is on, so every page has the same top.

## Install

Network Admin → Plugins → upload → **Network Activate**. Site owners cannot turn it off.

## Menu

On the main site: **Appearance → Menus**, location **"AstraVita bar"**. The same menu is used on every site.
Links get an icon from their address (`/members/`, `/votes/`, `/about/` …). On screens under 1300px (1400px with seven links or more) the links are behind a menu button. To choose another icon, use a CSS class on the menu item: `icon-home`, `icon-activity`, `icon-members`, `icon-groups`, `icon-theatre`, `icon-events`, `icon-learn`, `icon-votes`, `icon-shop`, `icon-site`, `icon-projects`, `icon-contact`, `icon-about`, `icon-join`, `icon-links`.

Without a menu: Home, BuddyPress Activity / Members / Groups, and the pages `theatre`, `events`, `learn`, `votes`, `shop` when they exist.

## Works with

- **AstraVita ID** (optional): kids accounts see only the theatre; "Create my site" and "My site" buttons.
- **BuddyPress** (optional): activity / members / groups links, message and notification counts.

## On GitHub Pages and other sites

GitHub Pages cannot run PHP, so astravita.pro builds the bar and other pages load the result with one line in `<head>`:

```html
<script src="https://astravita.pro/astravita-bar.js" onerror="var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/kangarooo/astravita-meta-menu@main/embed/astravita-bar.js';document.head.appendChild(s)" defer></script>
```

- **Changes arrive by themselves.** The script is made from `includes/class-bar.php`, `assets/bar.css`, `assets/embed.*` and the menu under Appearance → Menus. After the plugin is updated on astravita.pro, or the menu is saved, other pages follow within about 5 minutes. Nobody has to change their line.
- **No reload.** Menu links and search open in a panel under the bar (`#astravita/members/` in the address). Back, forward and shared links work. Login, sign-up, downloads and other sites take the whole window.
- **Private.** The bar and the panel always show the logged-out view, because the page around them belongs to someone else.
- **Fallback.** If astravita.pro does not answer, the line loads the saved copy `embed/astravita-bar.js` from this repository. GitHub refreshes that copy every day (`.github/workflows/save-copy.yml`). In the saved copy links open normally, without the panel.

Where things are kept: the **links** in the main site's database (Appearance → Menus), the **design** in this repository. Nothing is saved in the plugin folder, because an update replaces it.

## Filters

- `avtp_show_bar` (bool) – hide the bar on some pages.
- `avtp_bar_items` (array) – change the centre links.
- `avtp_counts_interval` (int, seconds, default 30).
