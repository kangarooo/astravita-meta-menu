/*
 * From one site of the network to another (astravita.pro, name.astravita.pro). A browser always loads a page of another
 * address anew, so it cannot be changed in place as the AstraVita theme does within a site. Instead the page is made ready
 * while the mouse rests on its link, and shows at once (Chrome, Edge; other browsers open it as before).
 * On a site with another theme the links within the site are made ready too.
 */
(function () {
	'use strict';
	var C = window.AVTP_GO, S = window.HTMLScriptElement, net = navigator.connection;
	if (!C || !S.supports || !S.supports('speculationrules') || (net && (net.saveData || /2g/.test(net.effectiveType || '')))) { return; }
	// Never in advance: what logs in or out, pays, changes something, or marks things as read.
	var NEVER = /\/(wp-admin|wp-json|feed|cart|checkout|my-account|logout|go|r|messages|notifications)(\/|$)|\.[a-z0-9]{2,5}$/i;
	var ASKS = /[?&][^=&]*(nonce|action|add-to-cart|token|key|code|download|redirect_to|preview)[^=&]*(=|&|$)/i;
	var done = {}, n = 0, timer = 0;
	function ready(a) {
		var u;
		if (!a || n > 3 || a.hasAttribute('download') || (a.target && a.target !== '_self') || a.closest('#wpadminbar')) { return; }
		try { u = new URL(a.href); } catch (e) { return; }
		if (u.protocol !== location.protocol || (u.hostname !== C.host && u.hostname.slice(-C.host.length - 1) !== '.' + C.host)) { return; }
		if (u.origin === location.origin && (window.astravitaPages || (u.pathname === location.pathname && u.search === location.search))) { return; }
		if (NEVER.test(u.pathname) || ASKS.test(u.search)) { return; }
		u.hash = '';
		if (done[u.href]) { return; }
		done[u.href] = 1;
		n++;
		var s = document.createElement('script');
		s.type = 'speculationrules';
		s.textContent = JSON.stringify({ prerender: [{ urls: [u.href], eagerness: 'immediate' }] });
		document.head.appendChild(s);
	}
	function link(e) { return e.target.closest ? e.target.closest('a[href]') : null; }
	document.addEventListener('pointerover', function (e) {
		clearTimeout(timer);
		var a = link(e);
		if (a && e.pointerType === 'mouse') { timer = setTimeout(ready, 80, a); }
	}, { passive: true });
	document.addEventListener('touchstart', function (e) { ready(link(e)); }, { passive: true });
	document.addEventListener('focusin', function (e) { ready(link(e)); });
	window.addEventListener('astravita:page', function () { n = 0; });
})();
