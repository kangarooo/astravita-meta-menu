"""
The menu: slides in, every link once, the bell, friend requests, the card in the corner.
python3 tests/menu.py "<wp-cli>" http://127.0.0.1:8899   — only on a throw-away site with BuddyPress and members anna, peter and third (password = name).
"""
import re, subprocess, sys
from playwright.sync_api import sync_playwright
WP, U = sys.argv[1], sys.argv[2].rstrip('/'); bad = []
def ok(what, cond, got=''):
    print('ok  ' if cond else 'FAIL', what, '' if cond else repr(got)[:600]); bad.append(what) if not cond else None
def wp(c): return subprocess.run([WP, 'eval', c], capture_output=True, text=True).stdout.strip()
id_ = lambda n: int(wp(f'echo get_user_by("login","{n}")->ID;')); A, P, T = map(id_, ('anna', 'peter', 'third'))
wp(f'global $wpdb; $wpdb->query("DELETE FROM ".buddypress()->notifications->table_name." WHERE user_id={A}"); wp_cache_flush(); delete_transient("avtp_news"); foreach([{P},{T}] as $f) if(friends_check_friendship({A},$f)) friends_remove_friend({A},$f);')
with sync_playwright() as p:
    b = p.chromium.launch()
    def who(u=None, w=1500, h=900):
        c = b.new_context(viewport={'width': w, 'height': h}, user_agent='Mozilla/5.0 (X11; Linux x86_64) Chrome/140 Safari/537.36'); c.add_init_script("localStorage.setItem('astravita-look-demo','1');localStorage.setItem('avs-intro','1')"); g = c.new_page()
        if u: g.goto(U + '/wp-login.php'); g.fill('#user_login', u); g.fill('#user_pass', u); g.click('#wp-submit'); g.wait_for_load_state('load'); g.evaluate("sessionStorage.removeItem('avtpHello')")
        return g
    wide = lambda g: g.locator('.avtp-rail--left').bounding_box()['width']
    g = who('anna'); g.goto(U + '/needs/'); g.wait_for_timeout(700); ok('open at the first page', wide(g) == 276, wide(g)); x = g.locator('.frame-main').bounding_box()['x']
    g.mouse.move(800, 600); g.wait_for_timeout(3000); ok('slides in by itself', wide(g) == 64, wide(g)); ok('and the page does not move', g.locator('.frame-main').bounding_box()['x'] == x)
    g.goto(U + '/members/'); g.wait_for_timeout(600); ok('stays in on the next page', wide(g) == 64, wide(g))
    g.hover('.avtp-rail--left .avtp-place >> nth=3'); g.wait_for_timeout(800); ok('comes out under the mouse', wide(g) == 276, wide(g)); g.mouse.move(800, 600); g.wait_for_timeout(700); ok('and goes back', wide(g) == 64)
    g.hover('.avtp-rail--left .avtp-place >> nth=3'); g.wait_for_timeout(600); g.locator('.avtp-rail--left .avtp-pin').click(); g.reload(); g.wait_for_timeout(600); ok('the pin keeps it open', wide(g) == 276); g.locator('.avtp-rail--left .avtp-pin').click(); g.mouse.move(800, 600); g.wait_for_timeout(700); ok('until it is pressed again', wide(g) == 64)
    links = g.evaluate("""() => { const seen = [...document.querySelectorAll('#avtp-bar a, .frame-side a')].filter((a) => !a.closest('dialog') && (a.checkVisibility ? a.checkVisibility() : a.offsetParent)).map((a) => a.href.split('#')[0]); return seen.filter((h, i) => seen.indexOf(h) !== i); }""")
    ok('no link twice on a wide screen', not links, links); ok('no grey WordPress bar', g.locator('#wpadminbar').count() == 0); ok('no menu grid beside the places', not g.locator('.avtp-apps').is_visible())
    g.locator('.avtp-account summary').click(); t = g.inner_text('.avtp-account .avtp-menu'); ok('account: screen settings once', t.count('Full screen') == 1 and t.count('Deep thinking') == 1 and 'Log out' in t, t); ok('no admin link for a member', 'Site admin' not in t or wp(f'echo user_can({A},"edit_posts")?1:0;') == '1', t)
    k = who('boss'); k.goto(U + '/needs/'); k.locator('.avtp-account summary').click(); t = k.inner_text('.avtp-account .avtp-menu'); ok('an admin has admin pages and Edit there', 'Site admin' in t and 'Edit this page' in t, t)
    # The bell
    wp(f'friends_add_friend({P},{A}); friends_add_friend({T},{A}); bp_notifications_add_notification(["user_id"=>{A},"item_id"=>1,"secondary_item_id"=>{P},"component_name"=>"messages","component_action"=>"new_message"]);')
    g.reload(); g.wait_for_timeout(500); n = lambda: g.locator('[data-avtp-count=notifications]').inner_text() if g.locator('[data-avtp-count=notifications]').is_visible() else '0'; ok('two in the bell, messages are not', n() == '2', n())
    g.locator('[data-avtp-panel=notifications]>a').click(); g.wait_for_selector('.avtp-ask'); t = g.inner_text('[data-avtp-panel=notifications]'); ok('asks for friendship with faces', t.count('Confirm') == 2 and 'New' in t and g.locator('.avtp-face>img').count() == 2, t); ok('nothing to mark: requests wait for an answer', not g.locator('[data-avtp-read]').is_visible())
    f = int(wp(f'echo BP_Friends_Friendship::get_friendship_id({P},{A});')); call = "([i,y])=>fetch(AVTP.api+'friend',{method:'POST',headers:{'X-WP-Nonce':AVTP.nonce,'Content-Type':'application/json'},body:JSON.stringify({id:i,yes:y})}).then(r=>r.status)"
    o = who('peter'); o.goto(U + '/needs/'); ok('the one who asked cannot answer', o.evaluate(call, [f, True]) == 404 and wp(f'echo friends_check_friendship_status({P},{A});') == 'pending')
    g.locator('.avtp-ask button', has_text='Confirm').last.click(); g.wait_for_timeout(900); g.locator('.avtp-ask button', has_text='Delete').first.click(); g.wait_for_timeout(900); s = sorted([wp(f'echo friends_check_friendship_status({A},{P});'), wp(f'echo friends_check_friendship_status({A},{T});')]); ok('one friend, one deleted', s == ['is_friend', 'not_friends'], s); ok('the number goes down', n() == '0', n())
    wp(f'bp_notifications_add_notification(["user_id"=>{A},"item_id"=>{P},"secondary_item_id"=>1,"component_name"=>"friends","component_action"=>"friendship_accepted"]);')
    g.evaluate("document.querySelectorAll('.avtp-live.is-open>a').forEach(a=>a.click())"); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_selector('.avtp-pop', timeout=8000); t = g.inner_text('.avtp-pop'); ok('a new one pops out in the corner', 'accepted' in t, t); g.locator('.avtp-pop button').click(); ok('and closes', g.locator('.avtp-pop').count() == 0)
    g.locator('[data-avtp-panel=notifications]>a').click(); g.wait_for_selector('.avtp-item.is-unread'); g.locator('[data-avtp-read]').click(); g.wait_for_timeout(800); t = g.inner_text('[data-avtp-panel=notifications]'); ok('all read: under Earlier', 'Earlier' in t and n() == '0' and g.locator('[data-avtp-panel=notifications] .is-unread').count() == 0, t)
    g.locator('[data-avtp-only="1"]').click(); ok('Unread: nothing left', 'seen everything' in g.inner_text('[data-avtp-panel=notifications]'))
    # Places
    wp('wp_insert_post(["post_type"=>"avne_need","post_status"=>"publish","post_title"=>"T menu","post_author"=>1]); delete_transient("avtp_news");'); g.goto(U + '/members/'); g.evaluate("localStorage.removeItem('avtpSeen')"); g.reload(); g.wait_for_timeout(2500); m = g.locator('[data-avtp-icon=needs]'); ok('a place says how many are new', 'new' in m.inner_text(), m.inner_text())
    g.goto(U + '/needs/'); g.goto(U + '/members/'); g.wait_for_timeout(2500); ok('until you open it', ' new' not in g.locator('[data-avtp-icon=needs]').inner_text(), g.locator('[data-avtp-icon=needs]').inner_text())
    wp('foreach(get_posts(["post_type"=>"avne_need","title"=>"T menu","numberposts"=>-1]) as $x) wp_delete_post($x->ID,true); delete_transient("avtp_news");')
    i = who(); i.goto(U + '/needs/?utm_source=copy'); i.wait_for_timeout(400); ok('a shared link: the page first', wide(i) == 64, wide(i))
    v = who(); ok('not for visitors', v.goto(U + '/wp-json/avtp/v1/news').status == 401 and v.goto(U + '/wp-json/avtp/v1/panel/notifications').status == 401)
    for w, h in ((390, 844), (900, 800), (1150, 760)):
        m = who('anna', w, h); m.goto(U + '/members/'); m.wait_for_timeout(600); ok(f'{w}: nothing sticks out', m.evaluate('document.documentElement.scrollWidth<=innerWidth')); ok(f'{w}: a way to every place', m.locator('.avtp-rail--left').is_visible() or m.locator('.avtp-apps summary').is_visible() or m.locator('.avtp-foot [data-avtp-grid]').is_visible())
    g = who('anna'); g.goto(U + '/needs/'); a = g.locator('.avtp-rail--left .avtp-place').last; ok('the last place: About AstraVita', 'About AstraVita' in a.inner_text()); a.click(); g.wait_for_load_state('load'); ok('it opens the front page', g.locator('.hero').count() == 1 and g.locator('.avtp-rail--left [aria-current]').inner_text().strip().startswith('About'), g.url); g.locator('#avtp-bar a').first.click(); g.wait_for_load_state('load'); ok('and the logo leads back to the feed', g.url.endswith('/activity/'), g.url)
    q = who('anna', 390, 844); q.goto(U + '/needs/'); q.locator('.avtp-foot [data-avtp-grid]').click(); q.wait_for_timeout(500); ok('phone: in the menu too, once', q.locator('.avtp-links .avtp-row', has_text='About').evaluate_all('e=>e.map(x=>x.search)') == ['?welcome'], q.locator('.avtp-links').inner_text())
    # A member who gets the page of a visitor from a cache
    c = who('anna'); c.goto(U + '/needs/'); vis = who(); vis.goto(U + '/needs/'); html = vis.content(); asks = []; vis.on('request', lambda r: asks.append(r.url) if 'avtp_who' in r.url else None); vis.reload(); vis.wait_for_timeout(600); ok('a visitor is never asked', not asks, asks)
    page = [0]
    def stale(route):
        page[0] += 1; route.fulfill(body=html, content_type='text/html') if page[0] == 1 else route.continue_()
    c.route(re.compile(r'/needs/'), stale); c.goto(U + '/needs/'); c.wait_for_timeout(2500); ok('the right page comes by itself, with a clean address', c.locator('.avtp-account').count() == 1 and c.url == U + '/needs/' and page[0] == 2, (c.url, page))
    c.context.clear_cookies(); c.unroute(re.compile(r'/needs/')); c.goto(U + '/needs/'); c.wait_for_timeout(900); ok('really logged out: stays a visitor', c.locator('.avtp-account').count() == 0 and c.evaluate('localStorage.avtpMember') is None)
    # Settings are mine: Members does not light up. And the list follows the mouse.
    g = who('anna', 1440, 480); on = lambda: g.evaluate("[...document.querySelectorAll('.avtp-rail--left [aria-current]')].map(a=>a.textContent.trim())")
    g.goto(U + '/anna/settings/'); ok('my settings: Members is not lit', not any('Members' in x for x in on()), on()); g.goto(U + '/peter/'); ok('another person: Members is lit', any('Members' in x for x in on()), on())
    g.goto(U + '/needs/'); g.wait_for_timeout(400); top = lambda: g.evaluate("[...document.querySelectorAll('.avtp-rail--left, .avtp-rail--left *')].reduce((m,e)=>Math.max(m,e.scrollTop),0)")
    g.mouse.move(30, 100); g.wait_for_timeout(900); a = top(); [g.mouse.move(30, y) or g.wait_for_timeout(40) for y in range(100, 470, 20)]; g.wait_for_timeout(900); b_ = top(); [g.mouse.move(30, y) or g.wait_for_timeout(40) for y in range(460, 70, -20)]; g.wait_for_timeout(900); ok('the list slides with the mouse, down and up', b_ > a + 40 and top() < 20, (a, b_, top()))
print('\nFAILED: ' + ', '.join(bad) if bad else '\nall ok')
