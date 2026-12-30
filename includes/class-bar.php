<?php
defined( 'ABSPATH' ) || exit;

/**
 * The AstraVita bar: one top menu for the whole network.
 *
 *   [logo ASTRA VITA pro] [search]      [icon tabs]      [menu grid] [chat] [bell] [avatar]
 *
 * - Shown on every site of the network, on wp-signup.php and on wp-login.php.
 *   Network-activated, so member site owners cannot remove it.
 * - Links: the main site's menu in location "AstraVita bar" (Appearance → Menus).
 *   The first six are icon tabs in the centre; all of them are in the menu grid.
 *   Sub-items of a link become a section of the grid. Icon = CSS class on the menu
 *   item, e.g. "icon-theatre"; the text under a name = the item's Description.
 *   Without a menu: BuddyPress activity / members / groups and the pages theatre,
 *   events, learn, votes and shop, when they exist.
 * - Messages and notifications open in a panel (REST) and their counts refresh every
 *   30 seconds. Without JavaScript they are normal links to the BuddyPress pages.
 * - Kids accounts (AstraVita ID) see only the theatre.
 */
final class AVTP_Bar {

	const HEIGHT = 64;

	/** Building the bar for a page outside WordPress: no page of ours is "current". */
	private static bool $embed = false;

	/** How many links are icon tabs in the centre; the rest are only in the menu grid. */
	const TABS = 6;

	/** Sections of the menu grid, by icon. */
	const SECTIONS = array(
		'People'     => array( 'home', 'activity', 'members', 'groups', 'links' ),
		'Life Game'  => array( 'theatre', 'events', 'learn', 'votes' ),
		'Market'     => array( 'shop' ),
		'AstraVita'  => array(),
	);

	/** Text under a link's name in the grid, when the menu item has no Description. */
	const ABOUT = array(
		'home'     => 'Start page of the network',
		'activity' => 'See what members are posting',
		'members'  => 'Find people and make friends',
		'groups'   => 'Join people with the same interests',
		'theatre'  => 'Watch stories one by one',
		'events'   => 'Find something to go to',
		'learn'    => 'Learn something new',
		'votes'    => 'Vote and nominate people',
		'shop'     => 'Buy from the AstraVita shop',
		'projects' => 'See what AstraVita is building',
		'contact'  => 'Write to the team',
		'about'    => 'What AstraVita is',
		'join'     => 'Help build the network',
		'links'    => 'One page with all your links',
	);

	/** 24×24 stroke icons. */
	const ICONS = array(
		'home'     => '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
		'activity' => '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
		'members'  => '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.4 0 4 1.5 4.5 4"/>',
		'groups'   => '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M7 18c.9-2.2 2.8-3.4 5-3.4s4.1 1.2 5 3.4"/>',
		'theatre'  => '<path d="M4 4h16v6a8 8 0 0 1-16 0z"/><path d="M8.5 9h.01M15.5 9h.01"/><path d="M9 13c1.6 1.4 4.4 1.4 6 0"/>',
		'events'   => '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
		'learn'    => '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
		'votes'    => '<path d="M4 11h16v9H4z"/><path d="M8 11l3-7 5 2-2 5"/>',
		'shop'     => '<path d="M4 7h16l-1.5 12h-13z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
		'site'     => '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/>',
		'plus'     => '<path d="M12 5v14M5 12h14"/>',
		'chat'     => '<path d="M4 5h16v11H9l-5 4z"/>',
		'bell'     => '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
		'search'   => '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
		'projects' => '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
		'contact'  => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
		'about'    => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
		'join'     => '<path d="M12 20s-8-4.9-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.1 12 20 12 20z"/>',
		'links'    => '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3"/><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
		'back'     => '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
		'full'     => '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
		'grid'     => '<g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="2.2"/><circle cx="12" cy="5" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="12" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/></g>',
		'post'     => '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
		'settings' => '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
		'logout'   => '<path d="M10 4H5v16h5"/><path d="M15 8l4 4-4 4M19 12H9"/>',
		'menu'     => '<path d="M4 7h16M4 12h16M4 17h16"/>',
		'star'     => '<path d="M12 2l2.6 6.8L22 9.3l-5.6 4.6L18 21l-6-3.8L6 21l1.6-7.1L2 9.3l7.4-.5z"/>',
	);

