/*
 * Hidden menus (type F and Enter, or Alt M): the page has the whole screen. A small sign says how to open the menu.
 * Deep thinking (type D and Enter, or Alt K): one thing at a time, moved with the arrows, the wheel or a finger.
 *   Menu:  left and right to the next one, down or Enter a level deeper, up or Esc a level back. Typing finds a place.
 *   Page:  left and right to the next part, the rest of the page goes dark; Esc is the menu again. Typing opens the search.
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
		only(press('Deep thinking', 'D ↵', map), 'focus'),
		only(press('‹', '', function () { move(-1); }), 'deep'),
		only(where, 'deep'),
		only(press('›', '', function () { move(1); }), 'deep'),
		only(press('Where to', 'Esc', map), 'deep'),
		press('Show the menus', 'Esc', function () { focus(false); })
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
		// The browser puts the page in front of everything that was open before the full screen: the menu comes in front again.
		if (was && dialog && dialog.open) { dialog.close(); dialog.showModal(); place(); }
	});
	document.addEventListener('pointermove', function () { if (html.hasAttribute('data-avtp-focus')) { wake(); } }, { passive: true });

	/* -------------------------------------------------- deep: the menu */

	var dialog, ring, path, keys, level = [], at = 0, up = [], asked = '';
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
			if (e.metaKey || e.ctrlKey !== e.altKey || e.isComposing) { return; }
			if (oneKey() && Array.from(e.key).length === 1 && (/[\p{L}\p{N}]/u.test(e.key) || (asked && e.key === ' ')) || asked && e.key === 'Backspace') { // Typed: the places with this name.
				e.preventDefault();
				e.stopPropagation();
				ask(e.key === 'Backspace' ? asked.slice(0, -1) : asked + e.key);
				return;
			}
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
	function ask(text) {
		if (!window.AstraVitaSearch || !window.AstraVitaSearch.find) { return; }
		asked = text;
		if (!text.trim()) { asked = ''; top(); return; }
		up = [{ level: tree(), at: 0 }];
		level = window.AstraVitaSearch.find(text);
		at = 0;
		draw();
	}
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
			var b = press(i && asked && i === trail.length - 1 ? '“' + asked + '”' : i ? trail[i - 1].level[trail[i - 1].at].name : 'AstraVita', '', function () { while (up.length > i) { back(); } });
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
		if (!n) { return; }
		if (n.run) { leave(); n.run(); return; }
		if (n.kids) {
			asked = '';
			up.push({ level: level, at: at });
			level = n.kids;
			at = Math.max(0, level.findIndex(function (k) { return k.here; }));
			draw();
		} else if (n.here) {
			dialog.close();
			page(true);
		} else {
			tab.set('avtpDeep', 'page');
			dialog.classList.add('is-going'); // The others go, this one stays until its page is here.
			location.href = n.url;
		}
	}
	function back() {
		var t = up.pop();
		asked = '';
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
		asked = '';
		dialog.classList.remove('is-going');
		dialog.showModal();
		top();
	}
	function top() {
		up = [];
		level = tree();
		at = Math.max(0, level.findIndex(function (s) { return s.kids.some(function (k) { return k.here; }); }));
		if (level[at].kids.some(function (k) { return k.here; })) { deeper(); } else { draw(); }
	}

	/* -------------------------------------------------- deep: the page */

	var parts = [], part = 0, later = 0;
	var quiet = matchMedia('(prefers-reduced-motion:reduce)');
	var OWN = '#avtp-bar,#avs,#avs-tip,#wpadminbar,.look-switch,dialog,script,style,link,template,noscript,.avtp-burst,.page-wait';
	/** How much may move here: 0 nothing, 1 a fade, 2 a little, 3 everything. */
	function lively() {
		var d = html.dataset;
		if (quiet.matches || d.look === 'access' || d.fx === 'still' || d.aStill === 'on') { return 0; }
		return d.look === 'minimal' ? 1 : d.fx === 'light' ? 2 : 3;
	}
	function kidsOf(el) { return Array.prototype.slice.call(el.children); }
	function big(el) {
		var r = el.getBoundingClientRect(), s = getComputedStyle(el);
		return r.width > 40 && r.height > 20 && s.position !== 'fixed' && s.display !== 'none' && s.visibility !== 'hidden';
	}
	/** Sky, petals, borders: seen, but nothing to read or to use. Never a part of its own. */
	function decor(el) {
		return el.matches('canvas,[aria-hidden=true]') || (!(el.textContent || '').trim() && !el.matches('img,video,iframe,input,audio,object') && !el.querySelector('img,video,iframe,input,button,select,textarea,audio,object,svg'));
	}
	/** The page as parts of about one screen. A box is opened up as long as it is much higher than the screen, or has a side column. */
	function split(el, deep) {
		var kids = kidsOf(el).filter(function (k) { return big(k) && !decor(k); });
		if (deep > 16 || !kids.length || (deep && getComputedStyle(el).position === 'sticky')) { return [[el]]; }
		if (el.matches('ul,ol') && el.querySelector(':scope>.activity-item')) { return kids.map(function (k) { return [k]; }); } // A feed: one post at a time.
		if (el.querySelectorAll('.activity-item').length > 1) { return kids.reduce(function (out, k) { return out.concat(k.querySelector('.activity-item') ? split(k, deep + 1) : [[k]]); }, []); }
		if (el.querySelector('aside') && deep < 6) { return kids.reduce(function (out, k) { return out.concat(split(k, deep + 1)); }, []); }
		if ((el.offsetHeight < innerHeight * 0.9 && deep > 1) || /^(FORM|TABLE|FIGURE|P|UL|OL|DL|ASIDE)$/.test(el.tagName) && el.offsetHeight < innerHeight * 1.6) { return [[el]]; }
		return kids.reduce(function (out, k) { return out.concat(k.offsetHeight > innerHeight * 0.9 || kids.length === 1 ? split(k, deep + 1) : [[k]]); }, []);
	}
	function cut() {
		var main = document.querySelector('main') || document.querySelector('#main,#content,.site-main') || document.body;
		var raw = split(main, 0).filter(function (g) { return !g[0].closest('#avtp-bar,.site-footer,footer,script,style'); });
		parts = [];
		raw.forEach(function (g) { // Small ones, such as a title and its text, stay together.
			if (g[0].matches('.activity-item')) { parts.push(g); return; }
			var last = parts[parts.length - 1], from = last && last[0].getBoundingClientRect().top, to = g[0].getBoundingClientRect().bottom;
			if (last && last.length === 1 && /^H[1-4]$/.test(last[0].tagName) && g[0].tagName !== 'ASIDE') { last.push(g[0]); return; } // A title is never alone.
			if (last && !last[0].matches('.activity-item') && to > from && to - from < innerHeight * 0.8 && !/^(H[12]|ASIDE)$/.test(g[0].tagName) && last[0].tagName !== 'ASIDE') { last.push(g[0]); } else { parts.push(g); }
		});
	}
	function clear() {
		document.querySelectorAll('.avtp-dim,.avtp-now').forEach(function (el) { el.classList.remove('avtp-dim', 'avtp-now'); });
	}
	/** Everything that is not lit goes. What lies behind the lit part, such as its sky, stays. */
	function shade(lit) {
		clear();
		(function walk(box) {
			kidsOf(box).forEach(function (el) {
				if (el.matches(OWN)) { return; }
				if (lit.indexOf(el) > -1) { el.classList.add('avtp-now'); return; }
				if (lit.some(function (l) { return el.contains(l); })) { walk(el); return; }
				if (decor(el) && (!el.offsetHeight || /absolute|fixed/.test(getComputedStyle(el).position))) { return; }
				el.classList.add('avtp-dim');
			});
		})(document.body);
	}
	/** The blocks of a part that come in one after the other. */
	function pieces(el, deep) {
		var kids = kidsOf(el).filter(function (k) { return big(k) && !decor(k); });
		if (deep > 4 || !kids.length || el.matches('form,p,ul,ol,table,a,button,figure,article,.card,.avtp-piece')) { return [el]; }
		if (kids.length > 1 && el.offsetHeight < 140) { return [el]; }
		return kids.reduce(function (out, k) { return out.concat(pieces(k, deep + 1)); }, []);
	}
	/** One small thing of the look: a star, a petal, a stitch, a drop, a bubble, a pen stroke. */
	var SHAPES = {
		space: function (c, r) { c.fillStyle = '#ffd98a'; c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, q = i % 2 ? r * 0.28 : r * 1.25; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); },
		flowers: function (c, r) { c.fillStyle = '#d6323a'; c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-r * 1.2, r * 0.1, -r * 0.7, -r, 0, -r * 0.7); c.bezierCurveTo(r * 0.7, -r, r * 1.2, r * 0.1, 0, r); c.fill(); },
		paper: function (c, r) { c.strokeStyle = '#2b3a78'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); for (var i = 0; i < 6; i++) { var a = i * Math.PI * 0.8 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); },
		woven: function (c, r) { c.strokeStyle = '#a3182b'; c.lineWidth = r * 0.42; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r * 0.7, -r * 0.7); c.lineTo(r * 0.7, r * 0.7); c.moveTo(r * 0.7, -r * 0.7); c.lineTo(-r * 0.7, r * 0.7); c.stroke(); },
		amber: function (c, r) { c.fillStyle = '#e08a14'; c.beginPath(); c.ellipse(0, 0, r, r * 0.74, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,200,.75)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.28, r * 0.3, r * 0.16, -0.5, 0, 7); c.fill(); },
		aero: function (c, r) { r *= 1.2; c.fillStyle = 'rgba(120,205,250,.38)'; c.strokeStyle = 'rgba(20,130,205,.85)'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.4, r * 0.34, r * 0.18, -0.6, 0, 7); c.fill(); },
		terminal: function (c, r) { sign(c, r, '*', '#ffb000'); },
		matrix: function (c, r) { sign(c, r, 'ｱｶｻﾀﾅﾊﾏﾔﾗﾜ01'.charAt(Math.floor(r * 97) % 12), '#3dff7c'); },
		linux: function (c, r) { c.fillStyle = '#3b3a42'; c.fillRect(-r, -r * 0.75, r * 2, r * 1.5); c.fillStyle = '#e9541f'; c.beginPath(); c.arc(r * 0.6, -r * 0.35, r * 0.24, 0, 7); c.fill(); },
		windows: function (c, r) { c.fillStyle = '#000'; c.fillRect(-r - 1, -r * 0.75 - 1, r * 2 + 2, r * 1.5 + 2); c.fillStyle = '#c0c0c0'; c.fillRect(-r, -r * 0.75, r * 2, r * 1.5); c.fillStyle = '#000080'; c.fillRect(-r, -r * 0.75, r * 2, r * 0.5); }
	};
	function sign(c, r, text, colour) { c.fillStyle = colour; c.font = '700 ' + Math.round(r * 2.4) + 'px ui-monospace,monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0); }
	/** They fly in from all over the screen and settle on the edge of the part, which comes out of the depth there. */
	var burst = null;
	function gather(box, many) {
		if (burst) { burst.remove(); }
		var cv = burst = make('canvas', 'avtp-burst'), c = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight;
		var draw1 = SHAPES[html.dataset.look] || SHAPES.space, t0 = 0, LONG = 1150;
		cv.setAttribute('aria-hidden', 'true');
		var x = Math.max(12, box.left), y = Math.max(12, box.top), w = Math.min(W - 12, box.right) - x, h = Math.min(H - 12, box.bottom) - y, round = 2 * (w + h);
		if (w < 20 || h < 20) { return; }
		var bits = Array.from({ length: many }, function (_, i) {
			var at = (i + Math.random() * 0.7) / many * round, a = Math.random() * 6.283, far = Math.max(W, H) * (0.45 + Math.random() * 0.35);
			var to = at < w ? [x + at, y] : at < w + h ? [x + w, y + at - w] : at < 2 * w + h ? [x + w - (at - w - h), y + h] : [x, y + h - (at - 2 * w - h)];
			return { to: to, a: a, far: far, r: 5 + Math.random() * 7, spin: (Math.random() - 0.5) * 7, wait: Math.random() * 0.22 };
		});
		document.body.append(cv);
		requestAnimationFrame(function step(now) {
			if (!cv.isConnected) { return; }
			t0 = t0 || now;
			var t = (now - t0) / LONG;
			if (t >= 1) { cv.remove(); return; }
			c.clearRect(0, 0, W, H);
			bits.forEach(function (b) {
				var k = Math.max(0, Math.min(1, (t - b.wait) / 0.5)), e = 1 - Math.pow(1 - k, 3), left = (1 - e) * b.far, a = b.a + (1 - e) * 1.5;
				c.globalAlpha = Math.min(1, k * 4) * (t > 0.72 ? (1 - t) / 0.28 : 1);
				c.save();
				c.translate(b.to[0] + Math.cos(a) * left, b.to[1] + Math.sin(a) * left);
				c.rotate(b.a + (1 - e) * b.spin);
				draw1(c, b.r);
				c.restore();
			});
			requestAnimationFrame(step);
		});
	}
	function arrive(g, by) {
		var much = lively();
		if (!much || !html.animate) { return; }
		var side = by < 0 ? -1 : by > 0 ? 1 : 0, n = 0;
		if (much > 1) {
			var a = g[0].getBoundingClientRect(), z = g[g.length - 1].getBoundingClientRect();
			gather({ left: Math.min(a.left, z.left), right: Math.max(a.right, z.right), top: a.top, bottom: z.bottom }, much > 2 ? 46 : 16);
		}
		g.forEach(function (el) { el.animate({ opacity: [0, 1] }, { duration: 320, easing: 'ease-out' }); });
		if (much < 2) { return; }
		g.reduce(function (out, el) { return out.concat(pieces(el, 0)); }, []).forEach(function (el) {
			var r = el.getBoundingClientRect();
			if (r.top > innerHeight || r.bottom < 0 || n > 15) { return; }
			el.animate(
				[{ opacity: 0, transform: 'perspective(1000px) translate3d(' + side * 90 + 'px,46px,-460px) rotateY(' + side * -16 + 'deg) rotateX(14deg)' }, { opacity: 1, offset: 0.6 }, {}],
				{ duration: 560, delay: 40 + Math.min(n++, 7) * 38, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }
			);
		});
	}
	/** by: where the next part comes from. now: without the moment in which the old one goes. */
	function show(by, now) {
		clearTimeout(later);
		if (!parts.length) { clear(); html.setAttribute('data-avtp-ready', ''); return; }
		part = Math.max(0, Math.min(parts.length - 1, part));
		var g = parts[part], title = g.map(function (el) { return el.matches('h1,h2,h3') ? el : el.querySelector('h1,h2,h3'); }).filter(Boolean)[0], name = title ? (title.getAttribute('aria-label') || title.innerText || title.textContent).trim().split('\n')[0].replace(/\s+/g, ' ') : '';
		where.replaceChildren(make('b', '', (part + 1) + ' of ' + parts.length), make('span', '', name.length > 34 ? name.slice(0, 32) + '…' : name));
		pill.style.setProperty('--p', (part + 1) / parts.length);
		g.forEach(function (el) { [el].concat(Array.prototype.slice.call(el.querySelectorAll('.reveal'))).forEach(function (r) { if (r.classList.contains('reveal')) { r.classList.add('is-in'); } }); }); // Waiting to be scrolled to.
		if (!now && lively()) { shade([]); }
		later = setTimeout(function () {
			if (!html.hasAttribute('data-avtp-deep')) { return; }
			shade(g);
			var top = g[0].getBoundingClientRect().top, end = g[g.length - 1].getBoundingClientRect().bottom;
			scrollTo({ top: scrollY + top - (end - top > innerHeight * 0.96 ? 0 : Math.max(24, (innerHeight - 64 - (end - top)) / 2)), behavior: 'instant' });
			html.setAttribute('data-avtp-ready', '');
			if (!now) { arrive(g, by); }
		}, !now && lively() && html.hasAttribute('data-avtp-ready') ? 130 : 0);
	}
	function page(on) {
		html.toggleAttribute('data-avtp-deep', on);
		tab.set('avtpDeep', on ? 'page' : '');
		clearTimeout(later);
		if (on) { cut(); part = 0; wake(); show(0); } else { parts = []; clear(); html.removeAttribute('data-avtp-ready'); if (burst) { burst.remove(); } }
	}
	function move(by) {
		var old = parts[part] && parts[part][0];
		cut(); // The page may have grown since.
		var same = parts.findIndex(function (g) { return g.indexOf(old) > -1; });
		var next = Math.max(0, Math.min(parts.length - 1, (same > -1 ? same : part) + by));
		if (next === same) { part = same; return; } // The first or the last one already.
		part = next;
		show(by);
	}
	document.addEventListener('focusin', function (e) { // Tab into a part that is gone: it is lit.
		var i = parts.findIndex(function (g) { return g.some(function (el) { return el.contains(e.target); }); });
		if (i > -1 && i !== part) { part = i; show(0, true); }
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

	/* The wheel and a finger go to the next part too: around the lit one there is nothing to scroll to. */
	var rolled = 0, touch = null;
	function edge(by) {
		var g = parts[part];
		if (!g) { return false; }
		return by > 0 ? g[g.length - 1].getBoundingClientRect().bottom <= innerHeight - 20 : g[0].getBoundingClientRect().top >= 0;
	}
	function inPage(e) { return html.hasAttribute('data-avtp-deep') && parts.length && !(e.target.closest && e.target.closest('dialog,#avs,#avtp-bar,textarea,select')); }
	window.addEventListener('wheel', function (e) {
		if (!inPage(e) || e.ctrlKey || Math.abs(e.deltaY) < 4) { return; }
		var by = e.deltaY > 0 ? 1 : -1;
		if (!edge(by)) { return; }
		e.preventDefault();
		if (Date.now() - rolled < 650) { return; }
		rolled = Date.now();
		move(by);
	}, { passive: false });
	document.addEventListener('touchstart', function (e) { touch = inPage(e) && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, edge(1), edge(-1)] : null; }, { passive: true });
	document.addEventListener('touchmove', function (e) {
		if (!touch || !e.cancelable) { return; }
		var dy = e.touches[0].clientY - touch[1];
		if (dy < 0 ? touch[2] : touch[3]) { e.preventDefault(); }
	}, { passive: false });
	document.addEventListener('touchend', function (e) {
		if (!touch) { return; }
		var t = e.changedTouches[0], dx = t.clientX - touch[0], dy = t.clientY - touch[1], was = touch;
		touch = null;
		if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) { move(dx < 0 ? 1 : -1); } else if (Math.abs(dy) > 50 && (dy < 0 ? was[2] : was[3])) { move(dy < 0 ? 1 : -1); }
	}, { passive: true });

	/* For the search menu: typed and chosen like a place. */
	function commands() {
		var on = html.hasAttribute('data-avtp-focus');
		return [
			{ title: on ? 'Show the menus' : 'Full screen', about: on ? 'Back to the page with its menus' : 'The page without the menus', icon: 'wide', shortcut: 'f', keywords: 'full screen, hide menus, focus, pilnekrāns, paslēpt izvēlni', command: true, run: function () { focus(!on); } },
			{ title: 'Deep thinking', about: 'One thing at a time', icon: 'deep', shortcut: 'd', keywords: 'focus, read, think, dziļā domāšana, lasīt', command: true, run: map }
		];
	}
	commands.from = 'deep'; // The theme may start this script again with a new menu: only the last one counts.
	window.AstraVitaCommands = (window.AstraVitaCommands || []).filter(function (f) { return f.from !== 'deep'; }).concat(commands);

	/* The first visit: a few parts of this page light up one after the other, without the full screen. */
	window.AstraVitaDeep = {
		open: map,
		demo: function (done) {
			if (html.hasAttribute('data-avtp-focus') || !lively()) { done(); return null; }
			var y = scrollY, i = 0, t;
			html.setAttribute('data-avtp-demo', '');
			html.setAttribute('data-avtp-deep', '');
			cut();
			part = 0;
			function end() {
				clearTimeout(t);
				if (!html.hasAttribute('data-avtp-demo')) { return; }
				page(false);
				html.removeAttribute('data-avtp-demo');
				scrollTo({ top: y, behavior: 'instant' });
				done();
			}
			var many = Math.min(3, parts.length);
			if (!many) { end(); return null; }
			show(0);
			t = setTimeout(function next() { i++; if (i >= many) { end(); return; } part = i; show(1); t = setTimeout(next, 1700); }, 1700);
			return end;
		}
	};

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

	/* Typing anywhere can be switched off: some people steer the browser with single letters or with their voice. */
	bar.querySelectorAll('[data-avtp-keys]').forEach(function (box) {
		box.checked = oneKey();
		box.addEventListener('change', function () { try { localStorage.avtpKeys = box.checked ? 'on' : 'off'; } catch (e) { /* this page only */ } });
	});

	bar.querySelectorAll('[data-avtp-focus]').forEach(function (b) { b.addEventListener('click', function () { focus(true); }); });
	bar.querySelectorAll('[data-avtp-deep]').forEach(function (b) { b.addEventListener('click', map); });
	if (html.hasAttribute('data-avtp-focus')) { wake(); }
	window.addEventListener('pageshow', function (e) { if (e.persisted && dialog) { dialog.classList.remove('is-going'); } });
	/* The theme opened another page without a reload: go on there. */
	window.addEventListener('astravita:page', function () {
		html.removeAttribute('data-avtp-ready');
		clearTimeout(later);
		parts = [];
		if (html.hasAttribute('data-avtp-focus')) { wake(); }
		if (tab.get('avtpDeep') === 'page') { setTimeout(function () { page(true); }, 250); }
	});
	if (html.hasAttribute('data-avtp-deep') || (html.hasAttribute('data-avtp-focus') && tab.get('avtpDeep') === 'page')) {
		var begin = function () { setTimeout(function () { page(true); }, 250); };
		if (document.readyState === 'complete') { begin(); } else { window.addEventListener('load', begin, { once: true }); }
	}
})();
