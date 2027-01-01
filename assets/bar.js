/* AstraVita bar: open and close the menus. */
(function () {
	'use strict';
	var bar = document.getElementById('avtp-bar');
	if (!bar) {
		return;
	}
	var live = bar.querySelectorAll('.avtp-live');

	function button(drop) {
		return drop.querySelector('.avtp-round, summary');
	}
	function setLive(drop, open) {
		drop.classList.toggle('is-open', open);
		drop.querySelector('.avtp-menu').hidden = !open;
		button(drop).setAttribute('aria-expanded', String(open));
	}
	/** Close every menu except one; returns the button of a menu that was open. */
	function closeAll(except) {
		var was = null;
		bar.querySelectorAll('details[open]').forEach(function (el) {
			if (el !== except) {
				el.open = false;
				was = button(el);
			}
		});
		live.forEach(function (el) {
			if (el !== except && el.classList.contains('is-open')) {
				setLive(el, false);
				was = button(el);
			}
		});
		return was;
	}

	bar.querySelectorAll('details').forEach(function (el) {
		el.addEventListener('toggle', function () {
			if (el.open) {
				closeAll(el);
			}
		});
	});
	document.addEventListener('click', function (e) {
		var drop = e.target.closest ? e.target.closest('#avtp-bar .avtp-drop') : null;
		closeAll(drop);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') {
			var was = closeAll(null);
			if (was) {
				was.focus();
			}
		}
	});

	/* Messages and notifications: the link opens a panel. Ctrl-click still opens the page. */
	if (!window.AVTP || !window.AVTP.panel || !window.fetch) {
		return;
	}
	function make(tag, name, text) {
		var el = document.createElement(tag);
		if (name) {
			el.className = name;
		}
		if (text) {
			el.textContent = text;
		}
		return el;
	}
	function row(item, drop) {
		var a = make('a', 'avtp-item' + (item.unread ? ' is-unread' : ''));
		a.href = /^https?:\/\//.test(item.url) ? item.url : button(drop).href;
		if (item.image) {
			var img = make('img');
			img.src = item.image;
			img.alt = '';
			a.appendChild(img);
		} else {
			var ico = make('span', 'avtp-ico');
			ico.appendChild(button(drop).querySelector('svg').cloneNode(true));
			a.appendChild(ico);
		}
		var txt = make('span', 'avtp-txt');
		if (item.title) {
			txt.appendChild(make('b', '', item.title));
		}
		txt.appendChild(make('p', '', item.text));
		if (item.time) {
			txt.appendChild(make('time', '', item.time));
		}
		a.appendChild(txt);
		return a;
	}
	function load(drop) {
		var list = drop.querySelector('.avtp-list');
		if (!list.children.length || list.querySelector('.avtp-note')) {
			list.replaceChildren(make('div', 'avtp-wait'), make('div', 'avtp-wait'), make('div', 'avtp-wait'));
		}
		fetch(window.AVTP.panel + drop.getAttribute('data-avtp-panel'), { credentials: 'same-origin', headers: { 'X-WP-Nonce': window.AVTP.nonce } })
			.then(function (r) {
				if (!r.ok) {
					throw new Error(String(r.status));
				}
				return r.json();
			})
			.then(function (items) {
				if (drop.getAttribute('data-avtp-panel') === 'notifications' && window.AVTPNews) {
					window.AVTPNews.show(drop, items);
					return;
				}
				list.replaceChildren.apply(list, items.length
					? items.map(function (item) { return row(item, drop); })
					: [make('p', 'avtp-note', drop.getAttribute('data-empty'))]);
			})
			.catch(function () {
				list.replaceChildren(make('p', 'avtp-note', 'This list did not load. Use the button below to open the full page.'));
			});
	}
	live.forEach(function (drop) {
		var link = button(drop);
		link.setAttribute('role', 'button');
		link.setAttribute('aria-expanded', 'false');
		link.addEventListener('click', function (e) {
			if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
				return;
			}
			e.preventDefault();
			var open = !drop.classList.contains('is-open');
			setLive(drop, open);
			if (open) {
				load(drop);
			}
		});
		link.addEventListener('keydown', function (e) {
			if (e.key === ' ') {
				e.preventDefault();
				link.click();
			}
		});
	});
})();

