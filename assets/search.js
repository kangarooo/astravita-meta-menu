/* AstraVita bar: Ctrl+K menu, live results and keyboard shortcuts.
   root: the document, or the shadow root of the bar on a page outside WordPress. */
window.AstraVitaSearch = { start: function (cfg, root) {
	'use strict';
	var outside = root !== document;
	var mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
	var bar = root.getElementById('avtp-bar');
	var box, input, list, say, before, rows = [], on = 0, timer, request, live = [], held = [], overflow = '', intro = null;
	var alone = false, panel = null, shortcuts = {};

	/* ------------------------------------------------------------ helpers */

	function make(tag, name, text) {
		var el = document.createElement(tag);
		if (name) { el.className = name; }
		if (text) { el.textContent = text; }
		return el;
	}
	function icon(name) {
		var el = make('span', 'avs-ico');
		var extra = '';
		addons().forEach(function (a) { extra = a.icons && a.icons[name] || extra; });
		el.innerHTML = extra || cfg.icons[name] || (/^<svg/.test(name) ? name : cfg.icons.page); // Fixed SVG from the plugins.
		return el;
	}
	/** Lower case, without marks: "Ziņas" → "zinas". */
	function plain(text) {
		return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	}
	function keyNames(shortcut) {
		return shortcut.split(/[ +]/).map(function (k) {
			return { ctrl: mac ? '⌘' : 'Ctrl', alt: mac ? '⌥' : 'Alt', shift: 'Shift' }[k] || k.toUpperCase();
		});
	}
	function keys(shortcut) {
		var el = make('span', 'avs-keys');
		keyNames(shortcut).forEach(function (k) { el.appendChild(make('kbd', '', k)); });
		return el;
	}
	function focused() {
		return outside && document.activeElement === root.host ? root.activeElement : document.activeElement;
	}
	function typing(el) {
		return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
	}
	/** Another website: not AstraVita, not a member's site on its subdomain, not the page we are on. Opens in a new tab. */
	function away(address) {
		var url, own = new URL(cfg.all).hostname.replace(/^www\./, '');
		try { url = new URL(address, location.href); } catch (err) { return false; }
		return /^https?:$/.test(url.protocol) && url.origin !== location.origin && url.hostname !== own && url.hostname.slice(-own.length - 1) !== '.' + own;
	}
	function isOpen() {
		return !!box && !box.hidden && !intro;
	}

	/** Other plugins add rows here, e.g. keywords from AstraVita Search. A broken one must not break the menu. */
	function addons() {
		return window.AstraVitaSearchAddons || [];
	}
	function callAddon(addon, what, arg) {
		try { return addon[what] ? addon[what](arg) : null; } catch (err) { if (window.console) { console.error(err); } return null; }
	}

	/* ------------------------------------------------------------ search */

	/** 0 = no match. Every typed word has to be somewhere in the name, description or keywords. */
	function score(row, words) {
		var title = plain(row.title), tags = plain(row.keywords).split(/\s*,\s*/), about = plain(row.about), total = 0;
		for (var i = 0; i < words.length; i++) {
			var w = words[i], s = 0;
			if (title.indexOf(w) === 0) { s = 5; }
			else if (tags.indexOf(w) > -1) { s = 4; }
			else if (title.indexOf(' ' + w) > -1) { s = 3; }
			else if (tags.some(function (t) { return t.indexOf(w) === 0 || t.indexOf(' ' + w) > -1; })) { s = 2; }
			else if (w.length > 2 && (title + ' ' + about).indexOf(w) > -1) { s = 1; }
			if (!s) { return 0; }
			total += s;
		}
		return total;
	}
	/** Things the page can do, such as the full screen or another design. Functions that return rows with "run". */
	function commands() {
		if (outside) { return []; }
		return (window.AstraVitaCommands || []).reduce(function (all, f) {
			try { return all.concat(f() || []); } catch (err) { if (window.console) { console.error(err); } return all; }
		}, []);
	}
	/** The keys of a shortcut, "g m" → "gm". Those with Ctrl or Alt are not typed. */
	function typedKeys(row) {
		return row.shortcut && row.shortcut.indexOf('+') < 0 ? row.shortcut.replace(/\s+/g, '') : '';
	}
	/** Typing the keys of a shortcut chooses its line; the first one shows all that begin with it. */
	function found(words) {
		var out = [], all = commands(), typed = words.join(''), seen = {}, many = false;
		cfg.sections.forEach(function (section) { all = all.concat(section.rows); });
		addons().forEach(function (a) { all = all.concat(!outside && callAddon(a, 'shortcuts') || []); });
		all.forEach(function (row) {
			var id = row.title + '|' + (row.url || ''), k = typed.length < 4 && typedKeys(row), s = score(row, words);
			if (k && k === typed) { s += 100; } else if (k && k.indexOf(typed) === 0) { s = 20; many = true; }
			if (s && !seen[id]) { seen[id] = 1; out.push({ row: row, s: s, n: out.length }); }
		});
		out = out.sort(function (a, b) { return b.s - a.s || a.n - b.n; }).slice(0, many ? 20 : out[0] && out[0].row.command && !typedKeys(out[0].row) ? 14 : 8);
		var rows = out.map(function (x) { return x.row; });
		rows.exact = !!out[0] && out[0].s >= 20;
		return rows;
	}

	/* ------------------------------------------------------------ drawing */

	function line(row) {
		var a = make('a', 'avs-row');
		a.id = 'avs-' + rows.length;
		a.href = row.run ? '#' : row.url === '#copy' ? location.href : row.url;
		a.setAttribute('role', 'option');
		a.tabIndex = -1;
		if (row.image) {
			var img = make('img');
			img.src = row.image;
			img.alt = '';
			a.appendChild(img);
		} else {
			a.appendChild(icon(row.icon));
		}
		var txt = make('span', 'avs-txt');
		txt.appendChild(make('b', '', row.title));
		if (row.about) { txt.appendChild(make('small', '', row.about)); }
		a.appendChild(txt);
		if (row.chip) { a.appendChild(make('code', 'avs-chip', row.chip)); }
		if (row.shortcut) { a.appendChild(keys(row.shortcut)); }
		if (!row.run && away(a.href)) {
			a.target = '_blank';
			a.rel = 'noopener';
			var out = make('span', 'avs-out', '↗');
			out.setAttribute('role', 'img');
			out.setAttribute('aria-label', 'opens in a new tab');
			a.appendChild(out);
		}
		if (row.run) {
			a.addEventListener('click', function (e) {
				e.preventDefault();
				if (row.command) { close(); }
				row.run();
			});
		}
		if (row.url === '#copy') {
			a.addEventListener('click', function (e) {
				e.preventDefault();
				copy(txt.firstChild);
			});
		}
		rows.push(a);
		return a;
	}
	function draw() {
		var q = input.value.trim(), words = plain(q).split(/\s+/).filter(Boolean), sections = cfg.sections, first = [], after = [], wide = false;
		rows = [];
		alone = false;
		panel = null;
		list.setAttribute('role', 'listbox');
		addons().forEach(function (addon) {
			if (!words.length) { after = after.concat(callAddon(addon, 'home') || []); return; }
			var got = callAddon(addon, 'rows', q) || {};
			first = first.concat(got.first || []);
			after = after.concat(got.after || []);
			alone = alone || !!got.only;
			wide = wide || !!got.wide;
		});
		if (alone) {
			sections = first;
		} else if (!words.length) {
			var can = commands().filter(function (r) { return !r.typed; });
			sections = sections.concat(can.length ? [{ name: 'Do', rows: can }] : [], after);
		} else {
			var links = found(words);
			var all = new URL(cfg.all);
			all.searchParams.set('s', q);
			var mine = links.length ? [{ name: 'Menu', rows: links }] : [];
			sections = (links.exact ? mine.concat(first) : first.concat(mine)).concat(live, after, [{ name: 'Search', rows: [{ title: 'Search all of AstraVita for “' + q + '”', url: all.href, icon: 'search' }] }]);
		}
		var inner = make('div', 'avs-in');
		sections.forEach(function (section, i) {
			var el = make('section');
			el.setAttribute('role', 'group');
			el.setAttribute('aria-labelledby', 'avs-h' + i);
			var h = make('h2', '', section.name);
			h.id = 'avs-h' + i;
			el.appendChild(h);
			section.rows.forEach(function (row) { el.appendChild(line(row)); });
			inner.appendChild(el);
		});
		list.classList.toggle('is-search', words.length > 0 && !wide);
		list.replaceChildren(inner);
		// Nothing is chosen until the person types or uses the arrows.
		select(words.length ? 0 : -1, false);
	}
	function select(n, scroll) {
		if (rows[on]) { rows[on].classList.remove('is-on'); rows[on].removeAttribute('aria-selected'); }
		on = n;
		var el = rows[on];
		if (!el) { input.removeAttribute('aria-activedescendant'); return; }
		el.classList.add('is-on');
		el.setAttribute('aria-selected', 'true');
		input.setAttribute('aria-activedescendant', el.id);
		if (scroll) { el.scrollIntoView({ block: 'nearest' }); }
	}
	function copy(label) {
		var done = function (text) {
			if (label) { label.textContent = text; }
			if (say) { say.textContent = text; }
		};
		if (!navigator.clipboard) { done('Copying is blocked in this browser'); return; }
		var url = window.avrfLink ? window.avrfLink(location.href, 'copy', document.title) : location.href; // AstraVita Referral: a new link for each share.
		navigator.clipboard.writeText(url).then(function () { done('Link copied'); }, function () { done('Copying is blocked in this browser'); });
	}

	function ask() {
		clearTimeout(timer);
		if (request) { request.abort(); request = null; }
		var q = input.value.trim();
		if (q.length < 2 || alone) { // Keywords are worked out in the browser; the server doesn't need to know.
			live = [];
			return;
		}
		timer = setTimeout(function () {
			var mine = request = new AbortController();
			var url = new URL(cfg.rest);
			url.searchParams.set('q', q);
			fetch(url, { signal: mine.signal, credentials: outside ? 'omit' : 'same-origin', headers: cfg.nonce ? { 'X-WP-Nonce': cfg.nonce } : {} })
				.then(function (r) { return r.ok ? r.json() : []; })
				.then(function (data) {
					if (mine !== request) { return; }
					var chosen = rows[on] ? rows[on].href : '', moved = on > 0;
					live = Array.isArray(data) ? data : [];
					draw();
					if (moved) { // Keep the line the person had already moved to.
						var at = rows.findIndex(function (a) { return a.href === chosen; });
						if (at > -1) { select(at, false); }
					}
					say.textContent = rows.length + ' results';
				})
				.catch(function () {});
		}, 180);
	}

	/* ---------------------------------------------------------- for add-ons */

	/** Write in the field, as if the person had typed it. */
	function fill(text) {
		if (!isOpen()) { open(text); return; }
		input.value = text;
		live = [];
		draw();
		ask();
		list.scrollTop = 0;
		input.focus();
		input.setSelectionRange(text.length, text.length);
	}
	/** A form instead of the rows. Esc or typing in the field brings the rows back. */
	function showPanel(node) {
		if (!isOpen()) { open(''); }
		select(-1, false);
		rows = [];
		panel = node;
		list.removeAttribute('role');
		list.classList.remove('is-search');
		list.replaceChildren(node);
		list.scrollTop = 0;
	}
	function refresh() {
		bind();
		if (isOpen() && !panel) {
			var at = on, y = list.scrollTop;
			draw();
			if (at > 0 && rows[at]) { select(at, false); }
			list.scrollTop = y;
		}
	}

	/* ------------------------------------------------------- open and close */

	function build() {
		box = make('div');
		box.id = 'avs';
		box.hidden = true;
		box.setAttribute('role', 'dialog');
		box.setAttribute('aria-label', 'AstraVita menu and search');
		var top = make('div', 'avs-top'), field = make('div', 'avs-field');
		field.innerHTML = cfg.icons.search;
		input = make('input');
		input.addEventListener('focus', function () { if (window.avrfReady) { window.avrfReady(); } }); // For "Copy link".
		input.type = 'search';
		input.placeholder = addons().reduce(function (text, a) { return a.placeholder || text; }, 'Search or choose where to go');
		input.autocomplete = 'off';
		input.spellcheck = false;
		input.setAttribute('role', 'combobox');
		input.setAttribute('aria-label', 'Search AstraVita');
		input.setAttribute('aria-expanded', 'true');
		input.setAttribute('aria-controls', 'avs-list');
		input.setAttribute('aria-autocomplete', 'list');
		field.appendChild(input);
		var x = make('button', 'avs-close');
		x.type = 'button';
		x.setAttribute('aria-label', 'Close the menu');
		x.innerHTML = cfg.icons.close;
		x.appendChild(make('span', '', 'Esc'));
		x.addEventListener('click', close);
		field.appendChild(x);
		top.appendChild(field);
		list = make('div', 'avs-list');
		list.id = 'avs-list';
		list.setAttribute('role', 'listbox');
		list.setAttribute('aria-label', 'Menu');
		var foot = make('div', 'avs-foot');
		[['↑ ↓', 'choose'], ['Enter', 'open'], ['Esc', 'close'], [keyNames(cfg.open).join(' '), 'open this menu again']].forEach(function (h) {
			var s = make('span', '', h[1] + ' ');
			s.prepend(make('kbd', '', h[0]), ' ');
			foot.appendChild(s);
		});
		say = make('div', 'avs-say');
		say.setAttribute('aria-live', 'polite');
		box.append(top, list, foot, say);
		(outside ? root : document.body).appendChild(box);
		input.addEventListener('input', function () {
			if (input.value.trim().length < 2) { live = []; }
			draw();
			ask();
		});
		if (outside) { // The page must not take typed letters for its own shortcuts.
			['keydown', 'keypress', 'keyup'].forEach(function (type) {
				box.addEventListener(type, function (e) { e.stopPropagation(); });
			});
		}
		box.addEventListener('click', function (e) {
			if (intro && !e.target.closest('a[href]')) { // Clicked while the menu introduces itself.
				if (e.target.closest('.avs-field') && !e.target.closest('.avs-close')) { open(''); } else { intro.end(); }
				e.stopImmediatePropagation();
			}
		});
		box.addEventListener('click', function (e) { // The empty space around the cards closes the menu.
			if (e.target === list || e.target === box || e.target.classList.contains('avs-in') || e.target.classList.contains('avs-top')) { close(); return; }
			// Outside WordPress the link opens in the bar's panel, so the menu has to go away.
			if (outside && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.target.closest('a[href]:not([target])')) { close(); }
		});
	}
	function open(text) {
		if (intro) { intro.stop(); }
		if (!box) { build(); }
		if (isOpen()) { input.focus(); return; }
		before = focused();
		live = [];
		input.value = typeof text === 'string' ? text : '';
		if (bar) {
			box.style.top = Math.max(0, bar.getBoundingClientRect().bottom) + 'px';
			bar.querySelectorAll('details[open]').forEach(function (d) { d.open = false; });
		}
		box.hidden = false;
		overflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		// The page behind can't be reached by Tab; the bar still works.
		held = outside ? [document.body].filter(function (el) { return !el.inert; }) : Array.prototype.filter.call(document.body.children, function (el) {
			return el !== box && el !== bar && el.id !== 'wpadminbar' && !el.inert && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName) && !(bar && el.contains(bar));
		});
		held.forEach(function (el) { el.inert = true; });
		draw();
		list.scrollTop = 0;
		if (input.value) { ask(); }
		// On a phone the keyboard would hide half of the menu.
		if (text !== undefined || !window.matchMedia('(hover:none)').matches) { input.focus({ preventScroll: true }); }
	}
	function close() {
		if (!isOpen()) { return; }
		clearTimeout(timer);
		if (request) { request.abort(); request = null; }
		box.hidden = true;
		document.documentElement.style.overflow = overflow;
		held.forEach(function (el) { el.inert = false; });
		if (before && before !== document.body && before.isConnected && !before.closest('.avtp-search')) { before.focus({ preventScroll: true }); }
		else { input.blur(); }
	}
	/** A shortcut with Ctrl or Alt: the menu opens with this line chosen, Enter goes there. */
	function choose(row) {
		if (row.fill) { fill(row.fill); return; }
		fill(row.title);
		var at = rows.findIndex(function (a) { return row.url && a.getAttribute('href') === row.url; });
		if (at > 0) { select(at, true); }
	}
	/** Typing opens the menu, unless the person turned it off (single keys can get in the way of voice control). */
	function keysOn() { try { return localStorage.avtpKeys !== 'off'; } catch (err) { return true; } }
	function taken(el) {
		return typing(el) || !!(el && el.closest && el.closest('dialog,[role=dialog]:not(#avs),[role=slider],[role=listbox]:not(.avs-list),[role=menu],[role=radiogroup],[role=application],[data-own-keys],video,audio')) || !!document.querySelector('dialog[open]');
	}
	function typeAnywhere(e, at) {
		if (outside || e.ctrlKey !== e.altKey || e.metaKey || e.repeat || !keysOn()) { return false; }
		if (e.ctrlKey && !(e.getModifierState && e.getModifierState('AltGraph'))) { return false; }
		var dead = e.key === 'Dead';
		if (!dead && (Array.from(e.key).length !== 1 || !/[\p{L}\p{N}!?#@/]/u.test(e.key)) || taken(at)) { return false; }
		if (isOpen()) { // The field lost the focus: the key goes into it.
			if (panel) { return false; }
			input.focus();
			return true;
		}
		if (dead || e.key === '/') { open(''); if (!dead) { e.preventDefault(); } return true; } // The browser writes the mark and its letter itself.
		e.preventDefault();
		open(e.key);
		input.setSelectionRange(input.value.length, input.value.length);
		return true;
	}

	/* ------------------------------------------------------------ keyboard */

	function combo(e) {
		var k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : /^Digit\d$/.test(e.code) ? e.code.slice(5) : '';
		// The letter on the key when it is a Latin one, otherwise its place (Cyrillic keyboards).
		if (/^[a-z0-9]$/i.test(e.key)) { k = e.key.toLowerCase(); }
		return k && (e.ctrlKey || e.metaKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey ? 'shift+' : '') + k;
	}
	/** The person's own shortcuts first, then the menu's. */
	function bind() {
		shortcuts = {};
		var all = [];
		addons().forEach(function (a) { all = all.concat(!outside && callAddon(a, 'shortcuts') || []); });
		cfg.sections.forEach(function (s) { all = all.concat(s.rows); });
		all.forEach(function (row) {
			if (row.shortcut && !shortcuts[row.shortcut]) { shortcuts[row.shortcut] = row; }
		});
	}
	bind();

	function onKey(e) {
		if (e.isComposing || e.defaultPrevented) { return; }
		var at = focused(), inside = isOpen() && box.contains(at);
		if (typeAnywhere(e, at) || e.getModifierState && e.getModifierState('AltGraph')) { return; } // AltGr types Latvian letters.
		var pressed = combo(e);
		if (pressed === cfg.open && !e.repeat) {
			if (at && at.isContentEditable) { return; } // Ctrl+K adds a link in text editors.
			e.preventDefault();
			if (isOpen()) { close(); } else { open(''); }
			return;
		}
		if (isOpen()) {
			if (e.key === 'Escape') {
				if (bar && bar.querySelector('details[open], .is-open')) { return; } // A menu of the bar closes first.
				e.preventDefault();
				if (panel) { draw(); input.focus(); } else { close(); }
				return;
			}
			if (panel && at !== input) { return; }
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				if (rows.length && (inside || !at || at === document.body)) {
					e.preventDefault();
					var step = e.key === 'ArrowDown' ? 1 : -1;
					select(on < 0 ? (step > 0 ? 0 : rows.length - 1) : (on + step + rows.length) % rows.length, true);
				}
				return;
			}
			if (e.key === 'Enter' && at === input && rows[on]) {
				e.preventDefault();
				if ((e.ctrlKey || e.metaKey) && rows[on].getAttribute('href') !== '#') { window.open(rows[on].href, '_blank', 'noopener'); } else { rows[on].click(); }
				return;
			}
		}
		if (!pressed || e.repeat) {
			return;
		}
		if (pressed.indexOf('+') > -1 && shortcuts[pressed] && !typing(at)) {
			e.preventDefault();
			choose(shortcuts[pressed]);
		}
	}
	document.addEventListener('keydown', function (e) {
		if (!outside || isOpen()) { onKey(e); }
	}, true);
	if (outside) { // A page with its own Ctrl+K keeps it.
		document.addEventListener('keydown', function (e) {
			if (!isOpen()) { onKey(e); }
		});
	}

	/* ------------------------------------------------------ bar and main page */

	if (bar) {
		bar.querySelectorAll('.avtp-search').forEach(function (form) {
			var field = form.querySelector('input');
			var hint = make('kbd', 'avs-hint', keyNames(cfg.open).join(' '));
			hint.setAttribute('aria-hidden', 'true');
			form.appendChild(hint);
			form.addEventListener('click', function () { open(field.value); });
			field.addEventListener('input', function () { // Reached with Tab and typed in.
				var text = field.value;
				field.value = '';
				if (isOpen()) { input.value = text; draw(); ask(); input.focus(); } else { open(text); }
			});
		});
	}
	window.addEventListener('pageshow', function (e) { if (e.persisted) { close(); } });

	/* --------------------------------------------------------- first visit */

	/** The visible place the menu comes from: the search field, or the menu button on small screens. */
	function source() {
		var field = bar && bar.querySelector('.avtp-side > .avtp-search');
		return field && field.offsetWidth ? field : bar && bar.querySelector('.avtp-apps > summary');
	}
	/** A small sign under the search field that says how to open the menu. */
	function point(from) {
		var tip = make('div'), at = from.getBoundingClientRect(), touch = window.matchMedia('(hover:none)').matches;
		tip.id = 'avs-tip';
		tip.setAttribute('role', 'status');
		if (touch) {
			tip.textContent = from.tagName === 'SUMMARY' ? 'Menu and search are here' : 'Tap here for the menu and search';
		} else {
			tip.append(keysOn() ? 'Just start typing, or press ' : 'Press ', keys(cfg.open), keysOn() ? ' for the menu' : ' to open the menu');
		}
		document.body.appendChild(tip);
		var left = Math.max(8, Math.min(at.left, window.innerWidth - tip.offsetWidth - 8));
		tip.style.left = left + 'px';
		tip.style.top = at.bottom + 14 + 'px';
		tip.style.setProperty('--at', Math.min(at.left + Math.min(at.width / 2, 60), window.innerWidth - 24) - left + 'px');
		from.classList.add('avs-here');
		function gone() {
			clearTimeout(wait);
			tip.remove();
			from.classList.remove('avs-here');
			document.removeEventListener('pointerdown', gone, true);
			document.removeEventListener('keydown', gone, true);
		}
		var wait = setTimeout(gone, 6000);
		document.addEventListener('pointerdown', gone, true);
		document.addEventListener('keydown', gone, true);
	}
	/** Tells the page that the menu has finished: the front page wall of the theme waits for it. */
	function introduced() {
		document.documentElement.dataset.menuIntro = 'done';
		document.dispatchEvent(new Event('astravita:menu-intro'));
	}
	/** Once: the menu grows out of the search field and goes back into it. The page stays usable. */
	function introduce() {
		var from = source();
		if (!from || isOpen()) { introduced(); return; }
		if (window.matchMedia('(prefers-reduced-motion:reduce)').matches || !Element.prototype.animate) {
			point(from);
			introduced();
			return;
		}
		if (!box) { build(); }
		input.value = '';
		draw();
		var top = Math.max(0, bar.getBoundingClientRect().bottom), at = from.getBoundingClientRect();
		box.style.top = top + 'px';
		box.setAttribute('aria-hidden', 'true');
		input.tabIndex = -1;
		box.hidden = false;
		var small = {
			transform: 'translate(' + at.left + 'px,' + (at.top - top) + 'px) scale(' + at.width / window.innerWidth + ',' + at.height / box.offsetHeight + ')',
			borderRadius: '60px', opacity: 0.35
		};
		var full = { transform: 'none', borderRadius: '0px', opacity: 1 };
		box.style.transformOrigin = '0 0';
		box.style.animation = 'none';
		var move = box.animate([small, full], { duration: 650, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
		var wait = setTimeout(end, 650 + 1700), going = false;

		function stop() { // Put everything back at once.
			clearTimeout(wait);
			move.onfinish = null;
			move.cancel();
			box.hidden = true;
			box.removeAttribute('aria-hidden');
			box.style.transformOrigin = box.style.animation = '';
			input.tabIndex = 0;
			intro = null;
			introduced();
			document.removeEventListener('keydown', key, true);
			window.removeEventListener('wheel', end);
			window.removeEventListener('touchmove', end);
		}
		function end() {
			if (going) { return; }
			going = true;
			clearTimeout(wait);
			var now = getComputedStyle(box);
			var here = { transform: now.transform, borderRadius: now.borderRadius, opacity: now.opacity };
			move.cancel();
			move = box.animate([here, small], { duration: 600, easing: 'cubic-bezier(.55,0,.6,1)', fill: 'both' });
			move.onfinish = function () {
				stop();
				point(from);
			};
		}
		function key(e) {
			if (e.key === 'Escape') { end(); }
		}
		document.addEventListener('keydown', key, true);
		window.addEventListener('wheel', end, { passive: true });
		window.addEventListener('touchmove', end, { passive: true });
		intro = { stop: stop, end: end };
	}

	if (cfg.start === 'intro' && bar) {
		var first = false;
		try { // Without storage it would come back on every page, so then it isn't shown.
			first = !localStorage.getItem('avs-intro');
		} catch (err) {}
		if (first) {
			document.documentElement.dataset.menuIntro = 'wait';
			var begin = function () {
				if (document.hidden) {
					document.addEventListener('visibilitychange', begin, { once: true });
					return;
				}
				setTimeout(function () {
					if (box && !box.hidden) { introduced(); return; } // Already found it.
					try { localStorage.setItem('avs-intro', '1'); } catch (err) {}
					introduce();
				}, 1000);
			};
			if (document.readyState === 'complete') { begin(); } else { window.addEventListener('load', begin, { once: true }); }
		}
	}
	/** The places and commands for a text: title, about, icon, and a url or run. For deep thinking. */
	window.AstraVitaSearch.find = function (text) {
		var all = new URL(cfg.all);
		all.searchParams.set('s', text);
		return found(plain(text).split(/\s+/).filter(Boolean)).filter(function (r) { return r.run || r.url && r.url !== '#copy'; }).concat({ title: 'Search for “' + text + '”', about: 'In all of AstraVita', url: all.href, icon: 'search' }).map(function (r) {
			return { name: r.title, text: r.about || '', svg: icon(r.icon).querySelector('svg'), url: r.run ? '' : r.url, run: r.run, tone: '' };
		});
	};
	window.AstraVitaSearch.open = open;
	window.AstraVitaSearch.close = close;
	window.AstraVitaSearch.fill = fill;
	window.AstraVitaSearch.panel = showPanel;
	window.AstraVitaSearch.refresh = refresh;
} };
if (window.AVTP_SEARCH) {
	window.AstraVitaSearch.start(window.AVTP_SEARCH, document);
}
