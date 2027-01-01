/*
 * Hidden menus (F, or Alt M): the page has the whole screen. A small sign says how to open the menu.
 * Deep thinking (D, or Alt K): one thing at a time, moved with the arrows.
 *   Menu:  left and right to the next one, down or Enter a level deeper, up or Esc a level back.
 *   Page:  left and right to the next part, the rest of the page goes dark; up from the top is the menu again.
 * Everything it shows is read from the menu grid, so new plugins are in it by themselves.
 */
(function () {
	'use strict';
	var bar = document.getElementById('avtp-bar');
	var html = document.documentElement;
	if (!bar || !window.HTMLDialogElement || !bar.querySelector('.avtp-links')) { return; }
	var mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
	var tab = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { if (v) { sessionStorage.setItem(k, v); } else { sessionStorage.removeItem(k); } } catch (e) {} } };
	function make(tag, name, text) {
		var el = document.createElement(tag);
		if (name) { el.className = name; }
		if (text) { el.textContent = text; }
		if (tag === 'button') { el.type = 'button'; }
		return el;
	}
	function press(label, key, run, name) {
		var b = make('button', name || '');
		b.append(label);
		if (key) { b.append(make('kbd', '', key)); }
		b.addEventListener('click', run);
		return b;
	}

	/* ------------------------------------------------------- hidden menus */

	var pill = make('div', 'avtp-pill'), where = make('output');
	pill.setAttribute('role', 'group');
	pill.setAttribute('aria-label', 'Menu');
	function only(b, what) { b.setAttribute('data-' + what + '-only', ''); return b; }
	pill.append(
		press('Menu', mac ? '⌘ K' : 'Ctrl K', function (e) { e.stopPropagation(); if (window.AstraVitaSearch && window.AstraVitaSearch.open) { window.AstraVitaSearch.open(''); } else { map(); } }),
		only(press('Deep thinking', 'D', map), 'focus'),
		only(press('‹', '', function () { move(-1); }), 'deep'),
		only(where, 'deep'),
		only(press('›', '', function () { move(1); }), 'deep'),
		only(press('Where to', '↑', map), 'deep'),
		press('Show the menus', 'F', function () { focus(false); })
	);
	pill.querySelectorAll('button').forEach(function (b) { if (b.textContent === '‹') { b.setAttribute('aria-label', 'Previous part'); } if (b.textContent === '›') { b.setAttribute('aria-label', 'Next part'); } });
	bar.appendChild(pill);
	var calm;
	function wake() {
		pill.classList.remove('is-calm');
		clearTimeout(calm);
		calm = setTimeout(function () { pill.classList.add('is-calm'); }, 3500);
	}

	function full(on) {
		if (on && !document.fullscreenElement && html.requestFullscreen) {
			html.requestFullscreen({ navigationUI: 'hide' }).then(function () {
				// Chrome gives Esc to the page then: one level back, and only at the end out of the full screen.
				if (navigator.keyboard && navigator.keyboard.lock) { navigator.keyboard.lock(['Escape']).catch(function () {}); }
			}).catch(function () {});
		} else if (!on && document.fullscreenElement) {
			document.exitFullscreen().catch(function () {});
		}
	}
	function focus(on, still) {
		html.toggleAttribute('data-avtp-focus', on);
		tab.set('avtpFocus', on ? '1' : '');
		if (on) {
			bar.querySelectorAll('details[open]').forEach(function (d) { d.open = false; });
			wake();
		} else {
			page(false);
			if (dialog && dialog.open) { dialog.close(); }
		}
		if (!still) { full(on); }
		window.dispatchEvent(new Event('resize'));
	}
	var was = false;
	document.addEventListener('fullscreenchange', function () {
		if (was && !document.fullscreenElement && html.hasAttribute('data-avtp-focus')) { focus(false, true); }
		was = !!document.fullscreenElement;
	});
	document.addEventListener('pointermove', function () { if (html.hasAttribute('data-avtp-focus')) { wake(); } }, { passive: true });

	/* -------------------------------------------------- deep: the menu */

	var dialog, ring, path, keys, level = [], at = 0, up = [];
	function tree() {
		var out = [];
		bar.querySelectorAll('.avtp-links .avtp-sec').forEach(function (s) {
			var name = s.querySelector('h3');
			var kids = Array.prototype.map.call(s.querySelectorAll('.avtp-row'), function (a) {
				var small = a.querySelector('small'), b = a.querySelector('b');
				return { name: b ? b.textContent : a.textContent.trim(), text: small ? small.textContent : '', svg: a.querySelector('svg'), url: a.href, here: a.href.split('#')[0] === location.href.split(/[?#]/)[0], tone: s.className };
			});
			if (kids.length) { out.push({ name: name ? name.textContent : 'Menu', text: kids.map(function (k) { return k.name; }).join(', '), svg: kids[0].svg, kids: kids, tone: s.className }); }
		});
		var start = Array.prototype.map.call(bar.querySelectorAll('.avtp-rays>a'), function (a) { return { name: a.querySelector('b').textContent, text: '', svg: a.querySelector('svg'), url: a.href, tone: '' }; });
		if (start.length) { out.push({ name: 'Start something', text: start.map(function (k) { return k.name; }).join(', '), svg: bar.querySelector('.avtp-star svg'), kids: start, tone: '' }); }
		return out;
	}
	function build() {
		dialog = make('dialog', 'avtp-deep');
		dialog.setAttribute('aria-label', 'Deep thinking: the menu one place at a time');
		path = make('nav', 'avtp-path');
		path.setAttribute('aria-label', 'Where you are');
		ring = make('div', 'avtp-ring');
		keys = make('div', 'avtp-keys');
		keys.append(press('Before', '←', function () { turn(-1); }), press('Next', '→', function () { turn(1); }), press('Deeper', '↓', deeper), press('Back', '↑', back));
		dialog.append(path, ring, keys);
		bar.appendChild(dialog);
		dialog.addEventListener('cancel', function (e) { e.preventDefault(); back(); });
		dialog.addEventListener('keydown', function (e) {
			if (e.altKey || e.ctrlKey || e.metaKey) { return; }
			var run = { ArrowLeft: function () { turn(-1); }, ArrowRight: function () { turn(1); }, ArrowDown: deeper, ArrowUp: function () { if (up.length) { back(); } }, Home: function () { turn(-at); }, End: function () { turn(level.length - 1 - at); } }[e.key];
			if (run) { e.preventDefault(); e.stopPropagation(); run(); }
		});
		var x0 = null;
		ring.addEventListener('pointerdown', function (e) { x0 = [e.clientX, e.clientY]; });
		ring.addEventListener('pointerup', function (e) {
			if (!x0) { return; }
			var dx = e.clientX - x0[0], dy = e.clientY - x0[1];
			x0 = null;
			if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { turn(dx < 0 ? 1 : -1); swiped = true; } else if (Math.abs(dy) > 60) { swiped = true; if (dy < 0) { deeper(); } else { back(); } }
			setTimeout(function () { swiped = false; }, 60);
		});
		var turnedAt = 0;
		ring.addEventListener('wheel', function (e) {
			e.preventDefault();
			var by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
			if (Date.now() - turnedAt > 260 && Math.abs(by) > 8) { turnedAt = Date.now(); turn(by > 0 ? 1 : -1); }
		}, { passive: false });
	}
	var swiped = false;
	function draw() {
		ring.replaceChildren.apply(ring, level.map(function (n, i) {
			var el = make(n.url ? 'a' : 'button');
			if (n.url) { el.href = n.url; el.draggable = false; }
			el.className = n.tone.replace(/\bavtp-sec\b(?!-)/, '').trim();
			if (n.svg) { el.append(n.svg.cloneNode(true)); }
			el.append(make('b', '', n.name));
			if (n.text) { el.append(make('small', '', n.text)); }
			el.addEventListener('click', function (e) {
				if (e.ctrlKey || e.metaKey || e.shiftKey) { return; }
				e.preventDefault();
				if (swiped) { return; }
				if (i === at) { deeper(); } else { turn(i - at); }
			});
			return el;
		}));
		path.replaceChildren();
		var trail = up.concat([{ level: level, at: at }]);
		trail.forEach(function (t, i) {
			var b = press(i ? trail[i - 1].level[trail[i - 1].at].name : 'AstraVita', '', function () { while (up.length > i) { back(); } });
			if (i === trail.length - 1) { b.setAttribute('aria-current', 'true'); }
			path.append(b);
		});
		var x = press('Close', 'Esc', leave);
		x.setAttribute('data-avtp-close', '');
		path.append(x);
		place();
	}
	function place() {
		Array.prototype.forEach.call(ring.children, function (el, i) {
			var d = i - at, far = Math.abs(d);
			el.style.setProperty('--d', d);
			el.style.setProperty('--z', far ? Math.max(0.3, 0.52 - far * 0.06) : 1);
			el.style.setProperty('--o', far > 2 ? 0 : far ? 0.5 : 1);
			el.tabIndex = far ? -1 : 0;
			el.style.visibility = far > 2 ? 'hidden' : '';
		});
		keys.children[0].disabled = at === 0;
		keys.children[1].disabled = at === level.length - 1;
		keys.children[3].disabled = !up.length;
		if (ring.children[at]) { ring.children[at].focus({ preventScroll: true }); }
	}
	function turn(by) {
		at = Math.max(0, Math.min(level.length - 1, at + by));
		place();
	}
	function deeper() {
		var n = level[at];
		if (n.kids) {
			up.push({ level: level, at: at });
			level = n.kids;
			at = Math.max(0, level.findIndex(function (k) { return k.here; }));
			draw();
		} else if (n.here) {
			dialog.close();
			page(true);
		} else {
			tab.set('avtpDeep', 'page');
			location.href = n.url;
		}
	}
	function back() {
		var t = up.pop();
		if (!t) { leave(); return; }
		level = t.level;
		at = t.at;
		draw();
	}
	function leave() {
		dialog.close();
		page(false);
		focus(false);
	}
	function map() {
		if (!dialog) { build(); }
		if (dialog.open) { return; }
		page(false);
		if (!html.hasAttribute('data-avtp-focus')) { focus(true); }
		up = [];
		level = tree();
		at = Math.max(0, level.findIndex(function (s) { return s.kids.some(function (k) { return k.here; }); }));
		dialog.showModal();
		if (level[at].kids.some(function (k) { return k.here; })) { deeper(); } else { draw(); }
	}

	/* -------------------------------------------------- deep: the page */

	var parts = [], part = 0;
	function big(el) {
		var r = el.getBoundingClientRect(), s = getComputedStyle(el);
		return r.width > 40 && r.height > 20 && s.position !== 'fixed' && s.display !== 'none' && s.visibility !== 'hidden';
	}
	/** The page as parts of about one screen. A box is opened up as long as it is much higher than the screen. */
	function split(el, deep) {
		var kids = Array.prototype.filter.call(el.children, big);
		if (deep > 9 || !kids.length || (el.offsetHeight < innerHeight * 0.9 && deep > 1) || /^(FORM|TABLE|FIGURE|P|UL|OL|DL)$/.test(el.tagName) && el.offsetHeight < innerHeight * 1.6) { return [[el]]; }
		return kids.reduce(function (out, k) { return out.concat(k.offsetHeight > innerHeight * 0.9 || kids.length === 1 ? split(k, deep + 1) : [[k]]); }, []);
	}
	function cut() {
		var main = document.querySelector('main') || document.querySelector('#main,#content,.site-main') || document.body;
		var raw = split(main, 0).filter(function (g) { return !g[0].closest('#avtp-bar,.site-footer,footer,script,style'); });
		parts = [];
		var high = 0;
		raw.forEach(function (g) { // Small ones, such as a title and its text, stay together.
			var h = g[0].offsetHeight, last = parts[parts.length - 1];
			if (last && high + h < innerHeight * 0.55 && !/^H[12]$/.test(g[0].tagName)) { last.push(g[0]); high += h; } else { parts.push(g); high = h; }
		});
	}
	function show(scroll) {
		document.querySelectorAll('.avtp-dim,.avtp-now').forEach(function (el) { el.classList.remove('avtp-dim', 'avtp-now'); });
		if (!parts.length) { return; }
		part = Math.max(0, Math.min(parts.length - 1, part));
		parts.forEach(function (g, i) { g.forEach(function (el) { el.classList.add(i === part ? 'avtp-now' : 'avtp-dim'); }); });
		where.textContent = (part + 1) + ' of ' + parts.length;
		if (scroll) {
			var top = parts[part][0].getBoundingClientRect().top, end = parts[part][parts[part].length - 1].getBoundingClientRect().bottom, room = innerHeight - (end - top);
			scrollTo({ top: scrollY + top - Math.max(70, room / 2), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
		}
	}
	function page(on) {
		html.toggleAttribute('data-avtp-deep', on);
		tab.set('avtpDeep', on ? 'page' : '');
		if (on) { cut(); part = 0; wake(); show(true); } else { parts = []; document.querySelectorAll('.avtp-dim,.avtp-now').forEach(function (el) { el.classList.remove('avtp-dim', 'avtp-now'); }); }
	}
	function move(by) {
		var now = parts[part] && parts[part][0];
		cut(); // The page may have grown since.
		var same = parts.findIndex(function (g) { return g.indexOf(now) > -1; });
		part = (same > -1 ? same : part) + by;
		show(true);
	}
	document.addEventListener('focusin', function (e) { // Tab into a dark part: that part is lit.
		var i = parts.findIndex(function (g) { return g.some(function (el) { return el.contains(e.target); }); });
		if (i > -1 && i !== part) { part = i; show(true); }
	});

	/* --------------------------------------------------------- keys */

	function oneKey() { try { return localStorage.avtpKeys !== 'off'; } catch (e) { return true; } }
	function busy(el) {
		return el && el.closest && (el.closest('input:not([type=button]):not([type=submit]):not([type=checkbox]),textarea,select,[contenteditable],[role=slider],[role=listbox],[role=menu],[role=radiogroup],video,audio,#avs') || el.closest('dialog,[role=dialog]'));
	}
	document.addEventListener('keydown', function (e) {
		if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyM' || e.code === 'KeyK') && !(e.getModifierState && e.getModifierState('AltGraph'))) {
			e.preventDefault();
			if (e.code === 'KeyM') { focus(!html.hasAttribute('data-avtp-focus')); } else if (dialog && dialog.open) { leave(); } else { map(); }
			return;
		}
		if (oneKey() && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (!busy(e.target) || (dialog && dialog.contains(e.target))) && !e.repeat && !e.isComposing && (e.code === 'KeyF' || e.code === 'KeyD') && !document.querySelector('dialog[open]:not(.avtp-deep)')) {
			e.preventDefault();
			if (e.code === 'KeyF') { if (dialog && dialog.open) { leave(); } focus(!html.hasAttribute('data-avtp-focus')); } else if (dialog && dialog.open) { leave(); } else { map(); }
			return;
		}
		if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || busy(e.target)) { return; }
		if (html.hasAttribute('data-avtp-deep') && parts.length) {
			var g = parts[part], top = g[0].getBoundingClientRect().top, end = g[g.length - 1].getBoundingClientRect().bottom;
			if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
				e.preventDefault();
				move(e.key === 'ArrowRight' ? 1 : -1);
			} else if (e.key === 'Escape' || (e.key === 'ArrowUp' && (top >= 0 || scrollY < 4))) {
				e.preventDefault();
				map();
			} else if (e.key === 'ArrowDown' && end <= innerHeight) { // A level deeper: into the part.
				var first = g.map(function (el) { return el.matches('a[href],button') ? el : el.querySelector('a[href],button:not(:disabled),input:not([type=hidden]),textarea,select'); }).filter(Boolean)[0];
				if (first && !g.some(function (el) { return el.contains(document.activeElement); })) { e.preventDefault(); first.focus({ preventScroll: true }); }
			}
		} else if (e.key === 'Escape' && html.hasAttribute('data-avtp-focus')) {
			focus(false);
		}
	});

	/* In the menus themselves: the arrows go to the nearest link in that direction. */
	bar.addEventListener('keydown', function (e) {
		var dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		var box = e.target.closest('.avtp-menu,.avtp-rail,.avtp-foot,.avtp-today');
		if (!dir || !box || e.altKey || e.ctrlKey || e.metaKey || (e.target.matches('input:not([type=checkbox])') && e.key !== 'ArrowDown')) { return; }
		var a = e.target.getBoundingClientRect(), best = null, least = Infinity;
		var from = [a.left + a.width / 2, a.top + a.height / 2];
		box.querySelectorAll('a[href],button,input').forEach(function (el) {
			var r = el.getBoundingClientRect();
			if (el === e.target || !r.width) { return; }
			var x = r.left + r.width / 2 - from[0], y = r.top + r.height / 2 - from[1], along = x * dir[0] + y * dir[1], side = Math.abs(x * dir[1]) + Math.abs(y * dir[0]);
			if (along > 6 && along + side * 2.5 < least) { least = along + side * 2.5; best = el; }
		});
		if (!best && box.matches('.avtp-rail--left') && e.key === 'ArrowRight') { best = bar.querySelector('.avtp-rail--right button'); }
		if (!best && box.matches('.avtp-rail--right') && e.key === 'ArrowLeft') { best = bar.querySelector('.avtp-rail--left .avtp-place[aria-current],.avtp-rail--left .avtp-place'); }
		if (best) { e.preventDefault(); best.focus(); }
	});

	/* F and D can be switched off: some people steer the browser with single letters or with their voice. */
	bar.querySelectorAll('[data-avtp-keys]').forEach(function (box) {
		box.checked = oneKey();
		box.addEventListener('change', function () { try { localStorage.avtpKeys = box.checked ? 'on' : 'off'; } catch (e) { /* this page only */ } });
	});

	bar.querySelectorAll('[data-avtp-focus]').forEach(function (b) { b.addEventListener('click', function () { focus(true); }); });
	bar.querySelectorAll('[data-avtp-deep]').forEach(function (b) { b.addEventListener('click', map); });
	if (html.hasAttribute('data-avtp-focus')) { wake(); }
	/* The theme opened another page without a reload: go on there. */
	window.addEventListener('astravita:page', function () {
		if (html.hasAttribute('data-avtp-focus')) { wake(); }
		if (tab.get('avtpDeep') === 'page') { setTimeout(function () { page(true); }, 250); }
	});
	if (html.hasAttribute('data-avtp-deep')) {
		var begin = function () { setTimeout(function () { page(true); }, 250); };
		if (document.readyState === 'complete') { begin(); } else { window.addEventListener('load', begin, { once: true }); }
	}
})();