/* AstraVita bar: refresh unread messages and notifications without reloading the page. */
(function () {
	'use strict';
	if (!window.AVTP || !document.getElementById('avtp-bar')) {
		return;
	}
	var badges = document.querySelectorAll('#avtp-bar [data-avtp-count]');
	if (!badges.length) {
		return;
	}
	var timer = null;

	function show(kind, count) {
		badges.forEach(function (el) {
			if (el.getAttribute('data-avtp-count') !== kind || count < 0) {
				return;
			}
			var text = count > 99 ? '99+' : String(count);
			var grew = count > (parseInt(el.getAttribute('data-value') || el.textContent, 10) || 0);
			el.textContent = text;
			el.setAttribute('data-value', String(count));
			el.hidden = count === 0;
			if (grew) {
				document.dispatchEvent(new CustomEvent('avtp:new', { detail: { kind: kind } }));
				el.classList.remove('is-new');
				void el.offsetWidth; // restart the animation
				el.classList.add('is-new');
			}
		});
	}

	function refresh() {
		if (document.hidden) {
			return;
		}
		fetch(window.AVTP.counts, { credentials: 'same-origin', headers: { 'X-WP-Nonce': window.AVTP.nonce } })
			.then(function (r) { return r.ok ? r.json() : null; })
			.then(function (data) {
				if (data) {
					show('messages', data.messages);
					show('notifications', data.notifications);
				}
			})
			.catch(function () {});
	}

	function start() {
		stop();
		timer = setInterval(refresh, window.AVTP.interval || 30000);
	}
	function stop() {
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
	}

	// Pause while the tab is hidden; refresh right away when it comes back.
	document.addEventListener('visibilitychange', function () {
		if (document.hidden) {
			stop();
		} else {
			refresh();
			start();
		}
	});
	start();
})();

