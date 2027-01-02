# AstraVita Theme (plugin)

The **AstraVita bar**: one top menu on every site of the AstraVita network, in the AstraVita theme's design.

- Shown on the main site, every member site (whatever theme it uses), `wp-signup.php` and `wp-login.php`.
- Laid out like Facebook's top bar, in the AstraVita theme's colours, logo and fonts (Unbounded / Manrope).
- Left: logo and search. Centre: up to six icon tabs, with a name on hover and a red line under the open page.
- Right: menu grid, messages, notifications and account (or menu grid, **Log in** and **Join**).
- **Menu grid:** every link with a short description, in sections (People, Life Game, Market, AstraVita), and a **Create** side: post, group, Create my site.
- **Messages and notifications** open in a panel: the 8 latest conversations, and unread notifications. Ctrl-click, or no JavaScript, opens the BuddyPress page.
- **Live counts:** refresh every 30 seconds without reloading the page. Paused while the tab is hidden.
- **Phones:** the tabs move into the menu grid, and each panel fills the screen.
- The AstraVita theme hides its own header while the bar is on, so every page has the same top.

![Menu grid open on the Members page](docs/menu.png)

## Install

Network Admin → Plugins → upload → **Network Activate**. Site owners cannot turn it off.

## Menu

On the main site: **Appearance → Menus**, location **"AstraVita bar"**. The same menu is used on every site.
Links get an icon from their address (`/members/`, `/votes/`, `/about/` …). Six are tabs: Activity, Members, Market, Events, Votes and Medals come first (`TAB_ORDER` in `class-bar.php`). To choose a tab yourself, give the menu item the CSS class `tab`. All links are in the menu grid, by section.

WordPress adds every new page to the menu by itself, so the bar leaves out links to log in or register (there are buttons for that) and second copies such as `/links-2/` beside `/links/`.

