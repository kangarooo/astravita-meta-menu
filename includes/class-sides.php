<?php
defined( 'ABSPATH' ) || exit;

/**
 * The other parts of the menu, each with one job:
 *
 * - top bar: search, people, messages, notifications, account (AVTP_Bar);
 * - left side: places, by section. Wide screens, main site; visitors have it on every page but the front page;
 * - right side: "Today": what to tick, and friends who are online;
 * - phones: a bar at the bottom instead of the two sides;
 * - the star (Auseklis): eight rays, eight things to start.
 *
 * - hidden menus: the page has the whole screen, a small sign says how to get the menu (assets/deep.js);
 * - deep thinking: the menu and the page one thing at a time, moved with the arrows.
 *
 * All of it is drawn inside #avtp-bar, so a theme that sets the --avtp-… colours there colours everything.
 * Everything stands in one place only. On a wide screen the places are on the left, so the menu grid is not shown; what
 * a member can make is behind the star; how the screen looks is in the account menu.
 *
 * Nothing about it is stored in the database: pinned or hidden sides are remembered by the browser.
 *
 * Other plugins:
 * - filter astravita_today( $sections, $user ): array( id, title, rows, count, empty, more ), a row is
 *   array( title, text, url, image, check => array( url, key, on ) ). A tick is POSTed as { key: true|false }.
 * - filter avtp_share( null ): array( url, invite, title, embed ) of the page shown, see AstraVita Spread.
 * - filter avtp_wheel( $list ): key => array( label, url, icon, rank, guest ). 'guest': works without an account.
 */
final class AVTP_Sides {

