/* AstraVita bar. Made by the AstraVita menu plugin; do not copy, link to it. */
(function (config) {
	'use strict';
	if (window.astravitaBar || !config.html) {
		return;
	}
	window.astravitaBar = true;

	// Loaded from the saved copy? Then our server is probably down, and links just open normally.
	var saved = !!document.currentScript && new URL(document.currentScript.src).origin !== new URL(config.home).origin;
	var HASH = '#astravita';
	var home = new URL(config.home);
	var bar, panel, frame, back, full, timer, opener;
	var shown = null; // The address in the panel, or null while it is closed.
	var overflow = '';

	/** Pages the panel may show: public pages of the main site. Everything else opens normally. */
	function inPanel(address) {
		var url;
		if (saved) { return null; }
		try { url = new URL(address, home); } catch (e) { return null; }
		var path = url.pathname;
		if (url.origin !== home.origin || path.indexOf(home.pathname) !== 0 || /\/(wp-login\.php|wp-signup\.php|wp-activate\.php|wp-admin|wp-json)(\/|$)/.test(path) || /\.(?!html?$|php$)[a-z0-9]{2,5}$/i.test(path)) {
			return null;
		}
		url.searchParams.delete('avtp_framed');
		return url;
	}

	function toHash(url) {
		return HASH + '/' + (url.pathname + url.search).slice(home.pathname.length);
	}
	function fromHash() {
		return location.hash.indexOf(HASH + '/') === 0 ? inPanel(home.pathname + location.hash.slice(HASH.length + 1)) : null;
	}
	function framedAddress(url) {
		var u = new URL(url.href);
		u.searchParams.set('avtp_framed', '1');
		return u.href;
	}

	function mark(url) {
		bar.querySelectorAll('.avtp-nav a, .avtp-more .avtp-menu a').forEach(function (a) {
			var link = new URL(a.href);
			var on = !!url && link.origin === home.origin && (link.pathname === home.pathname ? url.pathname === home.pathname && !url.search : url.pathname.indexOf(link.pathname) === 0);
			a.classList.toggle('is-active', on);
			if (on) { a.setAttribute('aria-current', 'page'); } else { a.removeAttribute('aria-current'); }
		});
	}

	function show(url) {
		var first = !shown;
		shown = url;
		panel.classList.remove('is-ready');
		if (first) {
			panel.hidden = back.hidden = full.hidden = false;
			overflow = document.documentElement.style.overflow;
			document.documentElement.style.overflow = 'hidden';
		}
		// replace(): the browser's Back button then has one step per page, not two.
		if (frame.isConnected) {
			frame.contentWindow.location.replace(framedAddress(url));
		} else {
			frame.src = framedAddress(url);
			panel.appendChild(frame);
		}
		mark(url);
		bar.querySelectorAll('details[open]').forEach(function (d) { d.open = false; });
		clearTimeout(timer);
		// If the page can't be shown in the panel, open it the normal way.
		timer = setTimeout(function () { location.href = shown.href; }, 12000);
	}

	function hide() {
		clearTimeout(timer);
		shown = null;
		panel.hidden = back.hidden = full.hidden = true;
		panel.classList.remove('is-ready');
		frame.remove();
		document.documentElement.style.overflow = overflow;
		mark(null);
		if (opener && opener.isConnected) { opener.focus(); }
	}

	function open(url, from) {
		opener = from || opener;
		history.pushState(history.state, '', toHash(url));
		show(url);
	}

	function followHash() {
		var url = fromHash();
		if (url) {
			if (!shown || shown.href !== url.href) { show(url); }
		} else if (shown) {
			hide();
		}
	}

	function onClick(event) {
		var link = event.target.closest('a[href]');
		if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		if (link.classList.contains('avtp-brand')) { // The logo always leads to AstraVita itself.
			return;
		}
		var url = inPanel(link.href);
		if (url) {
			event.preventDefault();
			open(url, link);
		}
	}

	function onSearch(event) {
		var form = event.target.closest('.avtp-search');
		if (form) {
			event.preventDefault();
			var url = new URL(home.href);
			url.searchParams.set('s', form.elements.s.value);
			open(url, form.elements.s);
		}
	}

	/** The page in the panel tells which address it shows. */
	function onMessage(event) {
		if (!shown || event.origin !== home.origin || event.source !== frame.contentWindow || !event.data || event.data.astravita !== 'ready') {
			return;
		}
		var url = inPanel(event.data.url);
		if (!url) {
			return;
		}
		clearTimeout(timer);
		shown = url;
		frame.title = 'AstraVita: ' + String(event.data.title || '').slice(0, 200);
		full.href = url.href;
		history.replaceState(history.state, '', toHash(url));
		mark(url);
		if (!panel.classList.contains('is-ready')) {
			panel.classList.add('is-ready');
			frame.focus();
		}
	}

	function round(tag, label, icon) {
		var el = document.createElement(tag);
		el.className = 'avtp-round';
		el.title = label;
		el.setAttribute('aria-label', label);
		el.innerHTML = icon;
		el.hidden = true;
		return el;
	}

	function start() {
		var host = document.createElement('astravita-bar');
		var root = host.attachShadow({ mode: 'open' });
		root.innerHTML = '<style>' + config.css + '</style>' + config.html + '<div class="avtp-panel" hidden></div>';
		bar = root.getElementById('avtp-bar');
		panel = root.querySelector('.avtp-panel');
		if (!bar) {
			return;
		}
		var style = document.createElement('style');
		style.textContent = config.fonts + 'html{margin-top:' + config.height + 'px!important;scroll-padding-top:' + config.height + 'px}';
		document.head.appendChild(style);

		frame = document.createElement('iframe');
		frame.title = 'AstraVita';
		back = round('button', 'Back to this site', config.back);
		back.type = 'button';
		full = round('a', 'Open on ' + home.host, config.full);
		var right = bar.querySelector('.avtp-right');
		right.prepend(back, full);

		back.addEventListener('click', function () {
			history.pushState(history.state, '', location.pathname + location.search);
			hide();
		});
		root.addEventListener('click', onClick);
		if (!saved) {
			root.addEventListener('submit', onSearch);
			window.addEventListener('message', onMessage);
			window.addEventListener('popstate', followHash);
			window.addEventListener('hashchange', followHash);
		}
		document.documentElement.insertBefore(host, document.body);
		if (!saved) {
			followHash();
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})({"home":"https://astravita.pro/","height":64,"fonts":"@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin-ext\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin-ext\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}","css":"/* AstraVita bar: the AstraVita theme's header design (glass, logo mark, Unbounded / Manrope, pill links with the red dot, gold button). */\n\n\n\n\n\n#avtp-bar{\n\t--avtp-ink:#060915;--avtp-text:#eef1fb;--avtp-muted:#9aa4c7;--avtp-gold:#f0c06a;--avtp-red:#ff3348;\n\t--avtp-line:rgba(190,205,255,.10);--avtp-line-2:rgba(190,205,255,.18);--avtp-ease:cubic-bezier(.22,1,.36,1);\n\tposition:fixed;left:0;right:0;top:0;z-index:99998;height:64px;box-sizing:border-box;\n\tdisplay:flex;align-items:center;gap:16px;padding:0 clamp(12px,2.4vw,32px);\n\tbackground:rgba(6,9,21,.72);-webkit-backdrop-filter:blur(16px) saturate(140%);backdrop-filter:blur(16px) saturate(140%);\n\tborder-bottom:1px solid var(--avtp-line);color:var(--avtp-text);\n\tfont:500 15px/1.2 \"Manrope\",system-ui,-apple-system,\"Segoe UI\",sans-serif;-webkit-font-smoothing:antialiased;text-align:left\n}\n#avtp-bar *,#avtp-bar *::before,#avtp-bar *::after{box-sizing:border-box}\n#avtp-bar a{color:inherit;text-decoration:none}\n#avtp-bar svg{flex:none}\n#avtp-bar .avtp-side{display:flex;align-items:center;gap:12px;flex:1 1 0;min-width:min-content}\n#avtp-bar .avtp-right{justify-content:flex-end;gap:10px}\n\n/* Brand, as in the theme header */\n#avtp-bar .avtp-brand{display:flex;align-items:center;gap:10px;font:700 15.2px/1 \"Unbounded\",system-ui,sans-serif;letter-spacing:.12em;white-space:nowrap;color:#fff}\n#avtp-bar .avtp-brand img{width:34px;height:34px;display:block;filter:drop-shadow(0 0 8px rgba(255,90,90,.35))}\n#avtp-bar .avtp-brand small{margin-left:.45em;font-size:.6em;font-weight:500;letter-spacing:.25em;color:var(--avtp-gold);text-transform:uppercase}\n\n/* Search */\n#avtp-bar .avtp-search{display:flex;align-items:center;gap:8px;height:40px;padding:0 14px;max-width:260px;min-width:126px;flex:1;border:1px solid var(--avtp-line-2);border-radius:999px;background:rgba(255,255,255,.04);color:var(--avtp-muted);transition:border-color .3s}\n#avtp-bar .avtp-search:focus-within{border-color:var(--avtp-gold)}\n#avtp-bar .avtp-search input{all:unset;flex:1 1 0;width:0;min-width:0;color:var(--avtp-text);font:inherit;font-size:14.4px}\n#avtp-bar .avtp-search input::placeholder{color:var(--avtp-muted)}\n\n/* Main links: pills with the theme's red dot */\n#avtp-bar .avtp-nav{display:flex;align-items:center;gap:4px;flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none}\n#avtp-bar .avtp-nav::-webkit-scrollbar{display:none}\n#avtp-bar .avtp-nav a{position:relative;display:flex;align-items:center;gap:7px;padding:.6em 1em;border-radius:999px;font-weight:600;font-size:14.4px;color:var(--avtp-muted);white-space:nowrap;transition:color .3s,background .3s}\n#avtp-bar .avtp-nav a::after{content:\"\";position:absolute;left:50%;bottom:.15em;width:4px;height:4px;border-radius:50%;background:var(--avtp-red);transform:translateX(-50%) scale(0);transition:transform .4s var(--avtp-ease)}\n#avtp-bar .avtp-nav a:hover{color:#fff;background:rgba(255,255,255,.05)}\n#avtp-bar .avtp-nav a.is-active{color:#fff}\n#avtp-bar .avtp-nav a:hover::after,#avtp-bar .avtp-nav a.is-active::after{transform:translateX(-50%) scale(1)}\n\n/* Buttons, as in the theme */\n#avtp-bar .avtp-btn{display:inline-flex;align-items:center;padding:.7em 1.2em;border-radius:999px;font:600 14.08px/1 \"Manrope\",system-ui,sans-serif;white-space:nowrap;transition:box-shadow .4s var(--avtp-ease),transform .4s var(--avtp-ease)}\n#avtp-bar .avtp-btn--ghost{border:1px solid var(--avtp-line-2);color:#fff}\n#avtp-bar .avtp-btn--ghost:hover{box-shadow:0 0 0 1px var(--avtp-gold) inset}\n#avtp-bar .avtp-btn--gold{background:var(--avtp-gold);color:var(--avtp-ink)}\n#avtp-bar .avtp-btn--gold:hover{box-shadow:0 10px 30px -10px var(--avtp-gold);transform:translateY(-1px)}\n#avtp-bar .avtp-round{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border-radius:50%;border:1px solid var(--avtp-line-2);background:rgba(255,255,255,.04);color:var(--avtp-text);cursor:pointer;transition:border-color .3s,background .3s}\n#avtp-bar .avtp-round:hover{border-color:var(--avtp-gold);background:rgba(240,192,106,.08)}\n#avtp-bar .avtp-badge{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:var(--avtp-red);color:#fff;font:700 11px/19px \"Manrope\",sans-serif;text-align:center;box-shadow:0 0 0 2px #060915}\n#avtp-bar .avtp-badge[hidden]{display:none}\n#avtp-bar .avtp-badge.is-new{animation:avtp-pop .5s var(--avtp-ease)}\n@keyframes avtp-pop{0%{transform:scale(.4)}60%{transform:scale(1.25)}100%{transform:scale(1)}}\n\n/* Dropdowns (no JavaScript) */\n#avtp-bar details{position:relative}\n#avtp-bar summary{list-style:none;cursor:pointer}\n#avtp-bar summary::-webkit-details-marker{display:none}\n#avtp-bar .avtp-account summary img{display:block;width:40px;height:40px;border-radius:50%;border:1px solid var(--avtp-line-2)}\n#avtp-bar .avtp-menu{position:absolute;right:0;top:50px;min-width:240px;padding:8px;border:1px solid var(--avtp-line-2);border-radius:16px;background:rgba(11,17,38,.96);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 18px 50px -12px rgba(0,0,0,.7)}\n#avtp-bar .avtp-menu a,#avtp-bar .avtp-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:10px;background:none;color:var(--avtp-text);font:600 14.4px/1.2 \"Manrope\",sans-serif;text-align:left;cursor:pointer}\n#avtp-bar .avtp-menu a:hover,#avtp-bar .avtp-menu button:hover{background:rgba(255,255,255,.06)}\n#avtp-bar .avtp-menu form{margin:0}\n#avtp-bar .avtp-menu .avid-create-site button{justify-content:center;background:var(--avtp-gold);color:var(--avtp-ink)}\n\n#avtp-bar .avtp-brand{flex:none}\n#avtp-bar .avtp-brand img{max-width:none;flex:none}\n/* Menu button: only on screens too narrow for the links */\n#avtp-bar .avtp-more{display:none}\n#avtp-bar .avtp-more .avtp-menu{max-height:calc(100vh - 140px);overflow-y:auto}\n#avtp-bar .avtp-more a.is-active{color:var(--avtp-gold)}\n@media (max-width:1300px){#avtp-bar .avtp-nav{display:none}#avtp-bar .avtp-more{display:block}}\n/* Seven links or more: names without icons on laptops, the menu button a little earlier */\n@media (max-width:1620px){#avtp-bar.avtp-many .avtp-nav svg{display:none}}\n@media (max-width:1400px){#avtp-bar.avtp-many .avtp-nav{display:none}#avtp-bar.avtp-many .avtp-more{display:block}}\n@media (max-width:860px){#avtp-bar .avtp-search{display:none}#avtp-bar .avtp-brand span{display:none}}\n@media (max-width:560px){#avtp-bar{gap:6px}#avtp-bar .avtp-btn{padding:.6em .9em;font-size:12.8px}#avtp-bar .avtp-right{gap:6px}}\n@media (prefers-reduced-motion:reduce){#avtp-bar *{transition:none!important;animation:none!important}}\n\n/* Only on pages outside WordPress: the panel that shows AstraVita pages without a reload. */\n:host{all:initial}\n#avtp-bar{z-index:2147483001;background:rgba(6,9,21,.94);letter-spacing:normal;word-spacing:normal;text-transform:none;font-style:normal;text-indent:0;visibility:visible;direction:ltr}\n#avtp-bar :focus-visible{outline:2px solid var(--avtp-gold);outline-offset:2px}\n.avtp-panel{position:fixed;left:0;right:0;top:64px;bottom:0;z-index:2147483000;background:#060915}\n.avtp-panel[hidden],#avtp-bar .avtp-round[hidden]{display:none}\n.avtp-panel iframe{display:block;width:100%;height:100%;border:0;background:#fff;opacity:0;transition:opacity .2s}\n.avtp-panel.is-ready iframe{opacity:1}\n.avtp-panel::before{content:\"\";position:absolute;left:0;top:0;height:3px;width:40%;background:#f0c06a;animation:avtp-load 1.1s ease-in-out infinite}\n.avtp-panel.is-ready::before{display:none}\n@keyframes avtp-load{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}\n@media (prefers-reduced-motion:reduce){.avtp-panel::before{animation:none;width:100%}.avtp-panel iframe{transition:none}}\n","html":"\u003Cnav id=\"avtp-bar\" aria-label=\"AstraVita\"\u003E\u003Cdiv class=\"avtp-side\"\u003E\u003Ca class=\"avtp-brand\" href=\"https://astravita.pro/\" rel=\"home\"\u003E\u003Cimg src=\"https://astravita.pro/wp-content/plugins/astravita-meta-menu/assets/img/mark-simple.svg\" alt=\"\" width=\"34\" height=\"34\"\u003E\u003Cspan\u003EASTRA VITA\u003Csmall\u003Epro\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Cform class=\"avtp-search\" role=\"search\" method=\"get\" action=\"https://astravita.pro/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E\u003Cinput type=\"search\" name=\"s\" placeholder=\"Search\" aria-label=\"Search AstraVita\"\u003E\u003C/form\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-nav\"\u003E\u003Ca href=\"https://astravita.pro/projects/\" title=\"Projects\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E\u003Cspan\u003EProjects\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/contact/\" title=\"Contact\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E\u003Cspan\u003EContact\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/about/\" title=\"About\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E\u003Cspan\u003EAbout\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/members/\" title=\"Members\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003Cspan\u003EMembers\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/activity/\" title=\"Activity\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003Cspan\u003EActivity\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/votes/\" title=\"Votes\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003Cspan\u003EVotes\u003C/span\u003E\u003C/a\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-side avtp-right\"\u003E\u003Ca class=\"avtp-btn avtp-btn--ghost\" href=\"https://astravita.pro/wp-login.php\"\u003ELog in\u003C/a\u003E\u003Ca class=\"avtp-btn avtp-btn--gold\" href=\"https://astravita.pro/wp-signup.php\"\u003EJoin\u003C/a\u003E\u003Cdetails class=\"avtp-drop avtp-more\"\u003E\u003Csummary class=\"avtp-round\" title=\"Menu\" aria-label=\"Menu\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 7h16M4 12h16M4 17h16\"/\u003E\u003C/svg\u003E\u003C/summary\u003E\u003Cdiv class=\"avtp-menu\"\u003E\u003Ca href=\"https://astravita.pro/projects/\" title=\"Projects\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E\u003Cspan\u003EProjects\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/contact/\" title=\"Contact\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E\u003Cspan\u003EContact\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/about/\" title=\"About\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E\u003Cspan\u003EAbout\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/members/\" title=\"Members\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003Cspan\u003EMembers\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/activity/\" title=\"Activity\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003Cspan\u003EActivity\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/votes/\" title=\"Votes\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003Cspan\u003EVotes\u003C/span\u003E\u003C/a\u003E\u003C/div\u003E\u003C/details\u003E\u003C/div\u003E\u003C/nav\u003E","back":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M19 12H5\"/\u003E\u003Cpath d=\"M11 6l-6 6 6 6\"/\u003E\u003C/svg\u003E","full":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M14 4h6v6\"/\u003E\u003Cpath d=\"M20 4l-9 9\"/\u003E\u003Cpath d=\"M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/\u003E\u003C/svg\u003E"});