With [AstraVita Hub](https://github.com/kangarooo/astravita.pro-hub) on, the modules' links get their icon and text from the Hub, and what a member can make there is shown under **Create** and in Ctrl+K. Another plugin can add to a link in the filter `avtp_bar_items`: `'section' => 'People'` and `'create' => array( 'label' => 'Listing', 'url' => '…' )`.

- **Sections:** put links under another link (sub-items) and that link's name becomes a section of the grid. Links without sub-items go to a section by their icon.
- **Text under a name:** the menu item's *Description* (switch it on in Screen Options). Known icons have a default text.

To choose another icon, use a CSS class on the menu item: `icon-home`, `icon-activity`, `icon-members`, `icon-groups`, `icon-theatre`, `icon-events`, `icon-learn`, `icon-votes`, `icon-shop`, `icon-site`, `icon-projects`, `icon-contact`, `icon-about`, `icon-join`, `icon-links`.

Without a menu: Home, BuddyPress Activity / Members / Groups, and the pages `theatre`, `events`, `learn`, `votes`, `shop` when they exist.

## Works with

- **AstraVita ID** (optional): kids accounts see only the theatre; "Create my site" and "My site" buttons, and the Smart-ID icon in **Join**.
- **BuddyPress** (optional): activity / members / groups links, message and notification counts.

## Ctrl+K menu

**Ctrl+K** (⌘K on a Mac) opens one menu with everything, and **Esc** closes it. The bar's search field opens it too. It works on every site of the network and on outside pages with the bar.

![The Ctrl+K menu on the main page](docs/search.png)

- All links of the bar, own links, Create, account pages and "Copy the link to this page".
- Results while typing: members, groups and published pages of the main site. Kids accounts, hidden groups, drafts and password-protected pages are never shown.
- **Network Admin → Search:** the key, what a first visit shows, keywords and shortcuts for every link, and own links.
- Keywords work with and without marks (`zinas` finds `ziņas`). A shortcut is two or three keys one after another (`g m`), or a key with Ctrl or Alt. It chooses the line in the menu; Enter opens it.
- **First visit:** the menu comes out of the search field once, goes back into it, and a sign shows Ctrl+K. It never covers the page after that, and any scroll, Esc or click ends it early. Remembered in the browser.
- **On outside pages** there is no introduction, the visitor counts as logged out, and only Ctrl+K works, not `g m`. A page that already uses Ctrl+K keeps it.
- Kids accounts don't get the menu.
- **Keywords:** with [AstraVita Search](https://github.com/kangarooo/astravita.pro-search) 1.0.0 the menu also takes `!w Rīga` (opens Wikipedia), `?topic` (research), and each person's own keywords and key shortcuts. Own shortcuts win over the menu's.
- **Same tab or new tab:** AstraVita and member sites on its subdomains open in the same tab. Every other website opens in a new tab and has a ↗. The menu stays open behind it, so several can be opened one after another.

### Add-ons

Another plugin can put rows in the menu. All parts are optional, and an error in one doesn't break the menu:

```js
(window.AstraVitaSearchAddons = window.AstraVitaSearchAddons || []).push({
  placeholder: 'Text in the empty field',
  icons: { name: '<svg…>' },
  home: () => [{ name: 'Section', rows: [] }],          // nothing typed
  rows: (q) => ({ first: [], after: [], only: false, wide: false }), // sections above and below the menu's own; only: nothing else, and no request to the server
  shortcuts: () => [{ shortcut: 'g y', url: '…' }],     // or fill: 'text'
});
```

A row is `{ title, url, about, icon, chip, shortcut }`, or `run()` instead of `url`. `AstraVitaSearch.fill('text')`, `.panel(element)` and `.refresh()` control the window. For outside pages, add the script with the PHP filter `avtp_embed_search_js`.

## On GitHub Pages and other sites

GitHub Pages cannot run PHP, so astravita.pro builds the bar and other pages load the result with one line in `<head>`:

```html
<script src="https://astravita.pro/astravita-bar.js" onerror="var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/kangarooo/astravita-meta-menu@main/embed/astravita-bar.js';document.head.appendChild(s)" defer></script>
```

- **Changes arrive by themselves.** The script is made from `includes/class-bar.php`, `assets/bar.css`, `assets/embed.*` and the menu under Appearance → Menus. After the plugin is updated on astravita.pro, or the menu is saved, other pages follow within about 5 minutes. Nobody has to change their line.
- **No reload.** Menu links and search open in a panel under the bar (`#astravita/members/` in the address). Back, forward and shared links work. Login, sign-up, downloads and other sites take the whole window.
- **Your own fixed menu.** The bar is 64px high and moves the page down. A page with its own fixed or sticky top can use `top:var(--astravita-bar,0px)`; without the bar that is 0. The page also gets a `resize` event when the bar appears.
- **Private.** The bar and the panel always show the logged-out view, because the page around them belongs to someone else.
- **Fallback.** If astravita.pro does not answer, the line loads the saved copy `embed/astravita-bar.js` from this repository. GitHub refreshes that copy every day (`.github/workflows/save-copy.yml`). In the saved copy links open normally, without the panel.

Where things are kept: the **links** in the main site's database (Appearance → Menus), the **design** in this repository. Nothing is saved in the plugin folder, because an update replaces it.

## Filters

- `avtp_show_bar` (bool) – hide the bar on some pages.
- `avtp_search_active` (bool), `avtp_search_sections` (array) – the Ctrl+K menu. In JavaScript: `AstraVitaSearch.open('text')`, `AstraVitaSearch.close()`.
- `avtp_bar_items` (array) – change the centre links.
- REST (not a filter), only for logged-in members: `avtp/v1/counts`, `avtp/v1/panel/messages`, `avtp/v1/panel/notifications` (panels are closed to kids accounts).
- `avtp_counts_interval` (int, seconds, default 30).

## For the page

When the first-visit introduction of the menu ends, `<html>` gets `data-menu-intro="done"` and the document the event `astravita:menu-intro`. While it is still to come, the value is `wait`. The front page wall of the theme starts after it.

## 0.8.0: every menu has one job
| Where | What |
| --- | --- |
| Top bar | search, share, messages, notifications, account |
| Left side | places by section. Opens on hover, or stays open with the pin |
| Right side | **Today**: what to tick, tasks, friends online, invite |
| Phone | a bar at the bottom instead of the sides |
| Star (Auseklis) | eight rays, eight things to start. Click, or press, slide and let go |

The sides are for members, on the main site, from 1101 px. Pinned, hidden and last opened are kept by the browser (`localStorage`), nothing in the database. Themes can use `--avtp-left`, `--avtp-right` and `--avtp-bottom`.

For plugins: filters `astravita_today`, `avtp_wheel`, `avtp_share`, `avtp_show_sides`; see the top of `includes/class-sides.php`. After a tick the page gets the event `astravita:today`.

## 0.9.0: the look everywhere, menus away, arrows
- **Look:** the bar takes colours and form from the theme's `assets/css/bar.css`, also on members' sites with another theme and on pages outside WordPress. The choice is the cookie `astravita_look` for the whole domain.
- **Hide the menus** (Alt M): full screen, with a small sign that says Ctrl K. Remembered in the tab.
- **Deep thinking** (Alt K): one place at a time. Left and right: the next one. Down or Enter: a level deeper. Up or Esc: a level back. On the page the arrows go from part to part, and the rest goes away. Each part rises out of the depth while small things of the look (stars, petals, stitches, amber, bubbles, pen stars) fly in and frame it: fewer in the light version, none with reduced motion, in Minimal and in Accessible. Sky and decoration never count as a part. Vote pop-ups wait outside.
- **Arrows in the menus** go to the nearest link in that direction.

## 0.10.0
- Visitors have the same side of places as members, on every page but the front page. On wide screens the names are open until somebody closes the side.
- Visitors do not see WordPress's own grey bar: it repeated Log in and Join.
- Groups are in the menu even when the menu in wp-admin forgot them. Share has its name beside the picture.

## 0.11.0
**Just type:** when nobody is writing in a field, any letter or number opens the menu with it, like a command line. Nothing opens by itself: a shortcut (`g m`, `f`, `d`) only chooses its line, and Enter goes there. `g` lists every place with its keys. Alt M (full screen) and Alt K (deep thinking) still work at once. The menu grid has a switch for it. A page that needs letters itself puts `data-own-keys` on its element. Ctrl F stays what it is in every browser.

Other code adds commands: `(window.AstraVitaCommands = window.AstraVitaCommands || []).push(() => [{ title, about, icon, keywords, shortcut, command: true, typed: true, run }])`. `typed`: only shown when it is searched for.

## 0.12.0: everything once, and it moves
- **Left side:** stands open at the first page of a visit, slides in after two seconds or at the first click, and the page itself does not move, comes out under the mouse or the keyboard. The pin keeps it open. Coloured tiles; a number says how many new things a place has since this browser opened it (`GET avtp/v1/news`, filter `avtp_news`).
- **Every link once on a wide screen:** the places are on the left, so the menu grid is not shown there; what a member can make is only behind the star; profile, settings and how the screen looks are only in the account menu. WordPress's grey bar is not shown on the site: "Site admin" and "Edit this page" are in the account menu (filter `avtp_keep_admin_bar` brings it back).
- **Bell:** who did it with a face, New and Earlier, All and Unread, "Mark all as read". A friend request is answered right there. Messages are only in the messages list. Something new pops out in the corner.
- Pages that a shop makes (cart, checkout, my-account) do not go into the menu by themselves.
- Test: `python3 tests/menu.py "<wp-cli>" http://127.0.0.1:8899`.

## 0.16.0: from site to site at once
- **Between the sites of the network** (`astravita.pro`, `name.astravita.pro`) the page is made ready while the mouse rests on its link (`assets/go.js`), and shows at once in Chrome and Edge. Sites answer with the header `Supports-Loading-Mode: credentialed-prerender`. Never for links that log in or out, pay, change something or mark things as read.
- **On a site with another theme** links within the site are made ready too, pages fade into each other and the bar stands still.
- **With the AstraVita theme** pages open without a reload: deep thinking goes on there (event `astravita:page`), and a place counts as seen only when it is really open.
