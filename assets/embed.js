function (config) {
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
		if (!shown || event.origin !== home.origin || event.source !== frame.contentWindow || !event.data) {
			return;
		}
		if (event.data.astravita === 'search' && window.AstraVitaSearch.open) { // Ctrl+K pressed inside the panel.
			window.focus();
			window.AstraVitaSearch.open('');
			return;
		}
		if (event.data.astravita !== 'ready') {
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
		var look = /(?:^|; )astravita_look=([a-z]+)/.exec(document.cookie) || /(?:^|; )astravita_look_from=([a-z]+)/.exec(document.cookie); // Chosen on astravita.pro; a page at name.astravita.pro sees it.
		if (look) { host.dataset.look = look[1]; }
		var root = host.attachShadow({ mode: 'open' });
		root.innerHTML = '<style>' + config.css + '</style>' + config.html + '<div class="avtp-panel" hidden></div>';
		bar = root.getElementById('avtp-bar');
		panel = root.querySelector('.avtp-panel');
		if (!bar) {
			return;
		}
		var style = document.createElement('style');
		style.textContent = config.fonts + 'html{--astravita-bar:' + config.height + 'px;margin-top:' + config.height + 'px!important;scroll-padding-top:' + config.height + 'px}';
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
		if (config.search) {
			window.AstraVitaSearch.start(config.search, root);
		}
		window.dispatchEvent(new Event('resize')); // The page moved down: let its own scripts measure again.
		if (!saved) {
			followHash();
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
}
