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
		bar.querySelectorAll('.avtp-nav a, .avtp-links a').forEach(function (a) {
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
		// Close the menu on a click elsewhere or Escape (bar.js does this on our own sites).
		function closeMenus(except) {
			bar.querySelectorAll('details[open]').forEach(function (d) { if (d !== except) { d.open = false; } });
		}
		document.addEventListener('click', function (event) {
			var inside = event.composedPath().filter(function (el) { return el.tagName === 'DETAILS'; })[0];
			closeMenus(inside);
		});
		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape') { closeMenus(null); }
		});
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
})({"home":"https://astravita.pro/","height":64,"fonts":"@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin-ext\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin-ext\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}","css":"/* AstraVita bar: icon tabs, menu grid and panels, in the AstraVita theme's colours and fonts. */\n\n\n\n\n\n#avtp-bar{\n\t--avtp-ink:#060915;--avtp-panel:#10172f;--avtp-card:#182140;--avtp-text:#eef1fb;--avtp-muted:#a3adcf;--avtp-gold:#f0c06a;--avtp-red:#ff3348;\n\t--avtp-line:rgba(190,205,255,.10);--avtp-line-2:rgba(190,205,255,.18);--avtp-fill:rgba(190,205,255,.11);--avtp-fill-2:rgba(190,205,255,.19);--avtp-ease:cubic-bezier(.22,1,.36,1);\n\tposition:fixed;left:0;right:0;top:0;z-index:99998;height:64px;box-sizing:border-box;\n\tdisplay:flex;align-items:center;gap:12px;padding:0 16px;\n\tbackground:rgba(6,9,21,.97);border-bottom:1px solid var(--avtp-line);color:var(--avtp-text);\n\tfont:500 15px/1.3 \"Manrope\",system-ui,-apple-system,\"Segoe UI\",sans-serif;letter-spacing:normal;text-transform:none;-webkit-font-smoothing:antialiased;text-align:left\n}\n#avtp-bar *,#avtp-bar *::before,#avtp-bar *::after{box-sizing:border-box}\n#avtp-bar a{color:inherit;text-decoration:none}\n#avtp-bar svg{flex:none;display:block}\n#avtp-bar [hidden]{display:none!important}\n#avtp-bar h2,#avtp-bar h3{margin:0;padding:0;border:0;color:#fff;font-family:\"Manrope\",system-ui,sans-serif;letter-spacing:normal;text-transform:none;text-align:left}\n#avtp-bar h2{font-size:22px;font-weight:800;line-height:1.2}\n#avtp-bar h3{font-size:16px;font-weight:700;line-height:1.3}\n#avtp-bar :focus-visible{outline:2px solid var(--avtp-gold);outline-offset:2px}\n#avtp-bar .avtp-side{display:flex;align-items:center;gap:12px;flex:1 1 0;min-width:min-content}\n#avtp-bar .avtp-right{justify-content:flex-end;gap:8px}\n\n/* Brand */\n#avtp-bar .avtp-brand{display:flex;flex:none;align-items:center;gap:10px;font:700 14.4px/1 \"Unbounded\",system-ui,sans-serif;letter-spacing:.1em;white-space:nowrap;color:#fff}\n#avtp-bar .avtp-brand img{width:40px;height:40px;max-width:none;flex:none;display:block}\n#avtp-bar .avtp-brand small{margin-left:.45em;font-size:.65em;font-weight:500;letter-spacing:.16em;color:var(--avtp-gold)}\n\n/* Search */\n#avtp-bar .avtp-search{display:flex;align-items:center;gap:8px;height:40px;margin:0;padding:0 14px;width:240px;min-width:0;border:0;border-radius:999px;background:var(--avtp-fill);color:var(--avtp-muted);transition:box-shadow .2s}\n#avtp-bar .avtp-search svg{width:18px;height:18px}\n#avtp-bar .avtp-search:focus-within{box-shadow:0 0 0 2px var(--avtp-gold)}\n#avtp-bar .avtp-search input{all:unset;flex:1 1 0;width:0;min-width:0;color:var(--avtp-text);font:500 15px/1.2 \"Manrope\",system-ui,sans-serif}\n#avtp-bar .avtp-search input::placeholder{color:var(--avtp-muted);opacity:1}\n\n/* Icon tabs: wide targets, red line under the open page */\n#avtp-bar .avtp-nav{display:flex;align-self:stretch;flex:0 1 auto;gap:4px;min-width:0}\n#avtp-bar .avtp-nav a{position:relative;display:flex;align-items:center;justify-content:center;width:clamp(60px,7.4vw,112px);color:var(--avtp-muted)}\n#avtp-bar .avtp-nav svg{position:relative;width:26px;height:26px}\n#avtp-bar .avtp-nav a::before{content:\"\";position:absolute;inset:5px 0;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-nav a:hover::before{background:var(--avtp-fill)}\n#avtp-bar .avtp-nav a.is-active{color:#fff}\n#avtp-bar .avtp-nav a.is-active:hover::before{background:none}\n#avtp-bar .avtp-nav a::after{content:\"\";position:absolute;left:0;right:0;bottom:-1px;height:3px;border-radius:3px 3px 0 0;background:var(--avtp-red);transform:scaleX(0);transition:transform .3s var(--avtp-ease)}\n#avtp-bar .avtp-nav a.is-active::after{transform:scaleX(1)}\n#avtp-bar .avtp-tip{position:absolute;top:calc(100% + 8px);left:50%;padding:7px 11px;border-radius:8px;background:#eef1fb;color:var(--avtp-ink);font-size:13px;font-weight:600;line-height:1.2;white-space:nowrap;opacity:0;pointer-events:none;transform:translateX(-50%);transition:opacity .15s}\n#avtp-bar .avtp-nav a:hover .avtp-tip,#avtp-bar .avtp-nav a:focus-visible .avtp-tip{opacity:1;transition-delay:.25s}\n\n/* Buttons */\n#avtp-bar .avtp-btn{display:inline-flex;align-items:center;height:40px;padding:0 18px;border-radius:999px;font:700 15px/1 \"Manrope\",system-ui,sans-serif;white-space:nowrap;transition:background .15s}\n#avtp-bar .avtp-btn--ghost{background:var(--avtp-fill);color:#fff}\n#avtp-bar .avtp-btn--ghost:hover{background:var(--avtp-fill-2)}\n#avtp-bar .avtp-btn--gold{background:var(--avtp-gold);color:var(--avtp-ink)}\n#avtp-bar .avtp-btn--gold:hover{background:#f7d08a}\n#avtp-bar .avtp-round{position:relative;display:flex;align-items:center;justify-content:center;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:var(--avtp-fill);color:var(--avtp-text);cursor:pointer;transition:background .15s,color .15s}\n#avtp-bar .avtp-round:hover{background:var(--avtp-fill-2)}\n#avtp-bar details[open]\u003E.avtp-round,#avtp-bar .avtp-live.is-open\u003E.avtp-round{background:rgba(240,192,106,.2);color:var(--avtp-gold)}\n#avtp-bar .avtp-badge{position:absolute;top:-4px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#e01f35;color:#fff;font:700 12px/20px \"Manrope\",sans-serif;text-align:center}\n#avtp-bar .avtp-badge.is-new{animation:avtp-pop .5s var(--avtp-ease)}\n@keyframes avtp-pop{0%{transform:scale(.4)}60%{transform:scale(1.25)}100%{transform:scale(1)}}\n\n/* Panels */\n#avtp-bar .avtp-drop{position:relative;margin:0;padding:0;border:0;background:none}\n#avtp-bar summary{list-style:none;cursor:pointer}\n#avtp-bar summary::-webkit-details-marker{display:none}\n#avtp-bar summary::marker{content:\"\"}\n#avtp-bar .avtp-menu{position:absolute;right:0;top:59px;width:360px;max-height:calc(100vh - var(--avtp-top,0px) - 84px);overflow-y:auto;overscroll-behavior:contain;padding:12px;border-radius:14px;background:var(--avtp-panel);box-shadow:0 0 0 1px var(--avtp-line),0 16px 40px rgba(0,0,0,.55);scrollbar-width:thin;scrollbar-color:var(--avtp-fill-2) transparent}\n#avtp-bar .avtp-menu\u003Eh2{padding:4px 6px 12px}\n#avtp-bar .avtp-txt{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}\n#avtp-bar .avtp-txt b{font-size:15px;font-weight:700;color:var(--avtp-text)}\n#avtp-bar .avtp-txt small{margin-top:1px;font-size:13px;font-weight:500;color:var(--avtp-muted)}\n#avtp-bar .avtp-row{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-row:hover,#avtp-bar .avtp-me:hover{background:var(--avtp-fill)}\n#avtp-bar .avtp-ico{display:flex;flex:none;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:var(--avtp-fill-2)}\n#avtp-bar .avtp-row.is-active .avtp-ico{background:var(--avtp-red);color:#fff}\n\n/* Menu grid */\n#avtp-bar .avtp-apps .avtp-menu{width:min(620px,calc(100vw - 24px))}\n#avtp-bar .avtp-apps .avtp-search{display:none;width:auto;height:44px;margin-bottom:12px}\n#avtp-bar .avtp-cols{display:flex;align-items:flex-start;gap:12px}\n#avtp-bar .avtp-card{padding:12px;border-radius:12px;background:var(--avtp-card)}\n#avtp-bar .avtp-card h3{padding:2px 8px 6px}\n#avtp-bar .avtp-links{flex:1;min-width:0}\n#avtp-bar .avtp-links section+section{margin-top:8px;padding-top:12px;border-top:1px solid var(--avtp-line-2)}\n#avtp-bar .avtp-create{flex:0 0 216px}\n#avtp-bar .avtp-create form{margin:8px 0 0}\n#avtp-bar .avtp-create button{width:100%;min-height:40px;margin:0;padding:9px 14px;border:0;border-radius:999px;background:var(--avtp-gold);color:var(--avtp-ink);font:700 15px/1.2 \"Manrope\",sans-serif;cursor:pointer}\n#avtp-bar .avtp-create button:hover{background:#f7d08a}\n\n/* Messages and notifications */\n#avtp-bar .avtp-item{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-item:hover{background:var(--avtp-fill)}\n#avtp-bar .avtp-item img,#avtp-bar .avtp-item .avtp-ico{width:52px;height:52px;flex:none;border-radius:50%;object-fit:cover}\n#avtp-bar .avtp-item .avtp-txt{flex:1}\n#avtp-bar .avtp-item p{margin:0;padding:0;color:var(--avtp-muted);font-size:14px;line-height:1.35}\n#avtp-bar .avtp-item.is-unread p{color:var(--avtp-text);font-weight:600}\n#avtp-bar .avtp-item.is-unread::after{content:\"\";flex:none;width:10px;height:10px;border-radius:50%;background:var(--avtp-red)}\n#avtp-bar .avtp-item time{color:var(--avtp-muted);font-size:13px}\n#avtp-bar .avtp-item.is-unread time{color:var(--avtp-gold)}\n#avtp-bar .avtp-note{margin:0;padding:20px 8px 24px;color:var(--avtp-muted);font-size:15px;text-align:center}\n#avtp-bar .avtp-wait{height:52px;margin:8px;border-radius:10px;background:var(--avtp-fill);animation:avtp-wait 1.1s ease-in-out infinite alternate}\n@keyframes avtp-wait{to{opacity:.4}}\n#avtp-bar .avtp-all{display:block;margin-top:8px;padding:10px;border-radius:8px;background:var(--avtp-fill);font-weight:700;text-align:center}\n#avtp-bar .avtp-all:hover{background:var(--avtp-fill-2)}\n\n/* Account */\n#avtp-bar .avtp-account summary{position:relative;display:block;width:42px;height:42px;border-radius:50%}\n#avtp-bar .avtp-account img{display:block;width:42px;height:42px;max-width:none;margin:0;border-radius:50%;object-fit:cover}\n#avtp-bar .avtp-account summary i{position:absolute;right:-3px;bottom:-2px;width:17px;height:17px;border:2px solid var(--avtp-ink);border-radius:50%;background:#3a4570}\n#avtp-bar .avtp-account summary i::after{content:\"\";position:absolute;left:4px;top:3px;width:5px;height:5px;border:solid #fff;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}\n#avtp-bar .avtp-me{display:flex;align-items:center;gap:12px;margin-bottom:8px;padding:12px;border-radius:12px;background:var(--avtp-card)}\n\n@media (max-width:1240px){#avtp-bar .avtp-brand span{display:none}}\n@media (max-width:1000px){#avtp-bar .avtp-nav a{width:56px}#avtp-bar .avtp-side\u003E.avtp-search{width:150px}}\n/* Phones: no tabs; every panel fills the screen under the bar */\n@media (max-width:860px){\n\t#avtp-bar:not(.avtp-kid) .avtp-nav,#avtp-bar .avtp-side\u003E.avtp-search{display:none}\n\t#avtp-bar .avtp-apps .avtp-search{display:flex}\n}\n@media (max-width:640px){\n\t#avtp-bar{gap:8px;padding:0 12px}\n\t#avtp-bar .avtp-drop{position:static}\n\t#avtp-bar .avtp-menu,#avtp-bar .avtp-apps .avtp-menu{left:0;right:0;top:64px;width:auto;height:calc(100vh - var(--avtp-top,0px) - 64px);height:calc(100dvh - var(--avtp-top,0px) - 64px);max-height:none;border-radius:0;box-shadow:none}\n\t#avtp-bar .avtp-cols{flex-direction:column;align-items:stretch}\n\t#avtp-bar .avtp-create{flex:none}\n\t#avtp-bar .avtp-row{min-height:54px}\n\t#avtp-bar .avtp-btn{padding:0 14px;font-size:14px}\n}\n@media (prefers-reduced-motion:reduce){#avtp-bar *,#avtp-bar *::before,#avtp-bar *::after{transition:none!important;animation:none!important}}\n\n/* Only on pages outside WordPress: the panel that shows AstraVita pages without a reload. */\n:host{all:initial}\n#avtp-bar{z-index:2147483001;background:rgba(6,9,21,.94);letter-spacing:normal;word-spacing:normal;text-transform:none;font-style:normal;text-indent:0;visibility:visible;direction:ltr}\n#avtp-bar :focus-visible{outline:2px solid var(--avtp-gold);outline-offset:2px}\n.avtp-panel{position:fixed;left:0;right:0;top:64px;bottom:0;z-index:2147483000;background:#060915}\n.avtp-panel[hidden],#avtp-bar .avtp-round[hidden]{display:none}\n.avtp-panel iframe{display:block;width:100%;height:100%;border:0;background:#fff;opacity:0;transition:opacity .2s}\n.avtp-panel.is-ready iframe{opacity:1}\n.avtp-panel::before{content:\"\";position:absolute;left:0;top:0;height:3px;width:40%;background:#f0c06a;animation:avtp-load 1.1s ease-in-out infinite}\n.avtp-panel.is-ready::before{display:none}\n@keyframes avtp-load{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}\n@media (prefers-reduced-motion:reduce){.avtp-panel::before{animation:none;width:100%}.avtp-panel iframe{transition:none}}\n/* Very small phones: \"Open on astravita.pro\" does not fit; the logo leads there too. */\n@media (max-width:350px){#avtp-bar .avtp-right\u003Ea.avtp-round{display:none}}\n","html":"\u003Cnav id=\"avtp-bar\" aria-label=\"AstraVita\"\u003E\u003Cdiv class=\"avtp-side\"\u003E\u003Ca class=\"avtp-brand\" href=\"https://astravita.pro/\" rel=\"home\" aria-label=\"AstraVita\"\u003E\u003Cimg src=\"https://astravita.pro/wp-content/plugins/astravita-meta-menu/assets/img/mark-simple.svg\" alt=\"\" width=\"40\" height=\"40\"\u003E\u003Cspan\u003EASTRA VITA\u003Csmall\u003Epro\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Cform class=\"avtp-search\" role=\"search\" method=\"get\" action=\"https://astravita.pro/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E\u003Cinput type=\"search\" name=\"s\" placeholder=\"Search AstraVita\" aria-label=\"Search AstraVita\"\u003E\u003C/form\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-nav\"\u003E\u003Ca href=\"https://astravita.pro/projects/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EProjects\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/contact/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EContact\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/about/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EAbout\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/members/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EMembers\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/activity/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EActivity\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/votes/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EVotes\u003C/span\u003E\u003C/a\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-side avtp-right\"\u003E\u003Cdetails class=\"avtp-drop avtp-apps\"\u003E\u003Csummary class=\"avtp-round\" title=\"Menu\" aria-label=\"Menu\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cg fill=\"currentColor\" stroke=\"none\"\u003E\u003Ccircle cx=\"5\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"5\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"5\" cy=\"19\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"19\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"19\" r=\"2.2\"/\u003E\u003C/g\u003E\u003C/svg\u003E\u003C/summary\u003E\u003Cdiv class=\"avtp-menu\"\u003E\u003Ch2\u003EMenu\u003C/h2\u003E\u003Cform class=\"avtp-search\" role=\"search\" method=\"get\" action=\"https://astravita.pro/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E\u003Cinput type=\"search\" name=\"s\" placeholder=\"Search AstraVita\" aria-label=\"Search AstraVita\"\u003E\u003C/form\u003E\u003Cdiv class=\"avtp-cols\"\u003E\u003Cdiv class=\"avtp-card avtp-links\"\u003E\u003Csection\u003E\u003Ch3\u003EPeople\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/members/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMembers\u003C/b\u003E\u003Csmall\u003EFind people and make friends\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/activity/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EActivity\u003C/b\u003E\u003Csmall\u003ESee what members are posting\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003Csection\u003E\u003Ch3\u003ELife Game\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/votes/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EVotes\u003C/b\u003E\u003Csmall\u003EVote and nominate people\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003Csection\u003E\u003Ch3\u003EAstraVita\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/projects/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EProjects\u003C/b\u003E\u003Csmall\u003ESee what AstraVita is building\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/contact/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EContact\u003C/b\u003E\u003Csmall\u003EWrite to the team\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/about/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EAbout\u003C/b\u003E\u003Csmall\u003EWhat AstraVita is\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003C/div\u003E\u003C/div\u003E\u003C/div\u003E\u003C/details\u003E\u003Ca class=\"avtp-btn avtp-btn--ghost\" href=\"https://astravita.pro/wp-login.php\"\u003ELog in\u003C/a\u003E\u003Ca class=\"avtp-btn avtp-btn--gold\" href=\"https://astravita.pro/wp-signup.php\"\u003EJoin\u003C/a\u003E\u003C/div\u003E\u003C/nav\u003E","back":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M19 12H5\"/\u003E\u003Cpath d=\"M11 6l-6 6 6 6\"/\u003E\u003C/svg\u003E","full":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M14 4h6v6\"/\u003E\u003Cpath d=\"M20 4l-9 9\"/\u003E\u003Cpath d=\"M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/\u003E\u003C/svg\u003E"});