/* Side menus, Today, the star, and finding a link in the menu. */
(function () {
	'use strict';
	var bar = document.getElementById('avtp-bar');
	if (!bar) {
		return;
	}
	var html = document.documentElement;
	var all = function (q, root) { return Array.prototype.slice.call((root || bar).querySelectorAll(q)); };
	/** Remembered by the browser, never by the site. */
	function keep(key, value) {
		try {
			if (value === undefined) {
				return localStorage.getItem(key);
			}
			localStorage.setItem(key, value);
		} catch (e) {}
		return null;
	}
	function make(tag, name, text) {
		var el = document.createElement(tag);
		if (name) { el.className = name; }
		if (text) { el.textContent = text; }
		return el;
	}

	/* ---- pin, hide ---- */
	var attr = { avtpPin: 'data-avtp-left', avtpRight: 'data-avtp-right' };
	all('[data-avtp-pin]').forEach(function (b) {
		var key = b.getAttribute('data-avtp-pin');
		b.setAttribute('aria-pressed', String(html.hasAttribute(attr[key])));
		b.addEventListener('click', function () {
			var on = !html.hasAttribute(attr[key]);
			html.toggleAttribute(attr[key], on);
			b.setAttribute('aria-pressed', String(on));
			keep(key, on ? '1' : '0');
			if (!on) { b.blur(); }
		});
	});
	/* ---- the left side stands open at the first page of a visit, then slides in ---- */
	if (html.hasAttribute('data-avtp-hello')) {
		try { sessionStorage.setItem('avtpHello', '1'); } catch (e) {}
		// The page itself does not move, so nobody clicks beside a button. The mouse on the side keeps it open, see bar.css.
		var bye = function () { html.removeAttribute('data-avtp-hello'); document.removeEventListener('pointerdown', bye, true); document.removeEventListener('keydown', bye, true); };
		setTimeout(bye, 2400);
		document.addEventListener('pointerdown', bye, true);
		document.addEventListener('keydown', bye, true);
	}
	/* ---- more places than fit: the list follows the mouse, its end is where the end of the side is ---- */
	var rail = bar.querySelector('.avtp-rail--left .avtp-scroll');
	if (rail && matchMedia('(hover:hover)').matches) {
		var goal = null, free = 0, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
		var slide = function () {
			if (goal === null) { return; }
			var d = goal - rail.scrollTop;
			if (Math.abs(d) < 1) { rail.scrollTop = goal; goal = null; return; }
			rail.scrollTop += d * 0.16 + (d > 0 ? 0.5 : -0.5); // Whole pixels only: never stop short.
			requestAnimationFrame(slide);
		};
		rail.parentNode.addEventListener('pointermove', function (e) {
			var more = rail.scrollHeight - rail.clientHeight;
			if (more < 2 || e.pointerType !== 'mouse' || Date.now() < free) { return; }
			var box = rail.getBoundingClientRect(), edge = Math.min(70, box.height / 5); // At both ends a part where the list already stands at its end.
			var was = goal;
			goal = Math.round(more * Math.max(0, Math.min(1, (e.clientY - box.top - edge) / (box.height - 2 * edge))));
			if (still) { rail.scrollTop = goal; goal = null; } else if (was === null) { requestAnimationFrame(slide); }
		});
		rail.addEventListener('wheel', function () { goal = null; free = Date.now() + 900; }, { passive: true }); // The wheel is stronger.
		var at = rail.querySelector('[aria-current]');
		if (at && at.offsetTop + at.offsetHeight > rail.clientHeight) { rail.scrollTop = at.offsetTop - rail.clientHeight / 2; }
	}
	all('[data-avtp-sides]').forEach(function (box) {
		box.checked = html.hasAttribute('data-avtp-sides');
		box.addEventListener('change', function () {
			html.toggleAttribute('data-avtp-sides', box.checked);
			keep('avtpSides', box.checked ? 'on' : 'off');
			if (!box.checked) { openToday(false); }
		});
	});

	/* ---- the menu grid: open from the bottom bar, find, last opened ---- */
	var apps = bar.querySelector('.avtp-apps');
	var links = apps ? all('.avtp-links .avtp-row', apps) : [];
	all('[data-avtp-grid]').forEach(function (b) {
		b.addEventListener('click', function (e) {
			e.stopPropagation(); // A click outside closes the menu.
			openToday(false);
			apps.open = !apps.open;
		});
	});
	var find = apps && apps.querySelector('.avtp-find');
	if (find) {
		var input = find.querySelector('input');
		var none = apps.querySelector('.avtp-menu>.avtp-note');
		var plain = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
		var filter = function () {
			var q = plain(input.value.trim());
			var hits = 0;
			links.forEach(function (a) {
				var hit = plain(a.textContent).indexOf(q) >= 0;
				a.hidden = !hit;
				hits += hit ? 1 : 0;
			});
			all('.avtp-sec', apps).forEach(function (s) { s.hidden = !s.querySelector('.avtp-row:not([hidden])'); });
			all('.avtp-create', apps).forEach(function (c) { c.hidden = !!q; });
			none.hidden = hits > 0;
		};
		find.hidden = false;
		input.addEventListener('input', filter);
		input.addEventListener('keydown', function (e) {
			if (e.key !== 'Enter' || !input.value.trim()) { return; }
			var first = links.filter(function (a) { return !a.hidden; })[0];
			if (first) {
				first.click();
			} else {
				var form = apps.querySelector('form.avtp-search');
				form.elements.s.value = input.value;
				form.submit();
			}
		});
		apps.addEventListener('toggle', function () {
			if (apps.open && matchMedia('(min-width:861px)').matches) { input.focus(); }
			if (!apps.open && input.value) { input.value = ''; filter(); }
		});
	}

	/* ---- today ---- */
	var today = document.getElementById('avtp-today');
	var callers = all('[data-avtp-today]');
	var from = null;
	function openToday(open, by) {
		if (!today) { return; }
		today.hidden = !open;
		callers.forEach(function (b) { b.setAttribute('aria-expanded', String(open)); });
		if (open) {
			load();
			if (by) { from = by; today.querySelector('h2').tabIndex = -1; today.querySelector('h2').focus(); }
		} else if (from) {
			if (today.contains(document.activeElement) || document.activeElement === document.body) { from.focus(); }
			from = null;
		}
	}
	function call(url, body) {
		return fetch(url, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'X-WP-Nonce': window.AVTP.nonce, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
			.then(function (r) { if (!r.ok) { throw new Error(String(r.status)); } return r.json(); });
	}
	function safe(url) { return /^https?:\/\//.test(url || '') ? url : '#'; }
	function count(n) {
		all('[data-avtp-open]').forEach(function (b) {
			b.textContent = n > 99 ? '99+' : String(n);
			b.hidden = !n;
		});
	}
	function rowOf(r) {
		var li = make('div', 'avtp-do');
		if (r.check) {
			var b = make('button', 'avtp-tick');
			b.type = 'button';
			b.setAttribute('role', 'checkbox');
			b.setAttribute('aria-checked', String(!!r.check.on));
			b.setAttribute('aria-label', r.title);
			b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l5 5L19 7"/></svg>';
			b.addEventListener('click', function () {
				var on = b.getAttribute('aria-checked') !== 'true';
				var body = {};
				body[r.check.key] = on;
				b.setAttribute('aria-checked', String(on));
				b.disabled = true;
				call(r.check.url, body).then(function () { return load(true); }).catch(function () {
					b.setAttribute('aria-checked', String(!on));
					b.disabled = false;
				});
			});
			li.appendChild(b);
		}
		var a = make('a');
		a.href = safe(r.url);
		if (r.image) {
			var img = make('img');
			img.src = r.image;
			img.alt = '';
			a.appendChild(img);
		}
		var txt = make('span', 'avtp-txt');
		txt.appendChild(make('b', '', r.title));
		if (r.text) { txt.appendChild(make('small', '', r.text)); }
		a.appendChild(txt);
		li.appendChild(a);
		return li;
	}
	function load(ticked) {
		if (!today || !window.AVTP || !window.AVTP.today) { return Promise.resolve(); }
		var list = today.querySelector('.avtp-list');
		if (!list.children.length) { list.append(make('div', 'avtp-wait'), make('div', 'avtp-wait')); }
		return call(window.AVTP.today).then(function (d) {
			var spot = ticked && document.activeElement && list.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
			count(d.count);
			list.replaceChildren();
			d.sections.forEach(function (s) {
				var h = make('h3', '', s.title);
				if (s.count) { h.appendChild(make('span', '', String(s.count))); }
				list.appendChild(h);
				s.rows.forEach(function (r) { list.appendChild(rowOf(r)); });
				if (!s.rows.length && s.empty) { list.appendChild(make('p', 'avtp-note', s.empty)); }
				if (s.more) {
					var m = make('a', 'avtp-all', s.more.label);
					m.href = safe(s.more.url);
					list.appendChild(m);
				}
				if (s.id === 'friends') { online(s.rows); }
			});
			if (spot !== null) { all('.avtp-tick', list).forEach(function (b) { if (b.getAttribute('aria-label') === spot) { b.focus(); } }); }
			if (ticked) { document.dispatchEvent(new CustomEvent('astravita:today')); }
		}).catch(function () {
			list.replaceChildren(make('p', 'avtp-note', 'This list did not load. Close it and open it again.'));
		});
	}
	function online(rows) {
		var box = bar.querySelector('[data-avtp-online]');
		box.replaceChildren.apply(box, rows.slice(0, 6).map(function (r) {
			var a = make('a');
			a.href = safe(r.url);
			a.title = r.title + ' is online';
			var img = make('img');
			img.src = r.image;
			img.alt = r.title + ' is online';
			a.appendChild(img);
			return a;
		}));
	}
	if (today) {
		callers.forEach(function (b) { b.addEventListener('click', function () { openToday(today.hidden, b); }); });
		today.querySelector('[data-avtp-close]').addEventListener('click', function () {
			if (html.hasAttribute('data-avtp-right')) { today.querySelector('[data-avtp-pin]').click(); }
			openToday(false);
		});
		var pinned = function () { return html.hasAttribute('data-avtp-right') && html.hasAttribute('data-avtp-sides') && matchMedia('(min-width:1400px)').matches; };
		document.addEventListener('click', function (e) {
			if (!today.hidden && !pinned() && e.target.isConnected && !e.target.closest('#avtp-today,[data-avtp-today],[data-avtp-grid]')) { openToday(false); }
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && !today.hidden && !pinned()) { openToday(false); }
		});
		if (pinned()) {
			openToday(true);
		} else {
			(window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(function () { load(); });
		}
	}

	/* ---- the star: click, or press, slide to a ray and let go ---- */
	var wheel = document.getElementById('avtp-wheel');
	if (!wheel || !wheel.showModal) {
		all('[data-avtp-star]').forEach(function (b) { b.hidden = true; });
		return;
	}
	var rays = all('.avtp-rays>a', wheel);
	wheel.addEventListener('click', function (e) {
		if (e.target === wheel || e.target.closest('[data-avtp-close]')) { wheel.close(); }
	});
	wheel.addEventListener('keydown', function (e) {
		var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
		if (step) {
			e.preventDefault();
			rays[(rays.indexOf(document.activeElement) + step + rays.length) % rays.length].focus();
		}
	});
	all('[data-avtp-star]').forEach(function (b) {
		var hold = null;
		var slid = false;
		var under = function (e) {
			var el = document.elementFromPoint(e.clientX, e.clientY);
			var a = el && el.closest('.avtp-rays>a');
			rays.forEach(function (r) { r.classList.toggle('is-on', r === a); });
			return a;
		};
		var move = function (e) { if (wheel.open) { under(e); } };
		var up = function (e) {
			clearTimeout(hold);
			document.removeEventListener('pointermove', move);
			document.removeEventListener('pointerup', up);
			document.removeEventListener('pointercancel', up);
			if (slid) {
				var a = e.type === 'pointerup' ? under(e) : null;
				rays.forEach(function (r) { r.classList.remove('is-on'); });
				if (a) { a.click(); }
				setTimeout(function () { slid = false; }, 50); // The click that follows belongs to this press.
			}
		};
		b.addEventListener('pointerdown', function (e) {
			if (e.button) { return; }
			if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) { b.releasePointerCapture(e.pointerId); }
			hold = setTimeout(function () { slid = true; openToday(false); wheel.showModal(); }, 280);
			document.addEventListener('pointermove', move);
			document.addEventListener('pointerup', up);
			document.addEventListener('pointercancel', up);
		});
		b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
		b.addEventListener('click', function () {
			if (!slid && !wheel.open) { openToday(false); wheel.showModal(); }
		});
	});
})();

/* A member who gets the page of a visitor, for example from a cache: ask the server once, and load the right one. Only in a browser where somebody was logged in, so visitors cost nothing. */
(function () {
	'use strict';
	var L = 'avtpMember', T = 'avtp_fresh';
	try {
		var u = new URL(location.href), again = u.searchParams.has(T);
		if (again) { u.searchParams.delete(T); history.replaceState(history.state, '', u); }
		if (window.AVTP) { localStorage[L] = '1'; return; }
		if (!window.AVTPWHO || localStorage[L] !== '1' || again) { return; }
		fetch(AVTPWHO.url, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
			if (d.in) { u.searchParams.set(T, Date.now().toString(36)); location.replace(u); } else if (d.in === false) { localStorage.removeItem(L); }
		}).catch(function () { /* the page stays as it is */ });
	} catch (e) { /* no storage */ }
})();