	public static function init(): void {
		add_action( 'after_setup_theme', array( __CLASS__, 'register_menu' ), 20 );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'login_enqueue_scripts', array( __CLASS__, 'assets' ), 30 );
		add_action( 'wp_head', array( __CLASS__, 'offsets' ), 99 );
		add_action( 'login_head', array( __CLASS__, 'offsets' ), 99 );
		add_action( 'wp_footer', array( __CLASS__, 'render' ) );
		add_action( 'login_footer', array( __CLASS__, 'render' ), 99 );
		add_action( 'rest_api_init', array( __CLASS__, 'rest' ) );
	}

	public static function register_menu(): void {
		register_nav_menus( array( 'avid_bar' => 'AstraVita bar (top menu on every site)' ) );
	}

	/** Whether the bar is shown on this page; the AstraVita theme hides its own header when it is. */
	public static function active(): bool {
		return ! is_admin() && (bool) apply_filters( 'avtp_show_bar', true );
	}

	private static function is_kid(): bool {
		return class_exists( 'AVID_Kids' ) && AVID_Kids::is_kid();
	}

	private static function main_id(): int {
		return is_multisite() ? get_main_site_id() : get_current_blog_id();
	}

	private static function main_url( string $path = '/' ): string {
		return get_home_url( self::main_id(), $path );
	}

	/** Icon for a menu link without an "icon-…" class, from the first part of its address. */
	private static function icon_for( string $url ): string {
		$path = trim( (string) wp_parse_url( $url, PHP_URL_PATH ), '/' );
		$home = trim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
		if ( '' !== $home && str_starts_with( $path . '/', $home . '/' ) ) {
			$path = trim( substr( $path, strlen( $home ) ), '/' );
		}
		if ( '' === $path ) {
			return wp_parse_url( $url, PHP_URL_FRAGMENT ) ? 'star' : 'home';
		}
		$slug  = strtok( $path, '/' );
		$other = array(
			'vote'         => 'votes',
			'event'        => 'events',
			'project'      => 'projects',
			'about-us'     => 'about',
			'contacts'     => 'contact',
			'contact-us'   => 'contact',
			'get-involved' => 'join',
			'volunteer'    => 'join',
			'store'        => 'shop',
			'theater'      => 'theatre',
		);
		$slug  = $other[ $slug ] ?? $slug;
		return isset( self::ICONS[ $slug ] ) ? $slug : 'star';
	}

	public static function icon( string $name ): string {
		$paths = self::ICONS[ $name ] ?? self::ICONS['star'];
		return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $paths . '</svg>';
	}

	/* -------------------------------------------------------------- assets */

	public static function assets(): void {
		if ( ! self::active() || AVTP_Embed::framed() ) {
			return;
		}
		wp_enqueue_style( 'avtp-bar', AVTP_URL . 'assets/bar.css', array(), AVTP_VERSION );
		wp_enqueue_script( 'avtp-bar', AVTP_URL . 'assets/bar.js', array(), AVTP_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
		if ( is_user_logged_in() && ! self::is_kid() ) {
			wp_localize_script(
				'avtp-bar',
				'AVTP',
				array(
					'counts'   => esc_url_raw( rest_url( 'avtp/v1/counts' ) ),
					'panel'    => esc_url_raw( rest_url( 'avtp/v1/panel/' ) ),
					'nonce'    => wp_create_nonce( 'wp_rest' ),
					'interval' => (int) apply_filters( 'avtp_counts_interval', 30 ) * 1000,
				)
			);
		}
	}

	/** Push the page down by the bar height (plus the admin bar when it shows). */
	public static function offsets(): void {
		if ( ! self::active() ) {
			return;
		}
		if ( AVTP_Embed::framed() ) { // The panel already has the bar above it.
			echo '<style id="avtp-offsets">html{margin-top:0!important}</style>' . "\n";
			return;
		}
		$h   = self::HEIGHT;
		$top = is_admin_bar_showing() && ! doing_action( 'login_head' ) ? 32 : 0; // The login page never has the admin bar.
		printf(
			'<style id="avtp-offsets">html{margin-top:%1$dpx!important}#avtp-bar{top:%2$dpx;--avtp-top:%2$dpx}@media (max-width:782px){html{margin-top:%3$dpx!important}#avtp-bar{top:%4$dpx;--avtp-top:%4$dpx}}</style>' . "\n",
			$h + $top,
			$top,
			$h + ( $top ? 46 : 0 ),
			$top ? 46 : 0
		);
	}

	/* --------------------------------------------------------------- items */

	/** @return list<array{label:string,url:string,icon:string,about?:string,children?:list<array>}> */
	public static function items(): array {
		if ( self::is_kid() ) {
			return array( array( 'label' => 'Theatre', 'url' => AVID_Kids::theatre_url(), 'icon' => 'theatre' ) );
		}
		$switched = is_multisite() && ! is_main_site();
		if ( $switched ) {
			switch_to_blog( self::main_id() );
		}
		$items     = array();
		$locations = get_nav_menu_locations();
		if ( ! empty( $locations['avid_bar'] ) ) {
			$tops = array(); // Menu item id => id of its top-level item.
			foreach ( (array) wp_get_nav_menu_items( $locations['avid_bar'] ) as $item ) {
				if ( ! is_object( $item ) ) {
					continue;
				}
				$icon = self::icon_for( (string) $item->url );
				foreach ( (array) $item->classes as $class ) {
					if ( str_starts_with( (string) $class, 'icon-' ) ) {
						$icon = substr( $class, 5 );
					}
				}
				$link   = array( 'label' => $item->title, 'url' => $item->url, 'icon' => $icon, 'about' => trim( wp_strip_all_tags( (string) $item->description ) ) );
				$parent = (int) $item->menu_item_parent;
				if ( $parent && isset( $tops[ $parent ] ) ) {
					$tops[ $item->ID ] = $tops[ $parent ];
					$items[ $tops[ $parent ] ]['children'][] = $link;
				} elseif ( ! $parent ) {
					$tops[ $item->ID ]  = $item->ID;
					$items[ $item->ID ] = $link;
				}
			}
			$items = array_values( $items );
		} else {
			$items[] = array( 'label' => 'Home', 'url' => home_url( '/' ), 'icon' => 'home' );
			if ( function_exists( 'bp_is_active' ) ) {
				if ( bp_is_active( 'activity' ) && function_exists( 'bp_get_activity_directory_permalink' ) ) {
					$items[] = array( 'label' => 'Activity', 'url' => bp_get_activity_directory_permalink(), 'icon' => 'activity' );
				}
				if ( function_exists( 'bp_get_members_directory_permalink' ) ) {
					$items[] = array( 'label' => 'Members', 'url' => bp_get_members_directory_permalink(), 'icon' => 'members' );
				}
				if ( bp_is_active( 'groups' ) ) {
					$items[] = array( 'label' => 'Groups', 'url' => self::groups_url(), 'icon' => 'groups' );
				}
			}
			$theatre = class_exists( 'AVID_Settings' ) ? trim( (string) AVID_Settings::get( 'kids_theatre_path' ), '/' ) : 'theatre';
			$pages   = array(
				$theatre => array( 'Theatre', 'theatre' ),
				'events' => array( 'Events', 'events' ),
				'learn'  => array( 'Learn', 'learn' ),
				'votes'  => array( 'Votes', 'votes' ),
				'shop'   => array( 'Shop', 'shop' ),
			);
			foreach ( $pages as $slug => $info ) {
				$page = $slug ? get_page_by_path( $slug ) : null;
				if ( $page && 'publish' === $page->post_status ) {
					$items[] = array( 'label' => $info[0], 'url' => get_permalink( $page ), 'icon' => $info[1] );
				}
			}
		}
		if ( $switched ) {
			restore_current_blog();
		}
		return (array) apply_filters( 'avtp_bar_items', $items );
	}

	/* -------------------------------------------------------------- counts */

	/** @return array{messages:int,notifications:int} */
	public static function counts( int $user_id ): array {
		$bp = function_exists( 'bp_is_active' );
		return array(
			'messages'      => $bp && bp_is_active( 'messages' ) && function_exists( 'messages_get_unread_count' ) ? (int) messages_get_unread_count( $user_id ) : -1,
			'notifications' => $bp && bp_is_active( 'notifications' ) && function_exists( 'bp_notifications_get_unread_notification_count' ) ? (int) bp_notifications_get_unread_notification_count( $user_id ) : -1,
		);
	}

	public static function rest(): void {
		register_rest_route(
			'avtp/v1',
			'/counts',
			array(
				'methods'             => 'GET',
				'permission_callback' => 'is_user_logged_in',
				'callback'            => static function () {
					$response = rest_ensure_response( self::counts( get_current_user_id() ) );
					$response->header( 'Cache-Control', 'no-store' );
					return $response;
				},
			)
		);
		register_rest_route(
			'avtp/v1',
			'/panel/(?P<kind>messages|notifications)',
			array(
				'methods'             => 'GET',
				'permission_callback' => static fn() => is_user_logged_in() && ! self::is_kid(),
				'callback'            => static function ( WP_REST_Request $request ) {
					$user_id  = get_current_user_id();
					$response = rest_ensure_response( 'messages' === $request['kind'] ? self::latest_messages( $user_id ) : self::latest_notifications( $user_id ) );
					$response->header( 'Cache-Control', 'no-store' );
					return $response;
				},
			)
		);
	}

	/** Plain text for the panels: they are filled with textContent, never with HTML. */
	private static function plain( string $html, int $words = 24 ): string {
		return html_entity_decode( wp_trim_words( wp_strip_all_tags( strip_shortcodes( $html ) ), $words, '…' ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
	}

	/** "5 mins", from a UTC date in the database. */
	private static function ago( string $date ): string {
		$time = strtotime( $date . ' UTC' );
		return $time ? human_time_diff( $time ) : '';
	}

	/** @return list<array{title:string,text:string,url:string,image:string,time:string,unread:bool}> */
	private static function latest_messages( int $user_id ): array {
		if ( ! class_exists( 'BP_Messages_Thread' ) || ! function_exists( 'bp_is_active' ) || ! bp_is_active( 'messages' ) ) {
			return array();
		}
		$found = BP_Messages_Thread::get_current_threads_for_user( array( 'user_id' => $user_id, 'box' => 'inbox', 'type' => 'all', 'limit' => 8, 'page' => 1 ) );
		$base  = trailingslashit( self::profile_url( $user_id ) ) . 'messages/view/';
		$list  = array();
		foreach ( (array) ( $found['threads'] ?? array() ) as $thread ) {
			$sender = (int) $thread->last_sender_id;
			$list[] = array(
				'title'  => self::plain( (string) bp_core_get_user_displayname( $sender ) ),
				'text'   => self::plain( (string) $thread->last_message_content, 14 ),
				'url'    => esc_url_raw( $base . (int) $thread->thread_id . '/' ),
				'image'  => esc_url_raw( (string) get_avatar_url( $sender, array( 'size' => 96 ) ) ),
				'time'   => self::ago( (string) $thread->last_message_date ),
				'unread' => (int) $thread->unread_count > 0,
			);
		}
		return $list;
	}

	/** Unread notifications, newest first; BuddyPress joins similar ones ("3 new friends"). */
	private static function latest_notifications( int $user_id ): array {
		if ( ! function_exists( 'bp_notifications_get_notifications_for_user' ) ) {
			return array();
		}
		$list = array();
		foreach ( array_slice( (array) ( bp_notifications_get_notifications_for_user( $user_id, 'object' ) ?: array() ), 0, 12 ) as $note ) {
			$list[] = array(
				'title'  => '',
				'text'   => self::plain( (string) ( $note->content ?? '' ) ),
				'url'    => esc_url_raw( (string) ( $note->href ?? '' ) ),
				'image'  => '',
				'time'   => self::ago( (string) ( $note->date_notified ?? '' ) ),
				'unread' => true,
			);
		}
		return $list;
	}

	/* -------------------------------------------------------------- render */

	private static function profile_url( int $user_id ): string {
		if ( function_exists( 'bp_members_get_user_url' ) ) {
			return bp_members_get_user_url( $user_id );
		}
		if ( function_exists( 'bp_core_get_user_domain' ) ) {
			return bp_core_get_user_domain( $user_id );
		}
		return get_admin_url( self::main_id(), 'profile.php' );
	}

	/** Groups directory; BuddyPress 12 renamed the function. */
	private static function groups_url(): string {
		return function_exists( 'bp_get_groups_directory_url' ) ? bp_get_groups_directory_url() : bp_get_groups_directory_permalink();
	}

	private static function badge( string $kind, int $count ): string {
		return sprintf( '<span class="avtp-badge" data-avtp-count="%s"%s>%s</span>', esc_attr( $kind ), $count > 0 ? '' : ' hidden', $count > 99 ? '99+' : (int) $count );
	}

	private static function current_url(): string {
		if ( self::$embed ) {
			return '';
		}
		$host = (string) ( $_SERVER['HTTP_HOST'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$uri  = (string) ( $_SERVER['REQUEST_URI'] ?? '/' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		return set_url_scheme( '//' . $host . $uri );
	}

	/** The logged-out bar as HTML; the caller has already set the visitor to nobody. */
	public static function html_for_embed(): string {
		self::$embed = true;
		ob_start();
		self::render();
		self::$embed = false;
		return (string) ob_get_clean();
	}

	/** Whether a link is the page being shown. The first link (home) only when it matches exactly. */
	private static function is_current( string $url, bool $exact ): bool {
		$current = untrailingslashit( (string) strtok( self::current_url(), '?' ) );
		$url     = untrailingslashit( $url );
		return $current === $url || ( ! $exact && '' !== $url && str_starts_with( $current . '/', $url . '/' ) );
	}

	/** A row with a round icon, a name and an optional line of text. */
	private static function row( string $url, string $icon, string $label, string $about = '', bool $active = false ): string {
		return sprintf(
			'<a class="avtp-row%s" href="%s"%s><span class="avtp-ico">%s</span><span class="avtp-txt"><b>%s</b>%s</span></a>',
			$active ? ' is-active' : '',
			esc_url( $url ),
			$active ? ' aria-current="page"' : '',
			self::icon( $icon ),
			esc_html( $label ),
			'' !== $about ? '<small>' . esc_html( $about ) . '</small>' : ''
		);
	}

	/** Links of the menu grid by section: a link with sub-items is its own section. */
	private static function sections( array $items ): array {
		$out = array_fill_keys( array_keys( self::SECTIONS ), array() );
		foreach ( $items as $i => $item ) {
			$item['exact'] = 0 === $i;
			$children      = (array) ( $item['children'] ?? array() );
			if ( $children ) {
				$name         = (string) $item['label'];
				$own          = in_array( (string) $item['url'], array( '', '#' ), true ) ? array() : array( $item );
				$out[ $name ] = array_merge( $out[ $name ] ?? array(), $own, $children );
				continue;
			}
			$section = 'AstraVita';
			foreach ( self::SECTIONS as $name => $icons ) {
				if ( in_array( $item['icon'], $icons, true ) ) {
					$section = $name;
				}
			}
			$out[ $section ][] = $item;
		}
		return array_filter( $out );
	}

	public static function render(): void {
		if ( ! self::active() || ( ! self::$embed && AVTP_Embed::framed() ) ) {
			return;
		}
		$kid   = self::is_kid();
		$items = array_values( self::items() );
		$tabs  = '';
		$shown = 0;
		foreach ( $items as $i => $item ) {
			$url = (string) $item['url'];
			if ( $shown >= self::TABS || '' === $url || '#' === $url ) {
				continue;
			}
			++$shown;
			$tabs .= sprintf(
				'<a href="%s"%s>%s<span class="avtp-tip">%s</span></a>',
				esc_url( $url ),
				self::is_current( $url, 0 === $i && ! $kid ) ? ' class="is-active" aria-current="page"' : '',
				self::icon( (string) $item['icon'] ),
				esc_html( $item['label'] )
			);
		}

		echo '<nav id="avtp-bar"' . ( $kid ? ' class="avtp-kid"' : '' ) . ' aria-label="AstraVita">';
		echo '<div class="avtp-side">';
		printf(
			'<a class="avtp-brand" href="%s" rel="home" aria-label="AstraVita"><img src="%s" alt="" width="40" height="40"><span>ASTRA VITA<small>pro</small></span></a>',
			esc_url( $kid ? AVID_Kids::theatre_url() : self::main_url() ),
			esc_url( AVTP_URL . 'assets/img/mark-simple.svg' )
		);
		if ( ! $kid ) {
			echo self::search_form(); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in search_form().
		}
		echo '</div>';
		echo '<div class="avtp-nav">' . $tabs . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput -- built from escaped parts.
		echo '<div class="avtp-side avtp-right">';
		self::render_right( $kid, $items );
		echo '</div></nav>';
	}

	private static function search_form(): string {
		return sprintf(
			'<form class="avtp-search" role="search" method="get" action="%s">%s<input type="search" name="s" placeholder="%s" aria-label="%s"></form>',
			esc_url( self::main_url() ),
			self::icon( 'search' ),
			esc_attr( 'Search AstraVita' ),
			esc_attr( 'Search AstraVita' )
		);
	}

	/** Things a member can make, for the "Create" side of the menu grid. */
	private static function create_links( int $user_id ): string {
		$html = '';
		if ( function_exists( 'bp_is_active' ) ) {
			if ( bp_is_active( 'activity' ) && function_exists( 'bp_get_activity_directory_permalink' ) ) {
				$html .= self::row( bp_get_activity_directory_permalink(), 'post', 'Post' );
			}
			if ( bp_is_active( 'groups' ) && function_exists( 'bp_user_can_create_groups' ) && bp_user_can_create_groups() ) {
				$html .= self::row( function_exists( 'bp_groups_get_create_url' ) ? bp_groups_get_create_url() : trailingslashit( self::groups_url() ) . 'create/', 'groups', 'Group' );
			}
		}
		if ( is_multisite() && class_exists( 'AVID_Multisite' ) && ! AVID_Multisite::own_site_id( $user_id ) && AVID_Multisite::may_create_site( $user_id ) ) {
			$html .= AVID_Multisite::create_site_form(); // Escaped in create_site_form().
		}
		return $html;
	}

	private static function render_grid( bool $kid, array $items ): void {
		$links = '';
		foreach ( self::sections( $items ) as $name => $rows ) {
			$links .= '<section><h3>' . esc_html( $name ) . '</h3>';
			foreach ( $rows as $item ) {
				$url    = (string) $item['url'];
				$about  = (string) ( $item['about'] ?? '' );
				$links .= self::row( $url, (string) $item['icon'], (string) $item['label'], '' !== $about ? $about : ( self::ABOUT[ $item['icon'] ] ?? '' ), self::is_current( $url, ! $kid && ! empty( $item['exact'] ) ) );
			}
			$links .= '</section>';
		}
		$create = is_user_logged_in() && ! $kid ? self::create_links( get_current_user_id() ) : '';
		// phpcs:disable WordPress.Security.EscapeOutput -- built from escaped parts.
		echo '<details class="avtp-drop avtp-apps"><summary class="avtp-round" title="Menu" aria-label="Menu">' . self::icon( 'grid' ) . '</summary>';
		echo '<div class="avtp-menu"><h2>Menu</h2>' . ( $kid ? '' : self::search_form() );
		echo '<div class="avtp-cols"><div class="avtp-card avtp-links">' . $links . '</div>';
		echo '' !== $create ? '<div class="avtp-card avtp-create"><h3>Create</h3>' . $create . '</div>' : '';
		echo '</div></div></details>';
		// phpcs:enable
	}

	/** Messages / notifications: a link to the page, which bar.js opens as a panel. */
	private static function panel( string $kind, string $title, string $icon, string $url, int $count, string $empty ): void {
		printf(
			'<div class="avtp-drop avtp-live" data-avtp-panel="%1$s" data-empty="%7$s"><a class="avtp-round" href="%2$s" title="%3$s" aria-label="%3$s">%4$s%5$s</a><div class="avtp-menu" hidden><h2>%3$s</h2><div class="avtp-list" aria-live="polite"></div><a class="avtp-all" href="%2$s">%6$s</a></div></div>',
			esc_attr( $kind ),
			esc_url( $url ),
			esc_attr( $title ),
			self::icon( $icon ), // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
			self::badge( $kind, $count ), // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in badge().
			esc_html( 'See all ' . strtolower( $title ) ),
			esc_attr( $empty )
		);
	}

	/** The official Smart-ID icon from AstraVita ID; '' while that plugin is off, because then nobody can join with Smart-ID. */
	private static function smart_id_icon(): string {
		$file = 'assets/smart-id-icon.png';
		return defined( 'AVID_FILE' ) && is_readable( plugin_dir_path( AVID_FILE ) . $file ) ? plugins_url( $file, AVID_FILE ) : '';
	}

	private static function render_right( bool $kid, array $items ): void {
		if ( ! is_user_logged_in() ) {
			self::render_grid( $kid, $items );
			$smart_id = self::smart_id_icon();
			printf(
				'<a class="avtp-btn avtp-btn--ghost" href="%s">%s</a><a class="avtp-btn avtp-btn--gold%s" href="%s">%s%s</a>',
				esc_url( get_site_url( self::main_id(), 'wp-login.php', 'login' ) ),
				esc_html( 'Log in' ),
				$smart_id ? ' avtp-btn--icon' : '',
				esc_url( is_multisite() ? network_site_url( 'wp-signup.php' ) : wp_registration_url() ),
				$smart_id ? '<img src="' . esc_url( $smart_id ) . '" alt="" title="Smart-ID" width="28" height="28">' : '',
				esc_html( 'Join' )
			);
			return;
		}
		$user_id = get_current_user_id();
		$profile = self::profile_url( $user_id );
		$user    = wp_get_current_user();
		$links   = '';

		if ( ! $kid ) {
			self::render_grid( $kid, $items );
			$counts = self::counts( $user_id );
			if ( $counts['messages'] >= 0 ) {
				self::panel( 'messages', 'Messages', 'chat', trailingslashit( $profile ) . 'messages/', $counts['messages'], 'No messages yet. Open a member’s profile to write to them.' );
			}
			if ( $counts['notifications'] >= 0 ) {
				self::panel( 'notifications', 'Notifications', 'bell', trailingslashit( $profile ) . 'notifications/', $counts['notifications'], 'You have seen everything. New notifications will show here.' );
			}
			$links .= sprintf( '<a class="avtp-me" href="%s">%s<span class="avtp-txt"><b>%s</b><small>See your profile</small></span></a>', esc_url( $profile ), get_avatar( $user_id, 48, '', '' ), esc_html( $user->display_name ) );
			$own    = is_multisite() && class_exists( 'AVID_Multisite' ) ? (int) AVID_Multisite::own_site_id( $user_id ) : 0;
			if ( $own ) {
				$links .= self::row( get_home_url( $own, '/' ), 'site', 'My site' );
			}
			$links .= self::row( get_admin_url( self::main_id(), 'profile.php' ), 'settings', 'Settings & Smart-ID' );
		}
		$links .= self::row( wp_logout_url( self::main_url() ), 'logout', 'Log out' );
		printf(
			'<details class="avtp-drop avtp-account"><summary title="%1$s" aria-label="%1$s">%2$s<i aria-hidden="true"></i></summary><div class="avtp-menu">%3$s</div></details>',
			esc_attr( 'Account: ' . $user->display_name ),
			get_avatar( $user_id, 40, '', '' ),
			$links // phpcs:ignore WordPress.Security.EscapeOutput -- escaped above.
		);
	}
}
