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
