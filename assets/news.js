/* AstraVita bar: the bell as people know it, a small card when something new comes, and how many new things a place has. */
(function () {
	'use strict';
	var bar = document.getElementById('avtp-bar');
	var A = window.AVTP;
	if (!bar || !A || !A.api) {
		return;
	}
	function make(tag, name, text) {
		var el = document.createElement(tag);
		if (name) { el.className = name; }
		if (text) { el.textContent = text; }
		return el;
	}
	function call(path, body) {
		return fetch(A.api + path, { method: body ? 'POST' : 'GET', keepalive: !!body, credentials: 'same-origin', headers: { 'X-WP-Nonce': A.nonce, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
			.then(function (r) { return r.json().then(function (d) { if (!r.ok) { throw new Error(d && d.message || ''); } return d; }); });
	}
	/** The icons are our own fixed SVG; every word from the server is put in as text. */
	function icon(name, cls) {
		var s = make('span', cls);
		s.innerHTML = A.icons[name] || A.icons.bell;
		return s;
	}
	function count(d) {
		bar.querySelectorAll('[data-avtp-count]').forEach(function (b) {
			var n = d[b.getAttribute('data-avtp-count')];
			if (n >= 0) { b.textContent = n > 99 ? '99+' : String(n); b.setAttribute('data-value', String(n)); b.hidden = !n; }
		});
	}

	/* ---- the bell ---- */
	function item(n) {
		var a = make('a', 'avtp-item' + (n.unread ? ' is-unread' : ''));
		a.href = /^https?:\/\//.test(n.url) ? n.url : '#';
		var face = make('span', 'avtp-face');
		if (n.image) {
			var img = make('img');
			img.src = n.image;
			img.alt = '';
			face.append(img, icon(n.icon, 'avtp-kind'));
		} else {
			face.append(icon(n.icon, 'avtp-ico'));
		}
		var txt = make('span', 'avtp-txt'), p = make('p');
		if (n.title) { p.append(make('b', '', n.title), ' '); }
		p.append(n.text);
		txt.append(p);
		if (n.time) { txt.append(make('time', '', n.time)); }
		a.append(face, txt);
		if (n.unread && n.id && !n.friend) {
			a.addEventListener('click', function () { call('seen', { id: n.id }).catch(function () {}); });
		}
		return a;
	}
	function ask(n, drop) {
		var box = make('div', 'avtp-ask');
		[['Confirm', true], ['Delete', false]].forEach(function (w) {
			var b = make('button', '', w[0]);
			b.type = 'button';
			b.setAttribute('aria-label', w[0] + ': ' + (n.title + ' ' + n.text).trim());
			b.addEventListener('click', function () {
				box.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
				call('friend', { id: n.friend, yes: w[1] }).then(function (d) {
					count(d);
					box.replaceWith(make('p', 'avtp-note', w[1] ? 'You are friends now.' : 'Deleted.'));
				}).catch(function (e) { box.replaceWith(make('p', 'avtp-note', e.message || 'That did not work. Try again.')); });
			});
			box.append(b);
		});
		return box;
	}
	function show(drop, list, only) {
		var box = drop.querySelector('.avtp-list'), fresh = list.filter(function (n) { return n.unread; }), old = list.filter(function (n) { return !n.unread; });
		box.replaceChildren();
		drop.querySelector('[data-avtp-read]').hidden = !fresh.some(function (n) { return !n.friend; });
		[[fresh, 'New'], [only ? [] : old, 'Earlier']].forEach(function (part) {
			if (!part[0].length) { return; }
			if (!only) { box.append(make('h3', '', part[1])); }
			part[0].forEach(function (n) {
				box.append(item(n));
				if (n.friend) { box.append(ask(n, drop)); }
			});
		});
		if (!box.children.length) { box.append(make('p', 'avtp-note', drop.getAttribute('data-empty'))); }
	}
	var last = [];
	window.AVTPNews = {
		show: function (drop, list) {
			last = list;
			show(drop, list, !!drop.querySelector('[data-avtp-only="1"][aria-pressed=true]'));
		}
	};
	var bell = bar.querySelector('[data-avtp-panel=notifications]');
	if (bell) {
		bell.querySelectorAll('[data-avtp-only]').forEach(function (b) {
			b.addEventListener('click', function () {
				bell.querySelectorAll('[data-avtp-only]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
				show(bell, last, !!b.getAttribute('data-avtp-only'));
			});
		});
		bell.querySelector('[data-avtp-read]').addEventListener('click', function () {
			call('seen', { id: 0 }).then(function (d) {
				count(d);
				last.forEach(function (n) { if (!n.friend) { n.unread = false; } });
				window.AVTPNews.show(bell, last);
				bell.querySelector('.avtp-round').focus();
			}).catch(function () {});
		});
	}

	/* ---- something new comes while the page is open: a small card in the corner ---- */
	var pop = null, gone = null;
	function close() { clearTimeout(gone); if (pop) { pop.remove(); pop = null; } }
	function soon() { clearTimeout(gone); gone = setTimeout(close, 8000); }
	document.addEventListener('avtp:new', function (e) {
		var kind = e.detail.kind, drop = bar.querySelector('[data-avtp-panel=' + kind + ']');
		if (!drop || drop.classList.contains('is-open')) { return; }
		call('panel/' + kind).then(function (list) {
			var n = list.filter(function (x) { return x.unread; })[0];
			if (!n) { return; }
			close();
			pop = make('div', 'avtp-pop');
			pop.setAttribute('role', 'status');
			var x = make('button', 'avtp-round');
			x.type = 'button';
			x.setAttribute('aria-label', 'Close');
			x.textContent = '×';
			x.addEventListener('click', close);
			pop.append(item(kind === 'messages' ? { title: n.title, text: n.text, url: n.url, image: n.image, icon: 'chat', time: n.time, unread: true } : n), x);
			pop.addEventListener('pointerenter', function () { clearTimeout(gone); });
			pop.addEventListener('pointerleave', soon);
			pop.addEventListener('focusin', function () { clearTimeout(gone); });
			bar.append(pop);
			soon();
		}).catch(function () {});
	});

	/* ---- the places: how many new things since this browser opened them ---- */
	var places = Array.prototype.slice.call(bar.querySelectorAll('[data-avtp-icon]'));
	if (!places.length || !document.documentElement.hasAttribute('data-avtp-sides') || innerWidth < 1101) {
		return;
	}
	var seen = {}, now = Math.floor(Date.now() / 1000);
	try { seen = JSON.parse(localStorage.getItem('avtpSeen') || '{}') || {}; } catch (e) {}
	if (!seen.from) { seen.from = now - 7 * 86400; } // The first time: what came this week.
	/** The place that is open has been seen. A page that is only made ready in advance has not. */
	function here() {
		places.forEach(function (a) {
			if (!a.hasAttribute('aria-current')) { return; }
			seen[a.getAttribute('data-avtp-icon')] = Math.floor(Date.now() / 1000);
			a.classList.remove('has-new');
			var b = a.querySelector('.avtp-badge');
			if (b) { b.hidden = true; }
		});
		try { localStorage.setItem('avtpSeen', JSON.stringify(seen)); } catch (e) {}
	}
	if (document.prerendering) { document.addEventListener('prerenderingchange', here, { once: true }); } else { here(); }
	window.addEventListener('astravita:page', here);
	(window.requestIdleCallback || function (f) { setTimeout(f, 800); })(function () {
		call('news').then(function (d) {
			places.forEach(function (a) {
				var k = a.getAttribute('data-avtp-icon'), n = (d[k] || []).filter(function (t) { return t > (seen[k] || seen.from); }).length;
				if (!n) { return; }
				var b = a.querySelector('.avtp-badge');
				b.textContent = n > 19 ? '19+' : String(n);
				b.hidden = false;
				a.classList.add('has-new');
				a.querySelector('small').textContent = (n > 19 ? '19+' : n) + ' new';
			});
		}).catch(function () {});
	});
})();