	const RAYS = 8;

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'rest' ) );
		add_filter( 'language_attributes', array( __CLASS__, 'attribute' ) );
		add_action( 'wp_head', array( __CLASS__, 'early' ), 1 );
	}

	/** The left side, the same for everybody, on the main site. Visitors: not on the front page, which is for getting to know AstraVita. */
	public static function places(): bool {
		return did_action( 'wp' ) && is_main_site() && ( is_user_logged_in() || ! is_front_page() ) && AVTP_Bar::active() && ! AVTP_Embed::framed() && ! AVTP_Bar::is_kid() && (bool) apply_filters( 'avtp_show_sides', true );
	}

	/** The links of the left side, by section, as they are shown there. */
	private static function left( array $items ): array {
		$all = AVTP_Bar::sections( $items );
		foreach ( $all as $name => $rows ) {
			// Everything is here, because the grid menu is not shown beside this side. The logo leads home; the end of the page has contact and the rest.
			$all[ $name ] = array_filter( $rows, static fn( $i ) => ! in_array( $i['icon'], array( 'home', 'about', 'contact', 'check' ), true ) && ! in_array( (string) $i['url'], array( '', '#' ), true ) );
		}
		return array_filter( $all );
	}

	/** Addresses that stand in the left side of this page, so a theme does not say them once more. */
	public static function left_urls(): array {
		if ( ! self::places() ) {
			return array();
		}
		$invite = self::may() ? (string) ( apply_filters( 'avtp_wheel', array() )['invite']['url'] ?? '' ) : ''; // Behind the star and in Share.
		return array_merge( array_column( array_merge( array(), ...array_values( self::left( AVTP_Bar::items() ) ) ), 'url' ), array_filter( array( $invite ) ) );
	}

	/** The right side, "Today": only for members. */
	public static function may(): bool {
		return is_user_logged_in() && self::places();
	}

	/** Said in the HTML itself, so the page does not jump when the menu appears. */
	public static function attribute( $text ) {
		if ( is_admin() || ! did_action( 'wp' ) || ! AVTP_Bar::active() || AVTP_Embed::framed() || AVTP_Bar::is_kid() ) {
			return $text;
		}
		return $text . ' data-avtp-foot' . ( self::places() ? ' data-avtp-sides' . ( self::may() ? '' : ' data-avtp-guest' ) : '' );
	}

	public static function early(): void {
		if ( ! AVTP_Bar::active() || AVTP_Embed::framed() ) {
			return;
		}
		// The look chosen on the main site, on a site with another theme. Hidden menus stay hidden in this tab.
		echo "<script>(function(d){try{if(!d.dataset.look){var c=document.cookie,m=/(?:^|; )astravita_look=([a-z]+)/.exec(c)||/(?:^|; )astravita_look_from=([a-z]+)/.exec(c);if(m)d.dataset.look=m[1]}" . ( AVTP_Bar::is_kid() ? '' : "var s=sessionStorage;if(s.avtpFocus==='1')d.setAttribute('data-avtp-focus','');if(s.avtpDeep==='page')d.setAttribute('data-avtp-deep','')" ) . "}catch(e){}})(document.documentElement)</script>\n";
		if ( self::places() ) { // The side stands open at the first page of a visit, then slides in (bar.js). The pin keeps it open. A visitor who comes by an invitation or a shared link sees the page first.
			echo "<script>try{var d=document.documentElement,l=localStorage;if(l.avtpSides==='off')d.removeAttribute('data-avtp-sides');else{if(l.avtpPin==='1')d.setAttribute('data-avtp-left','');else if(d.hasAttribute('data-avtp-guest')&&location.search)sessionStorage.avtpHello='1';else if(sessionStorage.avtpHello!=='1'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)d.setAttribute('data-avtp-hello','');if(l.avtpRight==='1'&&!d.hasAttribute('data-avtp-guest'))d.setAttribute('data-avtp-right','')}}catch(e){}</script>\n";
		}
	}

	/* ------------------------------------------------------------- today */

	public static function rest(): void {
		register_rest_route(
			'avtp/v1',
			'/today',
			array(
				'methods'             => 'GET',
				'permission_callback' => static fn() => is_user_logged_in() && ! AVTP_Bar::is_kid(),
				'callback'            => static function () {
					$user = get_current_user_id();
					$list = array_values( array_filter( (array) apply_filters( 'astravita_today', array(), $user ), 'is_array' ) );
					$list = array_merge( $list, self::friends( $user ) );
					$out  = rest_ensure_response( array( 'sections' => $list, 'count' => array_sum( array_column( $list, 'count' ) ) ) );
					$out->header( 'Cache-Control', 'no-store' );
					return $out;
				},
			)
		);
	}

	private static function friends( int $user ): array {
		if ( ! function_exists( 'bp_is_active' ) || ! bp_is_active( 'friends' ) || ! function_exists( 'bp_core_get_users' ) || ! friends_get_total_friend_count( $user ) ) {
			return array();
		}
		$rows  = array();
		$found = bp_core_get_users( array( 'type' => 'online', 'user_id' => $user, 'per_page' => 8, 'populate_extras' => false ) );
		foreach ( (array) ( $found['users'] ?? array() ) as $friend ) {
			$rows[] = array( 'title' => AVTP_Bar::plain( (string) bp_core_get_user_displayname( $friend->ID ) ), 'text' => '', 'url' => esc_url_raw( AVTP_Bar::profile_url( (int) $friend->ID ) ), 'image' => esc_url_raw( (string) get_avatar_url( $friend->ID, array( 'size' => 96 ) ) ) );
		}
		return array( array( 'id' => 'friends', 'title' => 'Friends online', 'rows' => $rows, 'count' => 0, 'empty' => 'None of your friends is here now.' ) );
	}

	/* -------------------------------------------------------------- star */

	/** The sign of Auseklis, the morning star: eight rays. */
	private static function star(): string {
		$rays = '';
		for ( $i = 0; $i < 8; $i++ ) {
			$rays .= '<path d="M12 12L9.900 7.700 12 1.200l2.100 6.500z" transform="rotate(' . 45 * $i . ' 12 12)"/>';
		}
		return '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">' . $rays . '</svg>';
	}

	public static function star_button(): void {
		echo '<button type="button" class="avtp-round avtp-star" data-avtp-star title="Start something" aria-label="Start something" aria-haspopup="dialog">' . self::star() . '</button>'; // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
	}

	/** What the share button of this page shares, or null. */
	private static function shared() {
		static $page = false;
		if ( false === $page ) {
			$page = apply_filters( 'avtp_share', null );
		}
		return $page;
	}

	/** One place to share from, on every page. AstraVita Spread says what is shared and opens its box. */
	public static function share_button(): void {
		$page = self::shared();
		if ( is_array( $page ) && ! empty( $page['title'] ) ) {
			echo '<span class="avtp-share" data-avsp="' . esc_attr( (string) wp_json_encode( $page ) ) . '"><button type="button" class="avtp-round" data-avsp-open="' . ( empty( $page['url'] ) ? 'invite' : 'share' ) . '" title="Share or invite" aria-label="Share or invite" aria-haspopup="dialog">' . AVTP_Bar::icon( 'share' ) . '<b>Share<span> or invite</span></b></button></span>'; // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
		}
	}

	/** Between a phone and a wide screen there is no room for the side: its panel opens from here. */
	public static function today_button(): void {
		if ( self::may() ) {
			echo '<button type="button" class="avtp-round avtp-todaybtn" data-avtp-today title="Today" aria-label="Today" aria-expanded="false" aria-controls="avtp-today">' . AVTP_Bar::icon( 'today' ) . '<span class="avtp-badge" data-avtp-open hidden></span></button>'; // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
		}
	}

	/** Eight things to start. Places of the network fill the rays that no plugin takes. */
	private static function rays( array $items ): array {
		$in   = is_user_logged_in();
		$list = array();
		foreach ( (array) apply_filters( 'avtp_wheel', array() ) as $key => $i ) {
			if ( ! empty( $i['label'] ) && ! empty( $i['url'] ) ) {
				$list[ $key ] = $i + array( 'icon' => 'star', 'rank' => 80, 'guest' => false );
			}
		}
		foreach ( AVTP_Bar::create_items( $items ) as $n => $i ) {
			if ( ! in_array( $i['icon'], array_column( $list, 'icon' ), true ) ) {
				$list[] = $i + array( 'rank' => 'post' === $i['icon'] ? 50 : 70 + $n, 'guest' => false );
			}
		}
		uasort( $list, static fn( $a, $b ) => $a['rank'] <=> $b['rank'] );
		$list = array_slice( array_values( $list ), 0, self::RAYS );
		$flat = array_merge( array(), ...array_values( AVTP_Bar::sections( $items ) ) );
		foreach ( AVTP_Bar::TAB_ORDER as $icon ) {
			foreach ( $flat as $i ) {
				if ( count( $list ) < self::RAYS && $icon === $i['icon'] && ! in_array( $icon, array_column( $list, 'icon' ), true ) ) {
					$list[] = array( 'label' => $i['label'], 'url' => $i['url'], 'icon' => $icon, 'guest' => true );
				}
			}
		}
		foreach ( $list as $n => $i ) {
			if ( ! $in && empty( $i['guest'] ) ) {
				$list[ $n ]['url'] = add_query_arg( 'redirect_to', rawurlencode( $i['url'] ), get_site_url( AVTP_Bar::main_id(), 'wp-login.php', 'login' ) );
			}
		}
		return $list;
	}

	private static function wheel( array $items ): string {
		$rays = self::rays( $items );
		$n    = max( 1, count( $rays ) );
		$out  = '';
		foreach ( $rays as $k => $i ) {
			$a    = 2 * M_PI * $k / $n;
			$out .= sprintf( '<a href="%s" style="--r:%sdeg;--x:%s;--y:%s"><i aria-hidden="true"></i><span>%s<b>%s</b></span></a>', esc_url( $i['url'] ), round( 360 * $k / $n, 1 ), round( sin( $a ), 3 ), round( -cos( $a ), 3 ), AVTP_Bar::icon( (string) $i['icon'] ), esc_html( $i['label'] ) );
		}
		return '<dialog class="avtp-wheel" id="avtp-wheel" aria-label="Start something"><div class="avtp-rays">' . $out . '<button type="button" class="avtp-round" data-avtp-close aria-label="Close">' . AVTP_Bar::icon( 'plus' ) . '</button></div></dialog>';
	}

	/* ------------------------------------------------------------ render */

	public static function render( array $items ): void {
		$in  = self::may();
		$out = self::wheel( $items );
		$all = AVTP_Bar::sections( $items );
		if ( self::places() ) {
			$out .= '<div class="avtp-rail avtp-rail--left" role="group" aria-label="Places"><div class="avtp-scroll">';
			$n    = 0;
			$left = self::left( $items );
			$last = $left['AstraVita'] ?? array(); // Stands with "About AstraVita", at the end.
			unset( $left['AstraVita'] );
			foreach ( $left as $name => $rows ) {
				$out .= '<div class="avtp-part avtp-sec--' . esc_attr( sanitize_title( $name ) ) . '" role="group" aria-label="' . esc_attr( $name ) . '">';
				foreach ( $rows as $i ) {
					$out .= self::place( $i, $n++ );
				}
				$out .= '</div>';
			}
			$here = is_front_page();
			$out .= '<div class="avtp-part avtp-sec--about" role="group" aria-label="AstraVita">';
			foreach ( $last as $i ) {
				$out .= self::place( $i, $n++ );
			}
			$out .= '<a class="avtp-place" style="--i:' . $n . '" data-avtp-icon="info" href="' . esc_url( AVTP_Bar::welcome() ) . '"' . ( $here ? ' aria-current="page"' : '' ) . '><i class="avtp-tile">' . AVTP_Bar::icon( 'info' ) . '</i><span><b>About AstraVita</b><small>Front page and how to begin</small></span></a></div>';
			$out .= '</div>' . self::pin( 'avtpPin', 'Keep this menu open' ) . '</div>';
		}
		if ( $in ) {
			$out   .= '<div class="avtp-rail avtp-rail--right" role="group" aria-label="Today"><button type="button" class="avtp-place" data-avtp-today aria-expanded="false" aria-controls="avtp-today">' . AVTP_Bar::icon( 'today' ) . '<span>Today</span><span class="avtp-badge" data-avtp-open hidden></span></button>';
			$out   .= '<div class="avtp-online" data-avtp-online></div></div>';
			$out   .= '<div class="avtp-today" id="avtp-today" role="region" aria-label="Today" hidden><header><h2>Today</h2>' . self::pin( 'avtpRight', 'Keep Today open' ) . '<button type="button" class="avtp-round" data-avtp-close aria-label="Close">' . AVTP_Bar::icon( 'plus' ) . '</button></header><div class="avtp-list" aria-live="polite"></div></div>';
		}

		// Phones.
		$foot = array();
		$flat = array_merge( array(), ...array_values( $all ) );
		foreach ( $in ? array( 'activity', 'members', 'groups', 'market' ) : array( 'home', 'members', 'activity', 'market' ) as $icon ) {
			foreach ( $flat as $i ) {
				if ( $icon === $i['icon'] && count( $foot ) < 2 && ! isset( $foot[ $icon ] ) ) { // Two places, so the star stays in the middle.
					$foot[ $icon ] = '<a href="' . esc_url( $i['url'] ) . '"' . ( AVTP_Bar::is_current( (string) $i['url'], 'home' === $icon ) ? ' aria-current="page"' : '' ) . '>' . AVTP_Bar::icon( $icon ) . '<span>' . esc_html( $i['label'] ) . '</span></a>';
				}
			}
		}
		$out .= '<div class="avtp-foot" role="group" aria-label="Quick menu">' . implode( '', $foot ) . '<button type="button" class="avtp-star" data-avtp-star aria-label="Start something" aria-haspopup="dialog">' . self::star() . '</button>';
		$out .= $in ? '<button type="button" data-avtp-today aria-expanded="false" aria-controls="avtp-today">' . AVTP_Bar::icon( 'today' ) . '<span>Today</span><span class="avtp-badge" data-avtp-open hidden></span></button>'
			: '<a href="' . esc_url( is_multisite() ? network_site_url( 'wp-signup.php' ) : wp_registration_url() ) . '">' . AVTP_Bar::icon( 'join' ) . '<span>Join</span></a>';
		$out .= '<button type="button" data-avtp-grid>' . AVTP_Bar::icon( 'grid' ) . '<span>Menu</span></button></div>';
		echo $out; // phpcs:ignore WordPress.Security.EscapeOutput -- built from escaped parts.
	}

	/** One line of the left side. */
	private static function place( array $i, int $n ): string {
		$url = (string) $i['url'];
		return '<a class="avtp-place" style="--i:' . $n . '" data-avtp-icon="' . esc_attr( $i['icon'] ) . '" href="' . esc_url( $url ) . '"' . ( AVTP_Bar::is_current( $url, false ) ? ' aria-current="page"' : '' ) . '><i class="avtp-tile">' . AVTP_Bar::icon( (string) $i['icon'] ) . '<em class="avtp-badge" aria-hidden="true" hidden></em></i><span><b>' . esc_html( $i['label'] ) . '</b><small>' . esc_html( (string) ( $i['about'] ?? '' ) ) . '</small></span></a>';
	}

	private static function pin( string $key, string $label ): string {
		return '<button type="button" class="avtp-pin" data-avtp-pin="' . esc_attr( $key ) . '" aria-pressed="false" title="' . esc_attr( $label ) . '" aria-label="' . esc_attr( $label ) . '">' . AVTP_Bar::icon( 'pin' ) . '</button>';
	}
}
