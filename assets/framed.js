/* AstraVita page inside the panel of a page outside WordPress (see class-embed.php). */
(function () {
	'use strict';
	if (window.top === window) { // Opened on its own: show the normal page.
		var own = new URL(location.href);
		own.searchParams.delete('avtp_framed');
		location.replace(own.href);
		return;
	}
	function plain(url) {
		return url.origin === location.origin && !/\/(wp-login\.php|wp-signup\.php|wp-activate\.php|wp-admin)(\/|$)/.test(url.pathname) && !/\.(?!html?$|php$)[a-z0-9]{2,5}$/i.test(url.pathname);
	}
	// Links to normal pages stay in the panel; login, downloads and other sites take the whole window.
	document.addEventListener('click', function (event) {
		var link = event.target.closest && event.target.closest('a[href]');
		if (!link || event.defaultPrevented || link.target === '_blank') {
			return;
		}
		var url = new URL(link.href, location.href);
		if (!/^https?:$/.test(url.protocol)) {
			return;
		}
		if (url.origin === location.origin && url.pathname === location.pathname && url.hash) {
			return;
		}
		if (plain(url)) {
			url.searchParams.set('avtp_framed', '1');
			link.href = url.href;
			link.target = '_self';
		} else {
			link.target = '_top';
		}
	});
	document.addEventListener('submit', function (event) {
		var form = event.target;
		if (event.defaultPrevented) {
			return;
		}
		if ((form.getAttribute('method') || 'get').toLowerCase() === 'get' && plain(new URL(form.action, location.href))) {
			if (!form.querySelector('[name=avtp_framed]')) {
				var field = document.createElement('input');
				field.type = 'hidden';
				field.name = 'avtp_framed';
				field.value = '1';
				form.appendChild(field);
			}
		} else {
			form.target = '_top';
		}
	});
	// Ctrl+K: the menu belongs to the bar above this page.
	document.addEventListener('keydown', function (event) {
		var key = /^[a-z0-9]$/i.test(event.key) ? event.key.toLowerCase() : event.code.replace(/^(Key|Digit)/, '').toLowerCase();
		var pressed = (event.ctrlKey || event.metaKey ? 'ctrl+' : '') + (event.altKey ? 'alt+' : '') + (event.shiftKey ? 'shift+' : '') + key;
		if (pressed === window.AVTP_OPEN && !event.defaultPrevented && !(document.activeElement && document.activeElement.isContentEditable)) {
			event.preventDefault();
			window.parent.postMessage({ astravita: 'search' }, '*');
		}
	});
	function ready() {
		window.parent.postMessage({ astravita: 'ready', url: location.href, title: document.title }, '*'); // Public page, public address.
	}
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', ready);
	} else {
		ready();
	}
	window.addEventListener('pageshow', function (event) {
		if (event.persisted) {
			ready();
		}
	});
})();
