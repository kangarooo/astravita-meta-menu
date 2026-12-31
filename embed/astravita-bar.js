/* AstraVita bar. Made by the AstraVita menu plugin; do not copy, link to it. */
window.AVSE={"list":"https://astravita.pro/wp-json/avse/v1/keywords?v=1.0.2","rest":"","nonce":"","mine":null,"edit":false,"go":"https://astravita.pro/go/","login":"","lang":"en"};
/* AstraVita Search: turns "!w Rīga" into an address. No page, no network, so it can be tested in Node. */
(function (root) {
	'use strict';
	var KEY = /^[\p{L}\p{N}][\p{L}\p{N}._+-]{0,23}$/u;
	var ADDRESS = /^https?:\/\/[^\s/?#@%{}<>"'\\]+([/?#][^\s<>"\\]*)?$/iu;
	var DDG = 'https://duckduckgo.com/?q=';

	function plain(text) {
		return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
	}
	function keyword(text) {
		var k = String(text || '').trim().replace(/^!+/, '').toLowerCase();
		return KEY.test(k) ? k : '';
	}
	/** Accepts the ways other tools mark the searched words, and gives ours: %s, or {1} {2}. */
	function address(text) {
		var url = String(text || '').trim().replace(/\{\{\{s\}\}\}|\{\{s\}\}|\{(query|searchTerms|s)\}|<query>|%25s/gi, '%s');
		if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) { url = 'https://' + url; }
		return url.length <= 1000 && ADDRESS.test(url) ? url : '';
	}
	/** People paste the page they got after searching for "test". */
	function guess(url) {
		return /%s|\{\d\}/.test(url) ? url : url.replace(/([=/])test(?=$|[&#/?])/i, '$1%s');
	}
	/** An own keyword in the form the built-in list has. */
	function own(row) {
		var u = {}, h = '', many = row.u.match(/\{\d\}/g);
		if (many) {
			u[new Set(many).size] = row.u.replace(/\{(\d)\}/g, '<$1>');
		} else if (row.u.indexOf('%s') > -1) {
			u[1] = row.u.replace(/%s/g, '<words>');
		} else {
			h = row.u;
		}
		return { k: row.k, t: row.t, u: u, h: h || new URL(row.u.replace(/%s|\{\d\}/g, '')).origin + '/', s: row.s, mine: true, link: !!h };
	}

	/* Which keywords help with which topic. The first group is for every topic. */
	var TOPICS = [
		{ name: 'Start here', keys: ['w', 'd', 'wd', 'ppx'] },
		{ name: 'Papers and studies', keys: ['gsch', 'oa', 'ssch', 'core', 'arxiv'] },
		{ name: 'Health', keys: ['pm', 'who', 'mesh'], words: 'health medic diseas illnes drug vaccin virus vitamin diet cancer pain sleep symptom therap vesel slimib zal arst vakcin vitamin diet vez sap mieg simptom terapij' },
		{ name: 'Law', keys: ['lik', 'eurlex'], words: 'law legal regulat rights contract gdpr licen copyright tax likum tiesib ligum nodok regul licenc' },
		{ name: 'Technology', keys: ['gh', 'sof', 'hn', 'wpp', 'crt'], words: 'code program software plugin wordpress linux python javascript php api app server database ai domain security open-source programm lietotn spraudn server datub drosib domen' },
		{ name: 'Companies and money', keys: ['oc', 'hbr', 'eurostat'], words: 'compan business startup market invest econom price salary fund uznem bizn tirg investic ekonom algas finans' },
		{ name: 'Buying', keys: ['sal', 'kur', 'ss', 'r'], words: 'buy cheap best review vs price pirkt letak labak cena atsauksm veikal' },
		{ name: 'History and culture', keys: ['per', 'europeana', 'ia', 'gbooks'], words: 'histor war century ancient museum art tradition culture vestur kars gadsimt senat muzej maksl tradic kultur' },
		{ name: 'Places', keys: ['osm', 'gm', 'wv'], words: 'travel city country map route hotel visit celo pilset valst kart marsrut viesnic' },
		{ name: 'Latvia', keys: ['nenc', 'lsm', 'stat', 'atv', 'reb'], words: 'latvi riga rigas liepaj daugavpil jelgav ventspil valmier jurmal saeim zemessardz' },
		{ name: 'Numbers', keys: ['owid', 'eurostat', 'ds', 'trends'], words: '' },
		{ name: 'News and opinions', keys: ['gns', 'reu', 'r'], words: '' },
		{ name: 'Check if it is true', keys: ['snopes', 'fco', 'reb', 'web'], words: 'fake hoax conspir truth myth scam viltus krapsan patiesib mit sazverest' }
	];
	var ALWAYS = ['Start here', 'Papers and studies', 'Numbers', 'News and opinions', 'Check if it is true'];

	function make(options) {
		var list = options.list || {}, mine = {}, order = [];
		(options.mine || []).forEach(function (row) {
			if (keyword(row.k) && address(row.u)) { mine[row.k] = own(row); order.push(row.k); }
		});
		var lang = /^[a-z]{2}$/.test(options.lang || '') ? options.lang : 'en';

		function builtin(key) {
			return Object.prototype.hasOwnProperty.call(list, key) ? Object.assign({ k: key }, list[key]) : null;
		}
		function find(key) {
			key = String(key).toLowerCase();
			return Object.prototype.hasOwnProperty.call(mine, key) ? mine[key] : builtin(key);
		}
		function fill(url, args) {
			var seen = [];
			return url.replace(/<\$language>/g, lang).replace(/<\$country>/g, options.country || 'lv').replace(/<([^<>]+)>/g, function (_, name) {
				var n = seen.indexOf(name);
				if (n < 0) { n = seen.push(name) - 1; }
				// "{2}" may come before "{1}" in an own address.
				if (/^\d$/.test(name)) { n = Number(name) - 1; }
				return encodeURIComponent(args[n] || '');
			});
		}
		function wants(url) {
			var out = [];
			(url.match(/<[^$<>][^<>]*>/g) || []).forEach(function (m) { m = m.slice(1, -1); if (out.indexOf(m) < 0) { out.push(m); } });
			return out;
		}
		/** @return {url} or {need: [names]} */
		function go(item, rest) {
			rest = String(rest || '').trim();
			if (!rest) {
				if (item.h) { return { url: fill(item.h, []) }; }
				var any = Object.keys(item.u)[0];
				return { need: wants(item.u[any]) };
			}
			var parts = rest.split(',').map(function (p) { return p.trim(); }).filter(Boolean);
			if (item.u[parts.length]) { return { url: fill(item.u[parts.length], parts) }; }
			if (item.u[1]) { return { url: fill(item.u[1], [rest]) }; }
			var counts = Object.keys(item.u);
			return counts.length ? { need: wants(item.u[counts[0]]) } : { url: fill(item.h, []) };
		}
		/** What was typed: {mode: 'research'|'bang'|'word'|'', key, rest, item} */
		function read(q) {
			q = String(q || '').trim();
			if (q[0] === '?') { return { mode: 'research', rest: q.slice(1).trim() }; }
			var m = /^!(\S*)\s*([\s\S]*)$/.exec(q);
			if (m) { return { mode: 'bang', key: m[1].toLowerCase(), rest: m[2], item: find(m[1]), open: !/\s/.test(q) }; }
			m = /^([\s\S]+?)\s+!(\S+)$/.exec(q); // "Rīga !w" works in DuckDuckGo too.
			if (m && find(m[2])) { return { mode: 'bang', key: m[2].toLowerCase(), rest: m[1], item: find(m[2]) }; }
			m = /^(\S+)\s+([\s\S]+)$/.exec(q);
			if (m && find(m[1])) { return { mode: 'word', key: m[1].toLowerCase(), rest: m[2], item: find(m[1]) }; }
			return { mode: '', rest: q };
		}
		function engine() {
			var e = options.engine && find(options.engine);
			return e && e.u[1] ? e : builtin('d') || { k: 'd', t: 'DuckDuckGo', u: { 1: DDG + '<query>' }, h: 'https://duckduckgo.com/' };
		}
		/** For /go/: always an address. A plain word is a keyword there only when it is the person's own. */
		function target(q) {
			var r = read(q), res;
			if (r.mode === 'bang' && !r.item) { return DDG + encodeURIComponent(q.trim()); }
			if (r.mode === 'bang' || r.mode === 'word' && r.item.mine) {
				res = go(r.item, r.rest);
				return res.url || '';
			}
			var single = keyword(q) && Object.prototype.hasOwnProperty.call(mine, keyword(q)) && q.trim()[0] !== '?' ? mine[keyword(q)] : null;
			if (single && single.link) { return go(single, '').url; }
			return r.mode === 'research' ? '' : go(engine(), q).url || '';
		}
		/** Keywords that start with, or whose name contains, the text. */
		function search(text, limit) {
			var t = plain(text), hits = [];
			order.concat(Object.keys(list)).forEach(function (key, n) {
				if (n >= order.length && mine[key]) { return; }
				var item = find(key), name = plain(item.t), s = 0;
				if (key === t) { s = 6; } else if (plain(key).indexOf(t) === 0) { s = 3; } else if (name.indexOf(t) === 0) { s = 4; } else if (name.indexOf(' ' + t) > -1) { s = 2; } else if (t.length > 2 && name.indexOf(t) > -1) { s = 1; }
				if (s) { hits.push({ item: item, s: s + (item.mine ? 3 : 0) - (item.f ? 1 : 0), n: n }); }
			});
			return hits.sort(function (a, b) { return b.s - a.s || a.item.k.length - b.item.k.length || a.n - b.n; }).slice(0, limit).map(function (h) { return h.item; });
		}
		function research(topic) {
			var words = plain(topic).split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
			var fits = TOPICS.filter(function (g) {
				return g.words && g.words.split(' ').some(function (stem) {
					return words.some(function (w) { return stem.length > 3 ? w.indexOf(stem) === 0 : w === stem; });
				});
			});
			var first = TOPICS[0], used = {};
			var rest = TOPICS.filter(function (g) { return ALWAYS.indexOf(g.name) > 0 && fits.indexOf(g) < 0; });
			return [first].concat(fits, rest).map(function (g) {
				return { name: g.name, items: g.keys.filter(function (k) { return !used[k] && (used[k] = 1); }).map(find).filter(function (i) { return i && (i.u[1] || i.h); }).slice(0, 4) };
			}).filter(function (g) { return g.items.length; });
		}
		function phrases(topic) {
			var year = options.year || new Date().getFullYear(), many = /\s/.test(topic);
			return [
				many ? { q: '"' + topic + '"', why: 'Exactly these words together' } : null,
				{ q: topic + ' overview OR guide', why: 'Learn the basics first' },
				{ q: topic + ' statistics ' + year, why: 'Fresh numbers' },
				{ q: topic + ' filetype:pdf', why: 'Reports and studies' },
				{ q: topic + ' criticism OR problems', why: 'The other side' },
				{ q: topic + ' vs', why: 'What people compare it with' },
				{ q: topic + ' site:lv', why: 'Only Latvian websites' }
			].filter(Boolean);
		}
		/** One keyword the person doesn't have and hasn't been shown. */
		function random(seen, dice) {
			var pool = Object.keys(list).filter(function (k) { return !mine[k] && list[k].g && !list[k].f && list[k].u[1] && list[k].e; });
			var fresh = pool.filter(function (k) { return seen.indexOf(k) < 0; });
			pool = fresh.length ? fresh : pool;
			return pool.length ? find(pool[Math.floor((dice || Math.random)() * pool.length)]) : null;
		}
		return { find: find, builtin: builtin, go: go, read: read, target: target, search: search, research: research, phrases: phrases, random: random, engine: engine, lang: lang, all: function () { return Object.keys(list).filter(function (k) { return !mine[k]; }).map(find); }, mine: function () { return order.map(find); } };
	}

	/* ------------------------------------------ what the person has saved */

	var LOCAL = 'avse-keywords';
	function local() {
		try {
			var d = JSON.parse(localStorage.getItem(LOCAL) || '{}');
			return { rev: 0, lang: d.lang || '', engine: d.engine || '', items: Array.isArray(d.items) ? d.items.filter(function (r) { return r && keyword(r.k) && address(r.u); }) : [] };
		} catch (e) { return { rev: 0, lang: '', engine: '', items: [] }; }
	}
	function load(cfg) {
		return fetch(cfg.list, { credentials: 'omit' }).then(function (r) { if (!r.ok) { throw new Error(r.status); } return r.json(); }).then(function (d) { return d.k || {}; });
	}
	function start(cfg, list, mine) {
		var browser = String(typeof navigator === 'object' && navigator.language || '').slice(0, 2).toLowerCase();
		return make({ list: list, mine: mine.items, lang: mine.lang || browser || cfg.lang, engine: mine.engine });
	}

	var api = { make: make, plain: plain, keyword: keyword, address: address, guess: guess, local: local, LOCAL: LOCAL, load: load, start: start, DDG: DDG };
	if (typeof module === 'object' && module.exports) { module.exports = api; } else { root.AstraVitaKeywords = api; }
})(typeof window === 'object' ? window : this);

/* AstraVita Search in the bar's Ctrl+K window: keyword rows, research, something new, and the form for own keywords.
   The window asks for rows through window.AstraVitaSearchAddons; see "Add-ons" in the bar's README. */
(function () {
	'use strict';
	var K = window.AstraVitaKeywords, cfg = window.AVSE;
	if (!K || !cfg || window.AstraVitaKeywordsEdit) { return; }

	var mine = cfg.mine || (cfg.edit ? K.local() : { rev: 0, lang: '', engine: '', items: [] });
	var list = null, failed = false, engine, dice = null, chosen;
	var SEEN = 'avse-seen';

	function svg(path) {
		return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
	}
	var icons = {
		kw: svg('<path d="M4 9h16M4 15h16M10 4L8 20M16 4l-2 16"/>'),
		kwmine: svg('<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.700l5.600-.700z"/>'),
		kwadd: svg('<path d="M12 5v14M5 12h14"/>'),
		kwdice: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h.01M15.500 15.500h.01M12 12h.01"/>'),
		kwlab: svg('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9"/>')
	};

	function build() { engine = K.start(cfg, list || {}, mine); }
	build();
	function menu() { return window.AstraVitaSearch || {}; }
	function refresh() { if (menu().refresh) { menu().refresh(); } }
	function fetchList() {
		if (list || failed) { return; }
		failed = true; // Asked once; set back when it works.
		K.load(cfg).then(function (l) { list = l; failed = false; build(); refresh(); }, function () { setTimeout(function () { failed = false; }, 30000); });
	}

	/* ------------------------------------------------------------- rows */

	function host(url) {
		try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
	}
	/** Some sites have no search address of their own, so DuckDuckGo searches inside them. */
	function where(item, url) {
		var at = host(url), home = item.h ? host(engine.go(item, '').url) : at;
		return at === 'duckduckgo.com' && home && home !== at ? home + ' through DuckDuckGo' : at;
	}
	function toFill(text) { return function () { menu().fill(text); }; }

	/** A keyword in a list: choosing it writes it in the field. */
	function row(item) {
		var words = Object.keys(item.u).length > 0;
		var out = { title: item.t, icon: item.mine ? 'kwmine' : 'kw', chip: '!' + item.k, shortcut: item.s || '' };
		if (words) {
			out.about = item.e ? 'For example: !' + item.k + ' ' + item.e : 'Then type what to look for';
			out.run = toFill('!' + item.k + ' ');
		} else {
			out.about = 'Opens ' + host(item.h);
			out.url = engine.go(item, '').url;
		}
		return out;
	}
	/** A keyword with words: choosing it opens the site. */
	function result(item, rest, short) {
		var to = engine.go(item, rest);
		if (to.url) {
			var url = safe(to.url);
			return { title: short ? item.t : rest ? item.t + ': ' + rest : 'Open ' + item.t, about: where(item, url), icon: item.mine ? 'kwmine' : 'kw', chip: '!' + item.k, url: url };
		}
		return { title: item.t, about: 'Type, with commas between: ' + to.need.join(', '), icon: 'kw', chip: '!' + item.k, run: toFill('!' + item.k + ' ' + (rest ? rest + ', ' : '')) };
	}
	function safe(url) { return /^https?:\/\//i.test(url) ? url : 'about:blank'; }
	function other(q) {
		return { title: 'Ask DuckDuckGo: ' + q, about: 'It knows thousands more keywords', icon: 'search', url: K.DDG + encodeURIComponent(q) };
	}
	var add = { title: 'Make your own keyword', about: 'For any website, with a key shortcut', icon: 'kwadd', run: function () { edit(); } };

	function bang(r, q) {
		var own = engine.mine().map(row), out = [];
		if (!r.key) {
			if (cfg.edit) { own.push(own.length ? { title: 'Change my keywords', icon: 'settings', run: function () { edit(); } } : add); }
			if (own.length) { out.push({ name: 'My keywords', rows: own }); }
			var groups = {};
			engine.all().forEach(function (i) { if (!i.f) { (groups[i.g || 'Other'] = groups[i.g || 'Other'] || []).push(row(i)); } });
			Object.keys(groups).sort(function (a, b) {
				var first = ['AstraVita', 'Latvia', 'Search', 'Knowledge', 'Science'];
				var x = first.indexOf(a), y = first.indexOf(b);
				if (a === 'Other' || b === 'Other') { return a === 'Other' ? 1 : -1; }
				return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b);
			}).forEach(function (g) { out.push({ name: g, rows: groups[g] }); });
			return { only: true, wide: true, first: out };
		}
		if (r.rest) {
			return { only: true, first: [{ name: 'Open', rows: [r.item ? result(r.item, r.rest) : other(q)] }] };
		}
		var hits = engine.search(r.key, 30), rows = [];
		if (r.item) { rows.push(result(r.item, '')); }
		if (rows.length && Object.keys(r.item.u).length) { rows[0].about = 'Or type what to look for'; }
		if (rows.length) { out.push({ name: 'Open', rows: rows }); }
		hits = hits.filter(function (i) { return !r.item || i.k !== r.item.k; });
		if (hits.length) { out.push({ name: 'Keywords', rows: hits.map(row) }); }
		if (!r.item) { out.push({ name: 'Not in the list', rows: [other(q)] }); }
		return { only: true, first: out };
	}

	function research(topic) {
		if (!topic) {
			return { only: true, first: [{ name: 'Research', rows: ['solar panels', 'vitamin D', 'Latvijas vēsture'].map(function (t) {
				return { title: t, about: 'Example of a topic', icon: 'kwlab', run: toFill('?' + t) };
			}) }] };
		}
		var out = engine.research(topic).map(function (g) {
			return { name: g.name, rows: g.items.map(function (i) { return i.u[1] ? result(i, topic, true) : row(i); }) };
		});
		var e = engine.engine();
		out.splice(1, 0, { name: 'Better phrases', rows: engine.phrases(topic).map(function (p) {
			return { title: p.q, about: p.why, icon: 'search', url: safe(engine.go({ u: { 1: e.u[1] } }, p.q).url) };
		}) });
		return { only: true, wide: true, first: out };
	}

	function seen() {
		try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; }
	}
	function roll() {
		dice = engine.random(seen());
		if (dice) { try { localStorage.setItem(SEEN, JSON.stringify(seen().concat(dice.k).slice(-300))); } catch (e) {} }
	}

	var addon = {
		icons: icons,
		placeholder: 'Search, or type ! for keywords and ? to research',
		/** Sections while nothing is typed. */
		home: function () {
			fetchList();
			var out = [], own = engine.mine().slice(0, 8).map(row);
			if (cfg.edit) { own.push(own.length ? { title: 'Add or change keywords', icon: 'kwadd', run: function () { edit(); } } : add); }
			own.push({ title: 'All keywords', about: 'Search any site from here', icon: 'kw', chip: '!', run: toFill('!') });
			own.push({ title: 'Research a topic', about: 'Which keywords to use, and better phrases', icon: 'kwlab', chip: '?', run: toFill('?') });
			out.push({ name: 'My keywords', rows: own });
			if (list && !dice) { roll(); }
			if (dice) {
				var rows = [row(dice)], item = dice;
				if (cfg.edit) { rows.push({ title: 'Add !' + item.k + ' to mine', icon: 'kwadd', run: function () { edit(copyOf(item)); } }); }
				rows.push({ title: 'Show another', icon: 'kwdice', run: function () { roll(); refresh(); } });
				out.push({ name: 'Something new', rows: rows });
			}
			return out;
		},
		/** Rows for what is typed: first – above the menu's own, after – below them, only – nothing else. */
		rows: function (q) {
			fetchList();
			var r = engine.read(q);
			if (r.mode === 'research') { return research(r.rest); }
			if (r.mode === 'bang') { return bang(r, q); }
			var out = { first: [], after: [] };
			if (r.mode === 'word') { (r.item.mine ? out.first : out.after).push({ name: 'Keyword', rows: [result(r.item, r.rest)] }); }
			var hits = q.length > 1 ? engine.search(q, 4) : [];
			if (hits.length) { out.after.push({ name: 'Keywords', rows: hits.map(row) }); }
			if (q.length > 2) { out.after.push({ name: 'Research', rows: [{ title: 'Research “' + q + '”', about: 'Which keywords to use, and better phrases', icon: 'kwlab', chip: '?', run: toFill('?' + q) }] }); }
			return out;
		},
		/** Own key shortcuts; they win over the menu's. */
		shortcuts: function () {
			return engine.mine().filter(function (i) { return i.s; }).map(function (i) {
				var words = Object.keys(i.u).length > 0;
				return { shortcut: i.s, url: words ? '' : engine.go(i, '').url, fill: words ? '!' + i.k + ' ' : '' };
			});
		}
	};
	(window.AstraVitaSearchAddons = window.AstraVitaSearchAddons || []).push(addon);

	/* ------------------------------------------------------------- saving */

	function save(next, done) {
		if (!cfg.rest) {
			try {
				localStorage.setItem(K.LOCAL, JSON.stringify(next));
				mine = next; build(); refresh(); done('');
			} catch (e) { done('This browser doesn’t let websites save anything.'); }
			return;
		}
		fetch(cfg.rest, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': cfg.nonce }, body: JSON.stringify(next) })
			.then(function (r) { return r.json().then(function (d) { return { status: r.status, d: d }; }); })
			.then(function (a) {
				if (a.status === 409) { mine = a.d; build(); refresh(); done('Your keywords were changed in another tab. This is the newest list; please try again.'); return; }
				if (a.status !== 200) { done(a.status === 403 ? 'You were logged out. Reload the page and log in.' : 'It wasn’t saved. Try again.'); return; }
				mine = a.d; build(); refresh(); done('');
			})
			.catch(function () { done('No connection, so it wasn’t saved.'); });
	}
	/** Same rules as AVSE_Store::shortcut(). null = can't be used. */
	function shortcut(text) {
		var s = text.trim().toLowerCase().replace(/\s*\+\s*/g, '+').replace(/\s+/g, ' ').replace(/cmd\+|⌘\+?/, 'ctrl+');
		return !s || /^[a-z0-9]( [a-z0-9]){1,2}$/.test(s) || /^(?=.*(ctrl|alt))(ctrl\+)?(alt\+)?(shift\+)?[a-z0-9]$/.test(s) ? s : null;
	}
	function copyOf(item) {
		var n = 0, many = Object.keys(item.u).pop(), url = item.u[1] || item.u[many] || item.h;
		url = url.replace(/<\$language>/g, engine.lang).replace(/<\$country>/g, 'lv');
		url = item.u[1] ? url.replace(/<[^<>]+>/g, '%s') : url.replace(/<[^<>]+>/g, function () { n++; return '{' + n + '}'; });
		return { k: item.k, t: item.t, u: url, s: '', fresh: true };
	}

	/* --------------------------------------------------------------- form */

	function el(tag, props, kids) {
		var e = document.createElement(tag);
		Object.keys(props || {}).forEach(function (p) { if (p in e) { e[p] = props[p]; } else { e.setAttribute(p, props[p]); } });
		(kids || []).forEach(function (k) { e.append(k); });
		return e;
	}
	var ids = 0;
	function field(label, hint, props) {
		var id = 'avse-f' + (++ids), input = el('input', Object.assign({ type: 'text', autocomplete: 'off', spellcheck: false, id: id }, props));
		if (hint) { input.setAttribute('aria-describedby', id + 'h'); }
		return { input: input, box: el('p', {}, [el('label', { htmlFor: id, textContent: label }), input].concat(hint ? [el('small', { id: id + 'h', textContent: hint })] : [])) };
	}

	function edit(start) {
		if (!cfg.edit || !menu().panel) { return; }
		var now = start || { k: '', t: '', u: '', s: '' }, old = start && !start.fresh ? start.k : '';
		var k = field('Keyword', 'Short, without spaces. You type it after !', { value: now.k, maxLength: 24, placeholder: 'yt' });
		var t = field('Name', '', { value: now.t, maxLength: 80, placeholder: 'YouTube' });
		var u = field('Address', 'Search for the word test on that website, then paste the address of the results here. %s marks where your words go. Without %s it is a plain link.', { value: now.u, placeholder: 'https://www.youtube.com/results?search_query=%s', inputMode: 'url' });
		var s = field('Key shortcut (optional)', 'Two or three keys one after another, like g y. Or a key with Ctrl or Alt, like alt+y.', { value: now.s, maxLength: 20, placeholder: 'g y' });
		var note = el('p', { className: 'avs-note', role: 'status' });
		function say(text) { note.textContent = text; }
		u.input.addEventListener('blur', function () {
			var url = K.address(u.input.value), g = url && K.guess(url);
			if (url) { u.input.value = g; }
			if (g && g !== url) { say('“test” in the address was changed to %s.'); }
			if (g && !t.input.value) { t.input.value = host(g.replace(/%s|\{\d\}/g, '')); }
		});
		function put(items, message, more) {
			save(Object.assign({ rev: mine.rev, lang: mine.lang, engine: mine.engine }, more, { items: items }), function (problem) {
				if (problem) { say(problem); } else { edit(); chosen.say(message); }
			});
		}
		var form = el('form', { className: 'avs-form', noValidate: true }, [
			el('h2', { textContent: old ? 'Change !' + old : 'New keyword' }), k.box, t.box, u.box, s.box,
			el('div', { className: 'avs-buttons' }, [el('button', { type: 'submit', className: 'avs-main', textContent: old ? 'Save changes' : 'Save keyword' })].concat(start ? [el('button', { type: 'button', textContent: 'Cancel', onclick: function () { edit(); } })] : [])), note
		]);
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			var row = { k: K.keyword(k.input.value), t: t.input.value.trim(), u: K.guess(K.address(u.input.value)), s: shortcut(s.input.value) };
			if (!row.k) { say('The keyword can have letters, numbers, dots and dashes, up to 24 of them.'); k.input.focus(); return; }
			if (!row.u) { say('The address has to start with https:// and the website’s name can’t contain %s.'); u.input.focus(); return; }
			if (row.s === null) { say('That key shortcut can’t be used. Try g y or alt+y.'); s.input.focus(); return; }
			if (row.k !== old && mine.items.some(function (i) { return i.k === row.k; })) { say('You already have !' + row.k + '. Change that one, or choose another keyword.'); k.input.focus(); return; }
			var same = row.s && mine.items.find(function (i) { return i.s === row.s && i.k !== old; });
			if (same) { say('!' + same.k + ' already uses that key shortcut.'); s.input.focus(); return; }
			if (!old && mine.items.length >= 200) { say('200 keywords is the most you can have.'); return; }
			row.t = row.t || row.k;
			var items = old ? mine.items.map(function (i) { return i.k === old ? row : i; }) : mine.items.concat(row);
			put(items, 'Saved. Try !' + row.k);
		});

		var saved = el('div', { className: 'avs-form' }, [el('h2', { textContent: 'My keywords' })]);
		if (!mine.items.length) { saved.append(el('p', { textContent: 'None yet. The first one you save appears here.' })); }
		mine.items.forEach(function (i) {
			saved.append(el('div', { className: 'avs-item' }, [
				el('span', {}, [el('b', { textContent: '!' + i.k + '  ' + i.t }), el('small', { textContent: (i.s ? i.s + ' · ' : '') + i.u })]),
				el('button', { type: 'button', textContent: 'Change', 'aria-label': 'Change !' + i.k, onclick: function () { edit(i); } }),
				el('button', { type: 'button', textContent: 'Delete', 'aria-label': 'Delete !' + i.k, onclick: function () {
					if (this.dataset.sure) { put(mine.items.filter(function (x) { return x !== i; }), 'Deleted !' + i.k); } else { this.dataset.sure = '1'; this.textContent = 'Delete it?'; }
				} })
			]));
		});

		var from = cfg.rest ? K.local().items.filter(function (i) { return !mine.items.some(function (m) { return m.k === i.k; }); }) : [];
		if (from.length) {
			saved.append(el('p', {}, [el('button', { type: 'button', textContent: 'Add ' + from.length + ' saved in this browser before you logged in', onclick: function () {
				put(mine.items.concat(from).slice(0, 200), 'Added.');
			} })]));
		}
		if (!cfg.rest && cfg.login) { saved.append(el('p', {}, ['Saved only in this browser. ', el('a', { href: cfg.login, textContent: 'Log in' }), ' to have them on every device.'])); }

		var file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
		file.addEventListener('change', function () {
			if (!file.files[0]) { return; }
			file.files[0].text().then(function (text) {
				var data = JSON.parse(text), have = {}, items = mine.items.slice(), n = 0;
				items.forEach(function (i) { have[i.k] = 1; });
				(Array.isArray(data) ? data : data.items || []).forEach(function (r) {
					// Ours: k, t, u, s. DuckDuckGo and Kagi lists: t = keyword, s = name, u with {{{s}}}.
					var ours = r && typeof r.k === 'string';
					var row = r && { k: K.keyword(ours ? r.k : r.t), t: String((ours ? r.t : r.s) || '').slice(0, 80), u: K.address(r.u), s: ours ? shortcut(String(r.s || '')) || '' : '' };
					if (row && row.k && row.u && !have[row.k] && items.length < 200) { have[row.k] = 1; row.t = row.t || row.k; items.push(row); n++; }
				});
				if (n) { put(items, 'Added ' + n + '.'); } else { say('There was nothing new in that file.'); }
			}).catch(function () { say('That file can’t be read. It has to be a JSON list of keywords.'); });
		});
		var langs = { '': 'Same as my browser', lv: 'Latviešu', en: 'English', ru: 'Русский', uk: 'Українська', lt: 'Lietuvių', et: 'Eesti', de: 'Deutsch', pl: 'Polski', fr: 'Français', es: 'Español' };
		var engines = { '': 'DuckDuckGo', br: 'Brave Search', s: 'Startpage', ec: 'Ecosia', qw: 'Qwant', mj: 'Mojeek', kg: 'Kagi', g: 'Google', b: 'Bing', y: 'Yahoo', ppx: 'Perplexity' };
		function choice(label, name, all) {
			var id = 'avse-f' + (++ids), sel = el('select', { id: id }, Object.keys(all).map(function (v) { return el('option', { value: v, textContent: all[v] }); }));
			sel.value = mine[name];
			sel.addEventListener('change', function () { var more = {}; more[name] = sel.value; put(mine.items, 'Saved.', more); });
			return el('p', {}, [el('label', { htmlFor: id, textContent: label }), sel]);
		}
		saved.append(
			choice('Language of websites like Wikipedia', 'lang', langs),
			choice('Search engine for phrases and /go', 'engine', engines),
			el('div', { className: 'avs-buttons' }, [
				el('button', { type: 'button', textContent: 'Import', onclick: function () { file.click(); } }),
				el('button', { type: 'button', textContent: 'Export', disabled: !mine.items.length, onclick: function () {
					var a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ items: mine.items }, null, 1)], { type: 'application/json' })), download: 'astravita-keywords.json' });
					a.click();
					setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
				} }), file
			]),
			el('p', {}, ['Your keywords also work in the browser’s address bar: ', el('a', { href: cfg.go, textContent: 'how to set it up' }), '.'])
		);
		chosen = { say: say };
		menu().panel(el('div', { className: 'avs-panel' }, [form, saved]));
		if (start || window.matchMedia('(hover:hover)').matches) { (old ? u : k).input.focus(); }
	}
	window.AstraVitaKeywordsEdit = edit;
	refresh(); // When the window was made first.
})();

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
		el.innerHTML = extra || cfg.icons[name] || cfg.icons.page; // Fixed SVG from the plugins.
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
	function found(words) {
		var out = [];
		cfg.sections.forEach(function (section) {
			section.rows.forEach(function (row) {
				var s = score(row, words);
				if (s) { out.push({ row: row, s: s, n: out.length }); }
			});
		});
		return out.sort(function (a, b) { return b.s - a.s || a.n - b.n; }).slice(0, 8).map(function (x) { return x.row; });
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
			sections = sections.concat(after);
		} else {
			var links = found(words);
			var all = new URL(cfg.all);
			all.searchParams.set('s', q);
			sections = first.concat(links.length ? [{ name: 'Menu', rows: links }] : [], live, after, [{ name: 'Search', rows: [{ title: 'Search all of AstraVita for “' + q + '”', url: all.href, icon: 'search' }] }]);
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
		navigator.clipboard.writeText(location.href).then(function () { done('Link copied'); }, function () { done('Copying is blocked in this browser'); });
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
	function follow(row) {
		if (row.fill) { fill(row.fill); } else if (row.url === '#copy') { copy(null); } else if (away(row.url)) { window.open(row.url, '_blank', 'noopener'); } else { location.href = row.url; }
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
	var typed = '', last = 0;

	function onKey(e) {
		if (e.isComposing || e.defaultPrevented || e.getModifierState && e.getModifierState('AltGraph')) { // AltGr types Latvian letters.
			return;
		}
		var pressed = combo(e), at = focused(), inside = isOpen() && box.contains(at);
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
		if (pressed.indexOf('+') > -1) {
			if (shortcuts[pressed] && !typing(at)) {
				e.preventDefault();
				follow(shortcuts[pressed]);
			}
			return;
		}
		if (typing(at)) {
			return;
		}
		// Plain keys one after another, within a second.
		var now = Date.now();
		typed = (now - last < 1000 && typed ? typed + ' ' : '') + pressed;
		last = now;
		while (typed) {
			if (shortcuts[typed]) {
				e.preventDefault();
				follow(shortcuts[typed]);
				typed = '';
				return;
			}
			var starts = Object.keys(shortcuts).some(function (s) { return s.indexOf(typed + ' ') === 0; });
			if (starts) { return; }
			typed = typed.split(' ').slice(1).join(' ');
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
			tip.append('Press ', keys(cfg.open), ' to open the menu');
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
	/** Once: the menu grows out of the search field and goes back into it. The page stays usable. */
	function introduce() {
		var from = source();
		if (!from || isOpen()) { return; }
		if (window.matchMedia('(prefers-reduced-motion:reduce)').matches || !Element.prototype.animate) {
			point(from);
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
			var begin = function () {
				if (document.hidden) {
					document.addEventListener('visibilitychange', begin, { once: true });
					return;
				}
				setTimeout(function () {
					if (box && !box.hidden) { return; } // Already found it.
					try { localStorage.setItem('avs-intro', '1'); } catch (err) {}
					introduce();
				}, 1000);
			};
			if (document.readyState === 'complete') { begin(); } else { window.addEventListener('load', begin, { once: true }); }
		}
	}
	window.AstraVitaSearch.open = open;
	window.AstraVitaSearch.close = close;
	window.AstraVitaSearch.fill = fill;
	window.AstraVitaSearch.panel = showPanel;
	window.AstraVitaSearch.refresh = refresh;
} };
if (window.AVTP_SEARCH) {
	window.AstraVitaSearch.start(window.AVTP_SEARCH, document);
}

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
})({"home":"https://astravita.pro/","height":64,"fonts":"@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Unbounded\";src:url(\"https://astravita.pro/astravita-bar.js?font=unbounded-latin-ext\") format(\"woff2\");font-weight:200 900;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:\"Manrope\";src:url(\"https://astravita.pro/astravita-bar.js?font=manrope-latin-ext\") format(\"woff2\");font-weight:200 800;font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}","css":"/* AstraVita bar: icon tabs, menu grid and panels, in the AstraVita theme's colours and fonts. */\n\n\n\n\n\n#avtp-bar{\n\t--avtp-ink:#060915;--avtp-panel:#10172f;--avtp-card:#182140;--avtp-text:#eef1fb;--avtp-muted:#a3adcf;--avtp-gold:#f0c06a;--avtp-red:#ff3348;\n\t--avtp-line:rgba(190,205,255,.10);--avtp-line-2:rgba(190,205,255,.18);--avtp-fill:rgba(190,205,255,.11);--avtp-fill-2:rgba(190,205,255,.19);--avtp-ease:cubic-bezier(.22,1,.36,1);\n\tposition:fixed;left:0;right:0;top:0;z-index:99998;height:64px;box-sizing:border-box;\n\tdisplay:flex;align-items:center;gap:12px;padding:0 16px;\n\tbackground:rgba(6,9,21,.97);border-bottom:1px solid var(--avtp-line);color:var(--avtp-text);\n\tfont:500 15px/1.3 \"Manrope\",system-ui,-apple-system,\"Segoe UI\",sans-serif;letter-spacing:normal;text-transform:none;-webkit-font-smoothing:antialiased;text-align:left\n}\n#avtp-bar *,#avtp-bar *::before,#avtp-bar *::after{box-sizing:border-box}\n#avtp-bar a{color:inherit;text-decoration:none}\n#avtp-bar svg{flex:none;display:block}\n#avtp-bar [hidden]{display:none!important}\n#avtp-bar h2,#avtp-bar h3{margin:0;padding:0;border:0;color:#fff;font-family:\"Manrope\",system-ui,sans-serif;letter-spacing:normal;text-transform:none;text-align:left}\n#avtp-bar h2{font-size:22px;font-weight:800;line-height:1.2}\n#avtp-bar h3{font-size:16px;font-weight:700;line-height:1.3}\n#avtp-bar :focus-visible{outline:2px solid var(--avtp-gold);outline-offset:2px}\n#avtp-bar .avtp-side{display:flex;align-items:center;gap:12px;flex:1 1 0;min-width:min-content}\n#avtp-bar .avtp-right{justify-content:flex-end;gap:8px}\n\n/* Brand */\n#avtp-bar .avtp-brand{display:flex;flex:none;align-items:center;gap:10px;font:700 14.4px/1 \"Unbounded\",system-ui,sans-serif;letter-spacing:.1em;white-space:nowrap;color:#fff}\n#avtp-bar .avtp-brand img{width:40px;height:40px;max-width:none;flex:none;display:block}\n#avtp-bar .avtp-brand small{margin-left:.45em;font-size:.65em;font-weight:500;letter-spacing:.16em;color:var(--avtp-gold)}\n\n/* Search */\n#avtp-bar .avtp-search{display:flex;align-items:center;gap:8px;height:40px;margin:0;padding:0 14px;width:240px;min-width:0;border:0;border-radius:999px;background:var(--avtp-fill);color:var(--avtp-muted);transition:box-shadow .2s}\n#avtp-bar .avtp-search svg{width:18px;height:18px}\n#avtp-bar .avtp-search:focus-within{box-shadow:0 0 0 2px var(--avtp-gold)}\n#avtp-bar .avtp-search input{all:unset;flex:1 1 0;width:0;min-width:0;color:var(--avtp-text);font:500 15px/1.2 \"Manrope\",system-ui,sans-serif}\n#avtp-bar .avtp-search input::placeholder{color:var(--avtp-muted);opacity:1}\n\n/* Icon tabs: wide targets, red line under the open page */\n#avtp-bar .avtp-nav{display:flex;align-self:stretch;flex:0 1 auto;gap:4px;min-width:0}\n#avtp-bar .avtp-nav a{position:relative;display:flex;align-items:center;justify-content:center;width:clamp(60px,7.4vw,112px);color:var(--avtp-muted)}\n#avtp-bar .avtp-nav svg{position:relative;width:26px;height:26px}\n#avtp-bar .avtp-nav a::before{content:\"\";position:absolute;inset:5px 0;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-nav a:hover::before{background:var(--avtp-fill)}\n#avtp-bar .avtp-nav a.is-active{color:#fff}\n#avtp-bar .avtp-nav a.is-active:hover::before{background:none}\n#avtp-bar .avtp-nav a::after{content:\"\";position:absolute;left:0;right:0;bottom:-1px;height:3px;border-radius:3px 3px 0 0;background:var(--avtp-red);transform:scaleX(0);transition:transform .3s var(--avtp-ease)}\n#avtp-bar .avtp-nav a.is-active::after{transform:scaleX(1)}\n#avtp-bar .avtp-tip{position:absolute;top:calc(100% + 8px);left:50%;padding:7px 11px;border-radius:8px;background:#eef1fb;color:var(--avtp-ink);font-size:13px;font-weight:600;line-height:1.2;white-space:nowrap;opacity:0;pointer-events:none;transform:translateX(-50%);transition:opacity .15s}\n#avtp-bar .avtp-nav a:hover .avtp-tip,#avtp-bar .avtp-nav a:focus-visible .avtp-tip{opacity:1;transition-delay:.25s}\n\n/* Buttons */\n#avtp-bar .avtp-btn{display:inline-flex;align-items:center;height:40px;padding:0 18px;border-radius:999px;font:700 15px/1 \"Manrope\",system-ui,sans-serif;white-space:nowrap;transition:background .15s}\n#avtp-bar .avtp-btn--ghost{background:var(--avtp-fill);color:#fff}\n#avtp-bar .avtp-btn--ghost:hover{background:var(--avtp-fill-2)}\n#avtp-bar .avtp-btn--gold{background:var(--avtp-gold);color:var(--avtp-ink)}\n#avtp-bar .avtp-btn--gold:hover{background:#f7d08a}\n#avtp-bar .avtp-btn--icon{gap:8px;padding-left:7px}\n#avtp-bar .avtp-btn--icon img{flex:none;display:block;width:28px;height:28px;max-width:none;margin:0}\n#avtp-bar .avtp-round{position:relative;display:flex;align-items:center;justify-content:center;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:var(--avtp-fill);color:var(--avtp-text);cursor:pointer;transition:background .15s,color .15s}\n#avtp-bar .avtp-round:hover{background:var(--avtp-fill-2)}\n#avtp-bar details[open]\u003E.avtp-round,#avtp-bar .avtp-live.is-open\u003E.avtp-round{background:rgba(240,192,106,.2);color:var(--avtp-gold)}\n#avtp-bar .avtp-badge{position:absolute;top:-4px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#e01f35;color:#fff;font:700 12px/20px \"Manrope\",sans-serif;text-align:center}\n#avtp-bar .avtp-badge.is-new{animation:avtp-pop .5s var(--avtp-ease)}\n@keyframes avtp-pop{0%{transform:scale(.4)}60%{transform:scale(1.25)}100%{transform:scale(1)}}\n\n/* Panels */\n#avtp-bar .avtp-drop{position:relative;margin:0;padding:0;border:0;background:none}\n#avtp-bar summary{list-style:none;cursor:pointer}\n#avtp-bar summary::-webkit-details-marker{display:none}\n#avtp-bar summary::marker{content:\"\"}\n#avtp-bar .avtp-menu{position:absolute;right:0;top:59px;width:360px;max-height:calc(100vh - var(--avtp-top,0px) - 84px);overflow-y:auto;overscroll-behavior:contain;padding:12px;border-radius:14px;background:var(--avtp-panel);box-shadow:0 0 0 1px var(--avtp-line),0 16px 40px rgba(0,0,0,.55);scrollbar-width:thin;scrollbar-color:var(--avtp-fill-2) transparent}\n#avtp-bar .avtp-menu\u003Eh2{padding:4px 6px 12px}\n#avtp-bar .avtp-txt{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}\n#avtp-bar .avtp-txt b{font-size:15px;font-weight:700;color:var(--avtp-text)}\n#avtp-bar .avtp-txt small{margin-top:1px;font-size:13px;font-weight:500;color:var(--avtp-muted)}\n#avtp-bar .avtp-row{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-row:hover,#avtp-bar .avtp-me:hover{background:var(--avtp-fill)}\n#avtp-bar .avtp-ico{display:flex;flex:none;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;background:var(--avtp-fill-2)}\n#avtp-bar .avtp-row.is-active .avtp-ico{background:var(--avtp-red);color:#fff}\n\n/* Menu grid */\n#avtp-bar .avtp-apps .avtp-menu{width:min(1000px,calc(100vw - 24px))}\n@media (min-width:641px){#avtp-bar .avtp-apps .avtp-menu:not(:has(.avtp-create)){width:min(840px,calc(100vw - 24px))}}\n#avtp-bar .avtp-apps .avtp-search{display:none;width:auto;height:44px;margin-bottom:12px}\n#avtp-bar .avtp-cols{display:flex;align-items:flex-start;gap:12px}\n#avtp-bar .avtp-card{padding:12px;border-radius:12px;background:var(--avtp-card)}\n#avtp-bar .avtp-card h3{padding:2px 8px 6px}\n#avtp-bar .avtp-links{flex:1;min-width:0;columns:3 210px;column-gap:12px}\n#avtp-bar .avtp-sec{--avtp-c:#9fb0e6;break-inside:avoid;margin:0 0 12px;padding:10px 8px 8px;border-radius:12px;background:var(--avtp-card)}\n#avtp-bar .avtp-sec h3{padding:2px 8px 6px}\n#avtp-bar .avtp-sec--people{--avtp-c:#5b9bff}\n#avtp-bar .avtp-sec--life-game{--avtp-c:#f0a93a}\n#avtp-bar .avtp-sec--market-and-help{--avtp-c:#35c48a}\n#avtp-bar .avtp-sec--you{--avtp-c:#c98bff}\n#avtp-bar .avtp-sec .avtp-row{gap:10px;padding:7px 8px}\n#avtp-bar .avtp-sec .avtp-txt small{line-height:1.3}\n#avtp-bar .avtp-sec .avtp-row:not(.is-active) .avtp-ico{background:color-mix(in srgb,var(--avtp-c) 24%,transparent);color:color-mix(in srgb,var(--avtp-c) 55%,var(--avtp-text))}\n#avtp-bar .avtp-create{flex:0 0 190px}\n#avtp-bar .avtp-create .avtp-row{padding:6px 8px}\n#avtp-bar .avtp-create form{margin:8px 0 0}\n#avtp-bar .avtp-create button{width:100%;min-height:40px;margin:0;padding:9px 14px;border:0;border-radius:999px;background:var(--avtp-gold);color:var(--avtp-ink);font:700 15px/1.2 \"Manrope\",sans-serif;cursor:pointer}\n#avtp-bar .avtp-create button:hover{background:#f7d08a}\n\n/* Messages and notifications */\n#avtp-bar .avtp-item{display:flex;align-items:center;gap:12px;padding:8px;border-radius:10px;transition:background .15s}\n#avtp-bar .avtp-item:hover{background:var(--avtp-fill)}\n#avtp-bar .avtp-item img,#avtp-bar .avtp-item .avtp-ico{width:52px;height:52px;flex:none;border-radius:50%;object-fit:cover}\n#avtp-bar .avtp-item .avtp-txt{flex:1}\n#avtp-bar .avtp-item p{margin:0;padding:0;color:var(--avtp-muted);font-size:14px;line-height:1.35}\n#avtp-bar .avtp-item.is-unread p{color:var(--avtp-text);font-weight:600}\n#avtp-bar .avtp-item.is-unread::after{content:\"\";flex:none;width:10px;height:10px;border-radius:50%;background:var(--avtp-red)}\n#avtp-bar .avtp-item time{color:var(--avtp-muted);font-size:13px}\n#avtp-bar .avtp-item.is-unread time{color:var(--avtp-gold)}\n#avtp-bar .avtp-note{margin:0;padding:20px 8px 24px;color:var(--avtp-muted);font-size:15px;text-align:center}\n#avtp-bar .avtp-wait{height:52px;margin:8px;border-radius:10px;background:var(--avtp-fill);animation:avtp-wait 1.1s ease-in-out infinite alternate}\n@keyframes avtp-wait{to{opacity:.4}}\n#avtp-bar .avtp-all{display:block;margin-top:8px;padding:10px;border-radius:8px;background:var(--avtp-fill);font-weight:700;text-align:center}\n#avtp-bar .avtp-all:hover{background:var(--avtp-fill-2)}\n\n/* Account */\n#avtp-bar .avtp-account summary{position:relative;display:block;width:42px;height:42px;border-radius:50%}\n#avtp-bar .avtp-account img{display:block;width:42px;height:42px;max-width:none;margin:0;border-radius:50%;object-fit:cover}\n#avtp-bar .avtp-account summary i{position:absolute;right:-3px;bottom:-2px;width:17px;height:17px;border:2px solid var(--avtp-ink);border-radius:50%;background:#3a4570}\n#avtp-bar .avtp-account summary i::after{content:\"\";position:absolute;left:4px;top:3px;width:5px;height:5px;border:solid #fff;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}\n#avtp-bar .avtp-me{display:flex;align-items:center;gap:12px;margin-bottom:8px;padding:12px;border-radius:12px;background:var(--avtp-card)}\n\n@media (max-width:1240px){#avtp-bar .avtp-brand span{display:none}}\n@media (max-width:1000px){#avtp-bar .avtp-nav a{width:56px}#avtp-bar .avtp-side\u003E.avtp-search{width:150px}}\n/* Phones: no tabs; every panel fills the screen under the bar */\n@media (max-width:860px){\n\t#avtp-bar:not(.avtp-kid) .avtp-nav,#avtp-bar .avtp-side\u003E.avtp-search{display:none}\n\t#avtp-bar .avtp-apps .avtp-search{display:flex}\n}\n@media (max-width:640px){\n\t#avtp-bar{gap:8px;padding:0 12px}\n\t#avtp-bar .avtp-drop{position:static}\n\t#avtp-bar .avtp-menu,#avtp-bar .avtp-apps .avtp-menu{left:0;right:0;top:64px;width:auto;height:calc(100vh - var(--avtp-top,0px) - 64px);height:calc(100dvh - var(--avtp-top,0px) - 64px);max-height:none;border-radius:0;box-shadow:none}\n\t#avtp-bar .avtp-cols{flex-direction:column;align-items:stretch}\n\t#avtp-bar .avtp-create{flex:none;order:-1}\n\t#avtp-bar .avtp-links{flex:none;columns:auto}\n\t#avtp-bar .avtp-create .avtp-row{display:inline-flex;min-height:46px;margin:0 4px 6px 0;padding:4px 14px 4px 5px;border-radius:999px;background:var(--avtp-fill)}\n\t#avtp-bar .avtp-row{min-height:54px}\n\t#avtp-bar .avtp-btn{padding:0 14px;font-size:14px}\n\t#avtp-bar .avtp-btn--icon{gap:6px;padding:0 12px 0 6px}\n}\n@media (prefers-reduced-motion:reduce){#avtp-bar *,#avtp-bar *::before,#avtp-bar *::after{transition:none!important;animation:none!important}}\n/* The Ctrl+K menu, in the bar's colours. Manrope comes from bar.css. */\n#avs{\n\t--ink:#060915;--card:#141c38;--text:#eef1fb;--muted:#a3adcf;--gold:#f0c06a;--red:#ff3348;--fill:rgba(190,205,255,.11);--fill-2:rgba(190,205,255,.19);\n\tposition:fixed;left:0;right:0;top:0;bottom:0;z-index:99997;box-sizing:border-box;display:flex;flex-direction:column;\n\tbackground:rgba(6,9,21,.86);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--text);\n\tfont:500 15px/1.35 \"Manrope\",system-ui,-apple-system,\"Segoe UI\",sans-serif;letter-spacing:normal;text-transform:none;text-align:left;-webkit-font-smoothing:antialiased;animation:avs-in .18s ease-out\n}\n#avs[hidden]{display:none}\n@keyframes avs-in{from{opacity:0}}\n#avs *,#avs *::before{box-sizing:border-box}\n#avs svg{display:block;flex:none}\n#avs .avs-top{flex:none;width:100%;max-width:1160px;margin:0 auto;padding:28px 24px 16px}\n#avs .avs-field{display:flex;align-items:center;gap:12px;height:60px;padding:0 10px 0 20px;border-radius:16px;background:#1a2343;box-shadow:0 0 0 1px var(--fill-2);color:var(--muted)}\n#avs .avs-field:focus-within{box-shadow:0 0 0 2px var(--gold)}\n#avs input{all:unset;flex:1;min-width:0;color:#fff;font:600 19px/1.2 \"Manrope\",system-ui,sans-serif}\n#avs input::placeholder{color:var(--muted);opacity:1;font-weight:500}\n#avs input::-webkit-search-cancel-button{display:none}\n#avs .avs-close{display:flex;align-items:center;gap:8px;height:40px;margin:0;padding:0 12px;border:0;border-radius:10px;background:var(--fill);color:var(--text);font:600 14px/1 \"Manrope\",system-ui,sans-serif;cursor:pointer}\n#avs .avs-close:hover{background:var(--fill-2)}\n#avs .avs-close svg{width:18px;height:18px}\n#avs :focus-visible{outline:2px solid var(--gold);outline-offset:2px}\n#avs input:focus-visible{outline:0}\n#avs .avs-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--fill-2) transparent}\n#avs .avs-in{max-width:1160px;margin:0 auto;padding:0 24px 24px;columns:3 300px;column-gap:16px}\n#avs .is-search .avs-in{columns:auto}\n#avs section{break-inside:avoid;margin:0 0 16px;padding:12px;border-radius:14px;background:var(--card)}\n#avs h2{margin:0;padding:2px 10px 6px;color:#fff;font:700 16px/1.3 \"Manrope\",system-ui,sans-serif;letter-spacing:normal;text-transform:none}\n#avs .avs-row{display:flex;align-items:center;gap:12px;min-height:52px;padding:7px 10px;border-radius:10px;color:var(--text);text-decoration:none;cursor:pointer}\n#avs .avs-row:hover{background:var(--fill)}\n#avs .avs-row.is-on{background:var(--fill-2);box-shadow:inset 3px 0 0 var(--red)}\n#avs .avs-ico,#avs .avs-row img{flex:none;width:38px;height:38px;border-radius:50%}\n#avs .avs-ico{display:flex;align-items:center;justify-content:center;background:var(--fill-2)}\n#avs .avs-row img{object-fit:cover}\n#avs .avs-txt{flex:1;min-width:0;overflow-wrap:anywhere}\n#avs .avs-txt b{display:block;font-weight:700}\n#avs .avs-txt small{display:block;color:var(--muted);font-size:13px;line-height:1.3}\n#avs kbd{display:inline-block;min-width:22px;margin:0 0 0 4px;padding:3px 6px;border:0;border-radius:6px;background:var(--fill);box-shadow:none;color:var(--muted);font:600 12px/1.3 \"Manrope\",system-ui,sans-serif;text-align:center}\n#avs .avs-keys{flex:none;white-space:nowrap}\n#avs .avs-chip{flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;padding:3px 7px;border-radius:6px;background:rgba(240,192,106,.14);color:var(--gold);font:600 13px/1.3 ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}\n#avs .avs-out{flex:none;color:var(--muted);font-size:15px;line-height:1}\n/* Forms of add-ons */\n#avs .avs-panel [hidden]{display:none}\n#avs .avs-panel{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:16px;align-items:start;max-width:1160px;margin:0 auto;padding:0 24px 24px}\n#avs .avs-form{min-width:0;padding:16px;border-radius:14px;background:var(--card)}\n#avs .avs-form h2{padding:0 0 10px}\n#avs .avs-form p{margin:0 0 14px;color:var(--muted);font-size:14px}\n#avs .avs-form label{display:block;margin:0 0 5px;color:var(--text);font:600 14px/1.3 \"Manrope\",system-ui,sans-serif}\n#avs .avs-form p input,#avs .avs-form select{all:unset;box-sizing:border-box;display:block;width:100%;height:44px;padding:0 12px;border-radius:10px;background:#0b1127;box-shadow:inset 0 0 0 1px var(--fill-2);color:#fff;font:500 16px/44px \"Manrope\",system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis}\n#avs .avs-form select{padding-right:34px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(-45deg,transparent 50%,var(--muted) 50%);background-size:6px 6px;background-position:calc(100% - 20px) 20px,calc(100% - 14px) 20px;background-repeat:no-repeat;cursor:pointer}\n#avs .avs-form option{background:#0b1127;color:#fff}\n#avs .avs-form p input:focus,#avs .avs-form select:focus{box-shadow:inset 0 0 0 2px var(--gold)}\n#avs .avs-form small{display:block;margin-top:5px;color:var(--muted);font-size:13px;line-height:1.4;overflow-wrap:anywhere}\n#avs .avs-form a{color:var(--gold)}\n#avs .avs-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}\n#avs .avs-form button{height:40px;margin:0;padding:0 14px;border:0;border-radius:10px;background:var(--fill-2);color:var(--text);font:600 14px/1 \"Manrope\",system-ui,sans-serif;cursor:pointer}\n#avs .avs-form button:hover{filter:brightness(1.2)}\n#avs .avs-form button:disabled{opacity:.45;cursor:default;filter:none}\n#avs .avs-form .avs-main{background:var(--gold);color:#14100a}\n#avs .avs-form .avs-note{min-height:20px;margin:0;color:var(--gold)}\n#avs .avs-item{display:flex;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--fill)}\n#avs .avs-item:last-of-type{margin-bottom:14px}\n#avs .avs-item\u003Espan{flex:1;min-width:0}\n#avs .avs-item b{overflow-wrap:anywhere}\n#avs .avs-none{margin:0;padding:24px 10px;color:var(--muted);text-align:center}\n#avs .avs-foot{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 22px;padding:12px 24px;border-top:1px solid var(--fill);color:var(--muted);font-size:13px}\n#avs .avs-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}\n/* First visit: where the menu is */\n#avs-tip{position:fixed;z-index:99999;box-sizing:border-box;max-width:calc(100vw - 16px);padding:11px 16px;border-radius:12px;background:#f0c06a;box-shadow:0 12px 32px rgba(0,0,0,.45);color:#060915;font:700 15px/1.4 \"Manrope\",system-ui,sans-serif;pointer-events:none;animation:avs-tip .4s cubic-bezier(.22,1,.36,1)}\n#avs-tip::before{content:\"\";position:absolute;top:-6px;left:var(--at,30px);width:14px;height:14px;margin-left:-7px;border-radius:3px;background:inherit;transform:rotate(45deg)}\n#avs-tip kbd{display:inline-block;margin:0 2px;padding:2px 8px;border:0;border-radius:6px;background:#060915;box-shadow:none;color:#fff;font:700 14px/1.4 \"Manrope\",system-ui,sans-serif}\n@keyframes avs-tip{from{opacity:0;transform:translateY(-8px)}}\n#avtp-bar .avs-here{box-shadow:0 0 0 2px #f0c06a;animation:avs-here 1.1s ease-in-out 3}\n#avtp-bar .avs-here .avs-hint{background:#f0c06a;color:#060915}\n@keyframes avs-here{50%{box-shadow:0 0 0 7px rgba(240,192,106,.35)}}\n/* Hint in the bar's own search field */\n#avtp-bar .avs-hint{flex:none;padding:3px 7px;border:0;border-radius:6px;background:rgba(190,205,255,.13);box-shadow:none;color:#a3adcf;font:600 12px/1.3 \"Manrope\",system-ui,sans-serif;white-space:nowrap}\n@media (max-width:1240px){#avtp-bar .avs-hint{display:none}}\n@media (hover:none){#avs .avs-foot,#avs .avs-keys,#avs .avs-close span,#avtp-bar .avs-hint{display:none}}\n@media (max-width:640px){#avs .avs-top{padding:14px 12px 12px}#avs .avs-in{padding:0 12px 24px;columns:auto}#avs .avs-panel{padding:0 12px 24px}#avs .avs-field{height:52px;padding-left:16px}#avs input{font-size:17px}#avs .avs-foot,#avs .avs-close span{display:none}}\n@media (prefers-reduced-motion:reduce){#avs{animation:none}}\n\n/* Only on pages outside WordPress: the panel that shows AstraVita pages without a reload. */\n:host{all:initial}\n#avtp-bar{z-index:2147483001;background:rgba(6,9,21,.94);letter-spacing:normal;word-spacing:normal;text-transform:none;font-style:normal;text-indent:0;visibility:visible;direction:ltr}\n#avtp-bar :focus-visible{outline:2px solid var(--avtp-gold);outline-offset:2px}\n.avtp-panel{position:fixed;left:0;right:0;top:64px;bottom:0;z-index:2147483000;background:#060915}\n#avs{z-index:2147483000}\n.avtp-panel[hidden],#avtp-bar .avtp-round[hidden]{display:none}\n.avtp-panel iframe{display:block;width:100%;height:100%;border:0;background:#fff;opacity:0;transition:opacity .2s}\n.avtp-panel.is-ready iframe{opacity:1}\n.avtp-panel::before{content:\"\";position:absolute;left:0;top:0;height:3px;width:40%;background:#f0c06a;animation:avtp-load 1.1s ease-in-out infinite}\n.avtp-panel.is-ready::before{display:none}\n@keyframes avtp-load{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}\n@media (prefers-reduced-motion:reduce){.avtp-panel::before{animation:none;width:100%}.avtp-panel iframe{transition:none}}\n/* Very small phones: \"Open on astravita.pro\" does not fit; the logo leads there too. */\n@media (max-width:400px){#avtp-bar .avtp-right\u003Ea.avtp-round{display:none}}\n","html":"\u003Cnav id=\"avtp-bar\" aria-label=\"AstraVita\"\u003E\u003Cdiv class=\"avtp-side\"\u003E\u003Ca class=\"avtp-brand\" href=\"https://astravita.pro/\" rel=\"home\" aria-label=\"AstraVita\"\u003E\u003Cimg src=\"https://astravita.pro/wp-content/plugins/astravita-meta-menu/assets/img/mark-simple.svg\" alt=\"\" width=\"40\" height=\"40\"\u003E\u003Cspan\u003EASTRA VITA\u003Csmall\u003Epro\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Cform class=\"avtp-search\" role=\"search\" method=\"get\" action=\"https://astravita.pro/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E\u003Cinput type=\"search\" name=\"s\" placeholder=\"Search AstraVita\" aria-label=\"Search AstraVita\"\u003E\u003C/form\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-nav\"\u003E\u003Ca href=\"https://astravita.pro/activity/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EActivity\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/members/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EMembers\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/listings/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 10v10h16V10\"/\u003E\u003Cpath d=\"M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z\"/\u003E\u003Cpath d=\"M10 20v-5h4v5\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EMarket\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/events/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/\u003E\u003Cpath d=\"M3 10h18M8 3v4M16 3v4\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EEvents\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/voice/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EVoice\u003C/span\u003E\u003C/a\u003E\u003Ca href=\"https://astravita.pro/medals/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"15\" r=\"5.5\"/\u003E\u003Cpath d=\"M8.5 10.5L5 3h5l2 4 2-4h5l-3.5 7.5\"/\u003E\u003Cpath d=\"M12 12.8l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z\"/\u003E\u003C/svg\u003E\u003Cspan class=\"avtp-tip\"\u003EMedals\u003C/span\u003E\u003C/a\u003E\u003C/div\u003E\u003Cdiv class=\"avtp-side avtp-right\"\u003E\u003Cdetails class=\"avtp-drop avtp-apps\"\u003E\u003Csummary class=\"avtp-round\" title=\"Menu\" aria-label=\"Menu\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cg fill=\"currentColor\" stroke=\"none\"\u003E\u003Ccircle cx=\"5\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"5\" r=\"2.2\"/\u003E\u003Ccircle cx=\"5\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"12\" r=\"2.2\"/\u003E\u003Ccircle cx=\"5\" cy=\"19\" r=\"2.2\"/\u003E\u003Ccircle cx=\"12\" cy=\"19\" r=\"2.2\"/\u003E\u003Ccircle cx=\"19\" cy=\"19\" r=\"2.2\"/\u003E\u003C/g\u003E\u003C/svg\u003E\u003C/summary\u003E\u003Cdiv class=\"avtp-menu\"\u003E\u003Ch2\u003EMenu\u003C/h2\u003E\u003Cform class=\"avtp-search\" role=\"search\" method=\"get\" action=\"https://astravita.pro/\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E\u003Cinput type=\"search\" name=\"s\" placeholder=\"Search AstraVita\" aria-label=\"Search AstraVita\"\u003E\u003C/form\u003E\u003Cdiv class=\"avtp-cols\"\u003E\u003Cdiv class=\"avtp-links\"\u003E\u003Csection class=\"avtp-sec avtp-sec--people\"\u003E\u003Ch3\u003EPeople\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/activity/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EActivity\u003C/b\u003E\u003Csmall\u003ESee what members are posting\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/members/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMembers\u003C/b\u003E\u003Csmall\u003EFind people and make friends\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/pages/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M5 21V4h10l4 4v13z\"/\u003E\u003Cpath d=\"M15 4v4h4M8.5 12h7M8.5 16h5\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EPages\u003C/b\u003E\u003Csmall\u003EGroups, parties, NGOs and businesses\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/links/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3\"/\u003E\u003Cpath d=\"M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003ELink pages\u003C/b\u003E\u003Csmall\u003EOne page with all your links\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/talents/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"10\" cy=\"7.5\" r=\"3.5\"/\u003E\u003Cpath d=\"M3 20c.8-3.8 3.6-5.8 7-5.8 1 0 2 .2 2.9.5\"/\u003E\u003Cpath d=\"M17.5 12.5l1.2 2.7 2.9.3-2.2 1.9.7 2.9-2.6-1.5-2.5 1.5.6-2.9-2.2-1.9 2.9-.3z\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003ETalents\u003C/b\u003E\u003Csmall\u003EPeople for films, photos and stage\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/meetzy/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M8.5 15.5S3 12.2 3 8.3A2.9 2.9 0 0 1 8.5 7 2.9 2.9 0 0 1 14 8.3c0 3.9-5.5 7.2-5.5 7.2z\"/\u003E\u003Cpath d=\"M16.5 11.2a2.3 2.3 0 0 1 4.5 1c0 3.3-4.7 6.3-4.7 6.3s-1.7-1.1-3-2.7\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMeetzy\u003C/b\u003E\u003Csmall\u003EMeet people through short games\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003Csection class=\"avtp-sec avtp-sec--life-game\"\u003E\u003Ch3\u003ELife Game\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/medals/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"15\" r=\"5.5\"/\u003E\u003Cpath d=\"M8.5 10.5L5 3h5l2 4 2-4h5l-3.5 7.5\"/\u003E\u003Cpath d=\"M12 12.8l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMedals\u003C/b\u003E\u003Csmall\u003EDo quests and collect medals\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/voice/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EVoice\u003C/b\u003E\u003Csmall\u003EPolls, surveys and nominations\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/contests/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M7 4h10v6a5 5 0 0 1-10 0z\"/\u003E\u003Cpath d=\"M7 5H3.5c0 3 1.3 4.7 3.7 5M17 5h3.5c0 3-1.3 4.7-3.7 5M12 15v3M8 21h8M9.5 21c0-2 1-3 2.5-3s2.5 1 2.5 3\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EContests\u003C/b\u003E\u003Csmall\u003EEnter a contest or pick a winner\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/events/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/\u003E\u003Cpath d=\"M3 10h18M8 3v4M16 3v4\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EEvents\u003C/b\u003E\u003Csmall\u003EFind something to go to\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/theatre/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 4h16v6a8 8 0 0 1-16 0z\"/\u003E\u003Cpath d=\"M8.5 9h.01M15.5 9h.01\"/\u003E\u003Cpath d=\"M9 13c1.6 1.4 4.4 1.4 6 0\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003ETheatre\u003C/b\u003E\u003Csmall\u003EWatch stories scene by scene\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003Csection class=\"avtp-sec avtp-sec--market-and-help\"\u003E\u003Ch3\u003EMarket and help\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/listings/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 10v10h16V10\"/\u003E\u003Cpath d=\"M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z\"/\u003E\u003Cpath d=\"M10 20v-5h4v5\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMarket\u003C/b\u003E\u003Csmall\u003EBuy, sell and rent\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/needs/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M12 10.5S7.5 8 7.5 5.2A2.3 2.3 0 0 1 12 4.3a2.3 2.3 0 0 1 4.5.9C16.5 8 12 10.5 12 10.5z\"/\u003E\u003Cpath d=\"M3 14h4l3 1.5h3.5a1.5 1.5 0 0 1 0 3H10\"/\u003E\u003Cpath d=\"M14.5 17l4.5-2.5a1.5 1.5 0 0 1 1.5 2.6L14 21H7l-4-1.5\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003ENeeds\u003C/b\u003E\u003Csmall\u003EAsk for help or offer it\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/todo/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"4\" y=\"4\" width=\"16\" height=\"17\" rx=\"2\"/\u003E\u003Cpath d=\"M9 2.5h6v3H9zM8 11l1.5 1.5L12 10M8 16.5L9.5 18l2.5-2.5M14.5 11.5H17M14.5 17H17\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EMy projects\u003C/b\u003E\u003Csmall\u003EYour projects and to-do lists\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003Csection class=\"avtp-sec avtp-sec--astravita\"\u003E\u003Ch3\u003EAstraVita\u003C/h3\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/projects/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EProjects\u003C/b\u003E\u003Csmall\u003ESee what AstraVita is building\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/about/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EAbout\u003C/b\u003E\u003Csmall\u003EWhat AstraVita is\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/contact/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EContact\u003C/b\u003E\u003Csmall\u003EWrite to the team\u003C/small\u003E\u003C/span\u003E\u003C/a\u003E\u003Ca class=\"avtp-row\" href=\"https://astravita.pro/share/\"\u003E\u003Cspan class=\"avtp-ico\"\u003E\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M12 2l2.6 6.8L22 9.3l-5.6 4.6L18 21l-6-3.8L6 21l1.6-7.1L2 9.3l7.4-.5z\"/\u003E\u003C/svg\u003E\u003C/span\u003E\u003Cspan class=\"avtp-txt\"\u003E\u003Cb\u003EShare\u003C/b\u003E\u003C/span\u003E\u003C/a\u003E\u003C/section\u003E\u003C/div\u003E\u003C/div\u003E\u003C/div\u003E\u003C/details\u003E\u003Ca class=\"avtp-btn avtp-btn--ghost\" href=\"https://astravita.pro/wp-login.php\"\u003ELog in\u003C/a\u003E\u003Ca class=\"avtp-btn avtp-btn--gold avtp-btn--icon\" href=\"https://astravita.pro/wp-signup.php\"\u003E\u003Cimg src=\"https://astravita.pro/wp-content/plugins/astravita-id/assets/smart-id-icon.png\" alt=\"\" title=\"Smart-ID\" width=\"28\" height=\"28\"\u003EJoin\u003C/a\u003E\u003C/div\u003E\u003C/nav\u003E","back":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M19 12H5\"/\u003E\u003Cpath d=\"M11 6l-6 6 6 6\"/\u003E\u003C/svg\u003E","full":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M14 4h6v6\"/\u003E\u003Cpath d=\"M20 4l-9 9\"/\u003E\u003Cpath d=\"M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/\u003E\u003C/svg\u003E","search":{"open":"ctrl+k","start":"off","sections":[{"name":"People","rows":[{"title":"Activity","url":"https://astravita.pro/activity/","icon":"activity","about":"See what members are posting","keywords":"feed, posts, news, jaunumi, ieraksti","shortcut":""},{"title":"Members","url":"https://astravita.pro/members/","icon":"members","about":"Find people and make friends","keywords":"people, friends, users, biedri, cilvēki, draugi","shortcut":""},{"title":"Pages","url":"https://astravita.pro/pages/","icon":"pages","about":"Groups, parties, NGOs and businesses","keywords":"organisation, ngo, party, business, lapas, biedrība, partija, uzņēmums","shortcut":""},{"title":"Link pages","url":"https://astravita.pro/links/","icon":"links","about":"One page with all your links","keywords":"linktree, bio, saites","shortcut":""},{"title":"Talents","url":"https://astravita.pro/talents/","icon":"talents","about":"People for films, photos and stage","keywords":"casting, actors, models, talanti, aktieri, modeļi","shortcut":""},{"title":"Meetzy","url":"https://astravita.pro/meetzy/","icon":"meetzy","about":"Meet people through short games","keywords":"dating, games, meet, iepazīšanās, spēles, randiņi","shortcut":""}]},{"name":"Life Game","rows":[{"title":"Medals","url":"https://astravita.pro/medals/","icon":"medals","about":"Do quests and collect medals","keywords":"quests, achievements, awards, medaļas, uzdevumi","shortcut":""},{"title":"Voice","url":"https://astravita.pro/voice/","icon":"votes","about":"Polls, surveys and nominations","keywords":"voice, balss, polls, surveys, nominations, balsojumi, aptaujas, balsot","shortcut":""},{"title":"Contests","url":"https://astravita.pro/contests/","icon":"contests","about":"Enter a contest or pick a winner","keywords":"competition, prizes, konkursi, sacensības","shortcut":""},{"title":"Events","url":"https://astravita.pro/events/","icon":"events","about":"Find something to go to","keywords":"calendar, concerts, tickets, pasākumi, koncerti, biļetes","shortcut":""},{"title":"Theatre","url":"https://astravita.pro/theatre/","icon":"theatre","about":"Watch stories scene by scene","keywords":"stories, watch, teātris, stāsti","shortcut":""}]},{"name":"Market and help","rows":[{"title":"Market","url":"https://astravita.pro/listings/","icon":"market","about":"Buy, sell and rent","keywords":"classifieds, ads, buy, sell, rent, sludinājumi, tirgus, pirkt, pārdot, īre","shortcut":""},{"title":"Needs","url":"https://astravita.pro/needs/","icon":"needs","about":"Ask for help or offer it","keywords":"help, hero, support, volunteer, palīdzība, vajadzības, atbalsts","shortcut":""},{"title":"My projects","url":"https://astravita.pro/todo/","icon":"todo","about":"Your projects and to-do lists","keywords":"tasks, to-do, my projects, uzdevumi, darbi, mani projekti","shortcut":""}]},{"name":"AstraVita","rows":[{"title":"Projects","url":"https://astravita.pro/projects/","icon":"projects","about":"See what AstraVita is building","keywords":"ideas, build, projekti, idejas","shortcut":""},{"title":"About","url":"https://astravita.pro/about/","icon":"about","about":"What AstraVita is","keywords":"info, who we are, par mums","shortcut":""},{"title":"Contact","url":"https://astravita.pro/contact/","icon":"contact","about":"Write to the team","keywords":"email, write, help, kontakti, rakstīt, palīdzība","shortcut":""},{"title":"Share","url":"https://astravita.pro/share/","icon":"star","about":"","keywords":"","shortcut":""}]},{"name":"You","rows":[{"title":"Log in","url":"https://astravita.pro/wp-login.php","icon":"members","about":"","keywords":"sign in, smart-id, ieiet, pieslēgties","shortcut":""},{"title":"Join AstraVita","url":"https://astravita.pro/wp-signup.php","icon":"join","about":"","keywords":"register, new account, reģistrēties","shortcut":""}]},{"name":"This page","rows":[{"title":"Copy the link to this page","url":"#copy","icon":"copy","about":"","keywords":"url, address, share, kopēt, saite, dalīties","shortcut":""}]}],"icons":{"search":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"11\" cy=\"11\" r=\"7\"/\u003E\u003Cpath d=\"M20 20l-4-4\"/\u003E\u003C/svg\u003E","close":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M6 6l12 12M18 6L6 18\"/\u003E\u003C/svg\u003E","page":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M6 3h8l4 4v14H6z\"/\u003E\u003Cpath d=\"M14 3v4h4M9 12h6M9 16h6\"/\u003E\u003C/svg\u003E","groups":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/\u003E\u003Ccircle cx=\"12\" cy=\"10\" r=\"3\"/\u003E\u003Cpath d=\"M7 18c.9-2.2 2.8-3.4 5-3.4s4.1 1.2 5 3.4\"/\u003E\u003C/svg\u003E","members":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"9\" cy=\"8\" r=\"3.5\"/\u003E\u003Cpath d=\"M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5\"/\u003E\u003Ccircle cx=\"17\" cy=\"9\" r=\"2.5\"/\u003E\u003Cpath d=\"M17 14c2.4 0 4 1.5 4.5 4\"/\u003E\u003C/svg\u003E","activity":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 12h4l3-8 4 16 3-8h4\"/\u003E\u003C/svg\u003E","pages":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M5 21V4h10l4 4v13z\"/\u003E\u003Cpath d=\"M15 4v4h4M8.5 12h7M8.5 16h5\"/\u003E\u003C/svg\u003E","links":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3\"/\u003E\u003Cpath d=\"M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3\"/\u003E\u003C/svg\u003E","talents":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"10\" cy=\"7.5\" r=\"3.5\"/\u003E\u003Cpath d=\"M3 20c.8-3.8 3.6-5.8 7-5.8 1 0 2 .2 2.9.5\"/\u003E\u003Cpath d=\"M17.5 12.5l1.2 2.7 2.9.3-2.2 1.9.7 2.9-2.6-1.5-2.5 1.5.6-2.9-2.2-1.9 2.9-.3z\"/\u003E\u003C/svg\u003E","meetzy":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M8.5 15.5S3 12.2 3 8.3A2.9 2.9 0 0 1 8.5 7 2.9 2.9 0 0 1 14 8.3c0 3.9-5.5 7.2-5.5 7.2z\"/\u003E\u003Cpath d=\"M16.5 11.2a2.3 2.3 0 0 1 4.5 1c0 3.3-4.7 6.3-4.7 6.3s-1.7-1.1-3-2.7\"/\u003E\u003C/svg\u003E","medals":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"15\" r=\"5.5\"/\u003E\u003Cpath d=\"M8.5 10.5L5 3h5l2 4 2-4h5l-3.5 7.5\"/\u003E\u003Cpath d=\"M12 12.8l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z\"/\u003E\u003C/svg\u003E","votes":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 11h16v9H4z\"/\u003E\u003Cpath d=\"M8 11l3-7 5 2-2 5\"/\u003E\u003C/svg\u003E","contests":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M7 4h10v6a5 5 0 0 1-10 0z\"/\u003E\u003Cpath d=\"M7 5H3.5c0 3 1.3 4.7 3.7 5M17 5h3.5c0 3-1.3 4.7-3.7 5M12 15v3M8 21h8M9.5 21c0-2 1-3 2.5-3s2.5 1 2.5 3\"/\u003E\u003C/svg\u003E","events":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/\u003E\u003Cpath d=\"M3 10h18M8 3v4M16 3v4\"/\u003E\u003C/svg\u003E","theatre":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 4h16v6a8 8 0 0 1-16 0z\"/\u003E\u003Cpath d=\"M8.5 9h.01M15.5 9h.01\"/\u003E\u003Cpath d=\"M9 13c1.6 1.4 4.4 1.4 6 0\"/\u003E\u003C/svg\u003E","market":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M4 10v10h16V10\"/\u003E\u003Cpath d=\"M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z\"/\u003E\u003Cpath d=\"M10 20v-5h4v5\"/\u003E\u003C/svg\u003E","needs":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M12 10.5S7.5 8 7.5 5.2A2.3 2.3 0 0 1 12 4.3a2.3 2.3 0 0 1 4.5.9C16.5 8 12 10.5 12 10.5z\"/\u003E\u003Cpath d=\"M3 14h4l3 1.5h3.5a1.5 1.5 0 0 1 0 3H10\"/\u003E\u003Cpath d=\"M14.5 17l4.5-2.5a1.5 1.5 0 0 1 1.5 2.6L14 21H7l-4-1.5\"/\u003E\u003C/svg\u003E","todo":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"4\" y=\"4\" width=\"16\" height=\"17\" rx=\"2\"/\u003E\u003Cpath d=\"M9 2.5h6v3H9zM8 11l1.5 1.5L12 10M8 16.5L9.5 18l2.5-2.5M14.5 11.5H17M14.5 17H17\"/\u003E\u003C/svg\u003E","projects":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/\u003E\u003C/svg\u003E","about":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Ccircle cx=\"12\" cy=\"12\" r=\"9\"/\u003E\u003Cpath d=\"M12 11v5M12 8h.01\"/\u003E\u003C/svg\u003E","contact":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/\u003E\u003Cpath d=\"M3 7l9 7 9-7\"/\u003E\u003C/svg\u003E","star":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M12 2l2.6 6.8L22 9.3l-5.6 4.6L18 21l-6-3.8L6 21l1.6-7.1L2 9.3l7.4-.5z\"/\u003E\u003C/svg\u003E","join":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Cpath d=\"M12 20s-8-4.9-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.1 12 20 12 20z\"/\u003E\u003C/svg\u003E","copy":"\u003Csvg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"\u003E\u003Crect x=\"8\" y=\"8\" width=\"12\" height=\"12\" rx=\"2\"/\u003E\u003Cpath d=\"M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3\"/\u003E\u003C/svg\u003E"},"rest":"https://astravita.pro/wp-json/avtp/v1/search","nonce":"","all":"https://astravita.pro/"}});
