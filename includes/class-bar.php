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
 *   Six are icon tabs in the centre: links with the CSS class "tab" first, then by
 *   TAB_ORDER. All of them are in the menu grid, by section.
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

	/** Sections of the menu grid, by icon; also the order inside a section. */
	const SECTIONS = array(
		'People'           => array( 'home', 'activity', 'members', 'groups', 'pages', 'newpage', 'links', 'websites', 'talents', 'meetzy' ),
		'Life Game'        => array( 'projects', 'resolutions', 'later', 'medals', 'votes', 'contests', 'events', 'theatre', 'learn', 'kids' ),
		'Market and help'  => array( 'market', 'shop', 'tickets', 'needs', 'organisations', 'funding' ),
		'Share and invite' => array( 'invite', 'cards', 'ask', 'planner', 'stats' ),
		'You'              => array( 'site' ),
		'AstraVita'        => array( 'about', 'contact', 'check', 'printshop', 'near', 'join', 'ads' ),
	);

	/** Which links become tabs first, by icon. A menu item with the CSS class "tab" comes before all of them. */
	const TAB_ORDER = array( 'activity', 'members', 'groups', 'market', 'events', 'votes', 'medals', 'projects', 'needs', 'theatre', 'shop', 'learn', 'contests', 'talents', 'pages', 'links', 'meetzy' );

	/** Text under a link's name in the grid, when the menu item has no Description. */
	const ABOUT = array(
		'home'     => 'Start page of the network',
		'activity' => 'See what members are posting',
		'members'  => 'Find people and make friends',
		'groups'   => 'Join people with the same interests',
		'pages'    => 'Groups, parties, NGOs and businesses',
		'links'    => 'One page with all your links',
		'websites' => 'Websites that members made',
		'talents'  => 'People for films, photos and stage',
		'meetzy'   => 'Meet people through short games',
		'medals'   => 'Do quests and collect medals',
		'votes'    => 'Polls, surveys and nominations',
		'contests' => 'Enter a contest or pick a winner',
		'events'   => 'Find something to go to',
		'theatre'  => 'Watch stories scene by scene',
		'learn'    => 'Learn something new',
		'market'   => 'Buy, sell and rent',
		'shop'     => 'Buy from the AstraVita shop',
		'needs'    => 'Ask for help or offer it',
		'newpage'  => 'For yourself, a group or a business',
		'resolutions' => 'Yours and other people’s',
		'later'    => 'For things you keep putting off',
		'invite'   => 'Bring friends and see who joined',
		'cards'    => 'With your name, picture and code',
		'ask'      => 'Talk to people with a poll in hand',
		'planner'  => 'Write now, post to other networks later',
		'stats'    => 'What people share most',
		'check'    => 'How to know the official site',
		'printshop' => 'Print cards for members',
		'site'     => 'Choose what your address shows',
		'projects' => 'Your ideas and to-dos, and public projects',
		'about'    => 'What AstraVita is',
		'contact'  => 'Write to the team',
		'join'     => 'Help build the network',
	);

	/** 24×24 stroke icons. */
	const ICONS = array(
		'info'     => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.010"/>',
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
		'websites' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.500 6.500h.01M9.500 6.500h.01"/><path d="M8 16l3-3.500 2 2 3-3"/>',
		'plus'     => '<path d="M12 5v14M5 12h14"/>',
		'chat'     => '<path d="M4 5h16v11H9l-5 4z"/>',
		'bell'     => '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
		'search'   => '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
		'projects' => '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
		'contact'  => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
		'about'    => '<path d="M4 4h16v13H9l-4 4z"/><path d="M12 13v-2.500a2 2 0 1 0-2-2M12 15.500h.01"/>',
		'join'     => '<path d="M2 13l3-1 4 3.500 2-.5M22 13l-3-1-4 3.500-2-.5"/><path d="M9 15.500l2.500 2a1.4 1.4 0 0 0 2 0l3.500-3.500-3-3-2 1.5H9.5a1.5 1.5 0 0 0 0 3z"/>',
		'links'    => '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3"/><path d="M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
		'pages'    => '<path d="M5 21V4h10l4 4v13z"/><path d="M15 4v4h4M8.5 12h7M8.5 16h5"/>',
		'talents'  => '<circle cx="10" cy="7.5" r="3.5"/><path d="M3 20c.8-3.8 3.6-5.8 7-5.8 1 0 2 .2 2.9.5"/><path d="M17.5 12.5l1.2 2.7 2.9.3-2.2 1.9.7 2.9-2.6-1.5-2.5 1.5.6-2.9-2.2-1.9 2.9-.3z"/>',
		'meetzy'   => '<path d="M8.5 15.5S3 12.2 3 8.3A2.9 2.9 0 0 1 8.5 7 2.9 2.9 0 0 1 14 8.3c0 3.9-5.5 7.2-5.5 7.2z"/><path d="M16.5 11.2a2.3 2.3 0 0 1 4.5 1c0 3.3-4.7 6.3-4.7 6.3s-1.7-1.1-3-2.7"/>',
		'medals'   => '<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.5L5 3h5l2 4 2-4h5l-3.5 7.5"/><path d="M12 12.8l.7 1.5 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z"/>',
		'contests' => '<path d="M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 5H3.5c0 3 1.3 4.7 3.7 5M17 5h3.5c0 3-1.3 4.7-3.7 5M12 15v3M8 21h8M9.5 21c0-2 1-3 2.5-3s2.5 1 2.5 3"/>',
		'market'   => '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
		'needs'    => '<path d="M12 10.5S7.5 8 7.5 5.2A2.3 2.3 0 0 1 12 4.3a2.3 2.3 0 0 1 4.5.9C16.5 8 12 10.5 12 10.5z"/><path d="M3 14h4l3 1.5h3.5a1.5 1.5 0 0 1 0 3H10"/><path d="M14.5 17l4.5-2.5a1.5 1.5 0 0 1 1.5 2.6L14 21H7l-4-1.5"/>',
		'back'     => '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
		'full'     => '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
		'grid'     => '<g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="2.2"/><circle cx="12" cy="5" r="2.2"/><circle cx="19" cy="5" r="2.2"/><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="12" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/></g>',
		'post'     => '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
		'settings' => '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
		'logout'   => '<path d="M10 4H5v16h5"/><path d="M15 8l4 4-4 4M19 12H9"/>',
		'wide'     => '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
		'deep'     => '<path d="M9 17.500h6M10 21h4"/><path d="M12 2.500A6.5 6.5 0 0 0 8 14c1 1 1.5 1.800 1.5 3h5c0-1.200.5-2 1.5-3A6.5 6.5 0 0 0 12 2.500z"/>',
		'today'    => '<circle cx="12" cy="12" r="9"/><path d="M8 12.2l2.8 2.8L16.2 9.500"/>',
		'qr'       => '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2.500v2.500H14zM20 14v2.500M14 20h2.500M19.500 19.500h.5"/>',
		'ask'      => '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 9a2 2 0 1 1 2.800 1.800c-.5.2-.8.5-.8 1M12 13.700h.01"/>',
		'share'    => '<circle cx="18" cy="5" r="2.800"/><circle cx="6" cy="12" r="2.800"/><circle cx="18" cy="19" r="2.800"/><path d="M8.500 10.600l7-4.100M8.500 13.400l7 4.100"/>',
		'newpage'  => '<path d="M5 21V4h10l4 4v4"/><path d="M15 4v4h4M5 21h7M17.5 15v6M14.5 18h6"/>',
		'resolutions' => '<path d="M5 21V4M5 4.500h13l-3 4 3 4H5"/><path d="M8.500 8.500l1.500 1.500 2.500-3"/>',
		'later'    => '<path d="M6 3h12M6 21h12M7.500 3c0 5 3.500 6 4.500 9-1 3-4.500 4-4.500 9M16.500 3c0 5-3.500 6-4.500 9 1 3 4.500 4 4.500 9"/>',
		'invite'   => '<circle cx="10" cy="8" r="3.500"/><path d="M3.500 20c.5-4 3-6 6.500-6 1.300 0 2.500.3 3.500.9M18 14v6M15 17h6"/>',
		'cards'    => '<rect x="3" y="5.500" width="18" height="13" rx="2"/><circle cx="8.500" cy="10.500" r="1.800"/><path d="M5.800 15.500c.4-1.500 1.400-2.200 2.700-2.200s2.300.7 2.700 2.200M14 10h4M14 13.500h4"/>',
		'planner'  => '<path d="M20.500 11V6a2 2 0 0 0-2-2h-13a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2H11M3.500 9h17M8 2.500v3M16 2.500v3"/><path d="M14 17l7-3-2.500 7-1.700-2.700z"/>',
		'stats'    => '<path d="M4 20h16M7 20v-6M12 20V5M17 20V10"/>',
		'check'    => '<path d="M12 3l7.500 3v5.500c0 4.500-3 7.700-7.500 9.500-4.500-1.800-7.500-5-7.500-9.500V6z"/><path d="M8.700 12l2.300 2.300 4.300-4.600"/>',
		'printshop' => '<path d="M7 8V3.500h10V8M7 17H4V9.500A1.500 1.500 0 0 1 5.500 8h13A1.500 1.500 0 0 1 20 9.500V17h-3"/><path d="M7 14h10v6.500H7z"/>',
		'near'     => '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><path d="M9.500 9V6.800h5V9M9 12h-.5V9h7v3H15M9.800 11h4.400v2.500H9.800z"/>',
		'tickets'  => '<path d="M3 7v3.500a1.500 1.500 0 0 1 0 3V17h18v-3.500a1.500 1.500 0 0 1 0-3V7H3z"/><path d="M14.500 7v2M14.500 11v2M14.500 15v2"/>',
		'organisations' => '<path d="M4 21V5l8-2v18M12 9h8v12M2 21h20"/><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
		'funding'  => '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12v6c0 1.700 3.100 3 7 3s7-1.300 7-3v-6"/>',
		'kids'     => '<circle cx="12" cy="9" r="5.500"/><path d="M10 8.500h.01M14 8.500h.01M10.200 11c1 .9 2.600.9 3.600 0M12 14.500l-1.500 2h3zM12 16.500c0 2-2 2-2 4.500"/>',
		'ads'      => '<path d="M4 10v4h3l8 4.500v-13L7 10z"/><path d="M18 9.500a3.500 3.500 0 0 1 0 5M7 14l1.500 5.500h2.500L9.800 15.500"/>',
		'pin'      => '<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
		'menu'     => '<path d="M4 7h16M4 12h16M4 17h16"/>',
		'star'     => '<path d="M12 2l2.6 6.8L22 9.3l-5.6 4.6L18 21l-6-3.8L6 21l1.6-7.1L2 9.3l7.4-.5z"/>',
	);

	public static function init(): void {
		add_action( 'after_setup_theme', array( __CLASS__, 'register_menu' ), 20 );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'template_redirect', array( __CLASS__, 'may_prepare' ) );
		add_action( 'login_enqueue_scripts', array( __CLASS__, 'assets' ), 30 );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'look' ), 40 ); // After the theme's own.
		add_action( 'login_enqueue_scripts', array( __CLASS__, 'look' ), 40 );
		add_action( 'wp_head', array( __CLASS__, 'offsets' ), 99 );
		add_action( 'login_head', array( __CLASS__, 'offsets' ), 99 );
		add_action( 'wp_footer', array( __CLASS__, 'render' ) );
		add_action( 'login_footer', array( __CLASS__, 'render' ), 99 );
		add_action( 'rest_api_init', array( __CLASS__, 'rest' ) );
		// WordPress's own grey bar says everything of this bar once more: search, notifications, account. What only it has, the admin pages and "Edit", is in the account menu here.
		add_action( 'wp_ajax_avtp_who', array( __CLASS__, 'who' ) );
		add_action( 'wp_ajax_nopriv_avtp_who', array( __CLASS__, 'who' ) );
		add_filter( 'show_admin_bar', static fn( $show ) => $show && ( ! self::active() || (bool) apply_filters( 'avtp_keep_admin_bar', false ) ), 9999 );
	}

	public static function register_menu(): void {
		register_nav_menus( array( 'avid_bar' => 'AstraVita bar (top menu on every site)' ) );
	}

	/** Whether the bar is shown on this page; the AstraVita theme hides its own header when it is. */
	public static function active(): bool {
		return ! is_admin() && (bool) apply_filters( 'avtp_show_bar', true );
	}

	public static function is_kid(): bool {
		return class_exists( 'AVID_Kids' ) && AVID_Kids::is_kid();
	}

	public static function main_id(): int {
		return is_multisite() ? get_main_site_id() : get_current_blog_id();
	}

	public static function main_url( string $path = '/' ): string {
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
			'voice'        => 'votes',
			'listings'     => 'market',
			'classifieds'  => 'market',
			'quests'       => 'medals',
			'create-page'  => 'newpage',
			'ask-people'   => 'ask',
			'share'        => 'planner',
			'share-statistics' => 'stats',
			'print-shops'  => 'printshop',
			'printers'     => 'near',
			'organizations' => 'organisations',
			'fund'         => 'funding',
			'donate'       => 'funding',
			'kids-space'   => 'kids',
			'children'     => 'kids',
			'life-curriculum' => 'learn',
			'curriculum'   => 'learn',
			'advertise'    => 'ads',
			'contest'      => 'contests',
			'to-do'        => 'projects',
			'todo'         => 'projects',
		);
		$slug  = (string) preg_replace( '/-\d+$/', '', $slug ); // "links-2" is still "links".
		$slug  = $other[ $slug ] ?? $slug;
		if ( str_ends_with( $path, '/my-site' ) || str_contains( $url, 'page=avsn-my-site' ) ) {
			$slug = 'site';
		}
		return isset( self::ICONS[ $slug ] ) ? $slug : 'star';
	}

	/** A place without a picture of its own: the first letter of its name, so that such places do not all look the same. */
	private static function letter( string $label ): string {
		$first = mb_substr( trim( wp_strip_all_tags( $label ) ), 0, 1 );
		return 'letter-' . ( function_exists( 'mb_strtoupper' ) ? mb_strtoupper( $first ) : strtoupper( $first ) ); // WordPress brings its own mb_substr, not this one.
	}

	public static function icon( string $name ): string {
		if ( str_starts_with( $name, 'letter-' ) ) {
			return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><text x="12" y="16.300" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" stroke="none">' . esc_html( mb_substr( $name, 7 ) ) . '</text></svg>';
		}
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
		if ( ! is_user_logged_in() && is_main_site() ) { // See who() and the end of bar.js.
			wp_localize_script( 'avtp-bar', 'AVTPWHO', array( 'url' => admin_url( 'admin-ajax.php?action=avtp_who' ) ) );
		}
		if ( is_multisite() ) { // Between the sites of the network.
			wp_enqueue_script( 'avtp-go', AVTP_URL . 'assets/go.js', array( 'avtp-bar' ), AVTP_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
			wp_localize_script( 'avtp-go', 'AVTP_GO', array( 'host' => (string) wp_parse_url( get_home_url( self::main_id(), '/' ), PHP_URL_HOST ) ) );
			if ( ! function_exists( 'astravita_ajax_on' ) ) { // Another theme: pages fade into each other, and the bar stands still.
				wp_add_inline_style( 'avtp-bar', '@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}#avtp-bar{view-transition-name:avtp-bar}}' );
			}
		}
		if ( ! self::is_kid() ) {
			wp_enqueue_script( 'avtp-deep', AVTP_URL . 'assets/deep.js', array( 'avtp-bar' ), AVTP_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
		}
		if ( is_user_logged_in() && ! self::is_kid() ) {
			wp_enqueue_script( 'avtp-news', AVTP_URL . 'assets/news.js', array( 'avtp-bar' ), AVTP_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
			wp_localize_script(
				'avtp-bar',
				'AVTP',
				array(
					'counts'   => esc_url_raw( rest_url( 'avtp/v1/counts' ) ),
					'panel'    => esc_url_raw( rest_url( 'avtp/v1/panel/' ) ),
					'nonce'    => wp_create_nonce( 'wp_rest' ),
					'today'    => esc_url_raw( rest_url( 'avtp/v1/today' ) ),
					'api'      => esc_url_raw( rest_url( 'avtp/v1/' ) ),
					'icons'    => array_map( array( __CLASS__, 'icon' ), array( 'members' => 'members', 'chat' => 'chat', 'groups' => 'groups', 'share' => 'share', 'medals' => 'medals', 'needs' => 'needs', 'votes' => 'votes', 'projects' => 'projects', 'bell' => 'bell' ) ),
					'interval' => (int) apply_filters( 'avtp_counts_interval', 30 ) * 1000,
				)
			);
		}
	}

	/** Sites of the network may make each other's pages ready before the click (assets/go.js). Browsers allow it only to sites of the same domain. */
	public static function may_prepare(): void {
		if ( is_multisite() && ! headers_sent() && self::active() ) {
			header( 'Supports-Loading-Mode: credentialed-prerender' );
		}
	}

	/** "Am I logged in?" A page from a cache cannot know it. Answers only yes or no. */
	public static function who(): void {
		nocache_headers();
		wp_send_json( array( 'in' => is_user_logged_in() ) );
	}

	/** Push the page down by the bar height (plus the admin bar when it shows). */
	/** The bar's file of looks, made by the AstraVita theme: colours and form for html[data-look=…]. '' without that theme. */
	public static function look_file( bool $path = false ): string {
		$name  = (string) get_blog_option( self::main_id(), 'template' );
		$theme = wp_get_theme( $name );
		$file  = $theme->exists() ? $theme->get_template_directory() . '/assets/css/bar.css' : '';
		if ( ! $file || ! is_readable( $file ) ) {
			return '';
		}
		return $path ? $file : add_query_arg( 'ver', $theme->get( 'Version' ), $theme->get_template_directory_uri() . '/assets/css/bar.css' );
	}

	/** On sites with another theme the bar wears the look too. */
	public static function look(): void {
		if ( self::active() && ! wp_style_is( 'astravita-bar', 'enqueued' ) && self::look_file() ) {
			wp_enqueue_style( 'avtp-look', self::look_file(), array( 'avtp-bar' ), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters -- the theme's version is in the address.
		}
	}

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
		static $kept = array(); // The theme asks for the same list.
		$key = get_current_user_id() . ( self::$embed ? 'e' : '' );
		return $kept[ $key ] ?? ( $kept[ $key ] = self::find_items() );
	}

	private static function find_items(): array {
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
				$link   = array( 'label' => $item->title, 'url' => $item->url, 'icon' => $icon, 'about' => trim( wp_strip_all_tags( (string) $item->description ) ), 'tab' => in_array( 'tab', (array) $item->classes, true ) );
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
			if ( function_exists( 'bp_is_active' ) && bp_is_active( 'groups' ) && ! in_array( 'groups', array_column( array_merge( $items, ...array_values( array_filter( array_column( $items, 'children' ) ) ) ), 'icon' ), true ) ) {
				$items[] = array( 'label' => 'Groups', 'url' => self::groups_url(), 'icon' => 'groups' ); // Often forgotten in the menu, and nothing else leads there.
			}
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
		return self::tidy( (array) apply_filters( 'avtp_bar_items', $items ) );
	}

	/**
	 * WordPress adds every new page to the menu by itself. So here: no links to log in or
	 * register (the bar has buttons for that), no second copy of the same page ("links-2"
	 * beside "links"), and an icon for links that came without one.
	 */
	private static function tidy( array $items ): array {
		$parts = static function ( array $item ): array {
			$path = trim( (string) wp_parse_url( (string) ( $item['url'] ?? '' ), PHP_URL_PATH ), '/' );
			return array( strtolower( trim( (string) ( $item['label'] ?? '' ) ) ) . '|' . preg_replace( '/-\d+$/', '', $path ), $path );
		};
		$have  = array();
		$walk  = static function ( array $list ) use ( &$walk, &$have, $parts ): array {
			$out = array();
			foreach ( $list as $item ) {
				if ( ! is_array( $item ) || ! isset( $item['label'], $item['url'] ) ) {
					continue;
				}
				list( $key, $path ) = $parts( $item );
				if ( preg_match( '~(^|/)(wp-login\.php|wp-signup\.php|register|activate|cart|checkout|my-account)(-\d+)?$~', $path ) ) { // Also pages that a shop makes for itself.
					continue;
				}
				if ( 'shop' === $path && 'yes' === get_blog_option( self::main_id(), 'woocommerce_coming_soon' ) ) {
					continue; // Not before the shop is open.
				}
				if ( '' !== $path && isset( $have[ $key ] ) && $have[ $key ] !== $path ) {
					continue; // The shorter address was found first, see below.
				}
				if ( 'share' === $path && 'Share' === $item['label'] ) {
					$item['label'] = 'Plan posts'; // "Share" is the button for the page you are on.
				}
				if ( 'websites' === $path ) {
					$item['icon'] = 'websites'; // Not the same picture as "Link pages".
				}
				if ( 'star' === ( $item['icon'] ?? 'star' ) ) {
					$item['icon'] = self::icon_for( (string) $item['url'] );
				}
				if ( 'star' === $item['icon'] || ! isset( self::ICONS[ $item['icon'] ] ) ) {
					$item['icon'] = self::letter( (string) $item['label'] );
				}
				if ( ! empty( $item['children'] ) ) {
					$item['children'] = $walk( (array) $item['children'] );
				}
				$out[] = $item;
			}
			return $out;
		};
		$note = static function ( array $list ) use ( &$note, &$have, $parts ): void {
			foreach ( $list as $item ) {
				if ( is_array( $item ) ) {
					list( $key, $path ) = $parts( $item );
					if ( ! isset( $have[ $key ] ) || strlen( $path ) < strlen( $have[ $key ] ) ) {
						$have[ $key ] = $path;
					}
					$note( (array) ( $item['children'] ?? array() ) );
				}
			}
		};
		$note( $items );
		$out = array();
		foreach ( $walk( $items ) as $item ) {
			// WordPress and a plugin both added the same page: one link, with what the plugin says about it.
			$same = strtolower( trim( (string) $item['label'] ) ) . '|' . untrailingslashit( (string) $item['url'] );
			if ( isset( $out[ $same ] ) && ! in_array( (string) $item['url'], array( '', '#' ), true ) ) {
				if ( str_starts_with( (string) $out[ $same ]['icon'], 'letter-' ) ) {
					unset( $out[ $same ]['icon'] );
				}
				$out[ $same ] = array_filter( $out[ $same ] ) + $item;
				continue;
			}
			$out[ isset( $out[ $same ] ) ? $same . count( $out ) : $same ] = $item;
		}
		return array_values( $out );
	}

	/* -------------------------------------------------------------- counts */

	/** @return array{messages:int,notifications:int} */
	public static function counts( int $user_id ): array {
		$bp = function_exists( 'bp_is_active' );
		return array(
			'messages'      => $bp && bp_is_active( 'messages' ) && function_exists( 'messages_get_unread_count' ) ? (int) messages_get_unread_count( $user_id ) : -1,
			'notifications' => $bp && bp_is_active( 'notifications' ) && function_exists( 'bp_notifications_get_unread_notification_count' ) ? AVTP_News::count( $user_id ) : -1,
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
					$response = rest_ensure_response( 'messages' === $request['kind'] ? self::latest_messages( $user_id ) : AVTP_News::notices( $user_id ) );
					$response->header( 'Cache-Control', 'no-store' );
					return $response;
				},
			)
		);
	}

	/** Plain text for the panels: they are filled with textContent, never with HTML. */
	public static function plain( string $html, int $words = 24 ): string {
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

	/* -------------------------------------------------------------- render */

	public static function profile_url( int $user_id ): string {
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
	public static function is_current( string $url, bool $exact ): bool {
		if ( ! self::$embed && function_exists( 'bp_is_user' ) && did_action( 'wp' ) && bp_is_user() ) { // Somebody's profile, settings, messages. My own is none of the places; another one is among the members.
			return ! bp_is_my_profile() && untrailingslashit( $url ) === untrailingslashit( (string) bp_get_members_directory_permalink() );
		}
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

	/** Links by section, for the menu grid and the Ctrl+K menu. A link with sub-items is its own section. */
	public static function sections( array $items ): array {
		$out = array_fill_keys( array_keys( self::SECTIONS ), array() );
		foreach ( $items as $item ) {
			$children = (array) ( $item['children'] ?? array() );
			if ( $children ) {
				$name         = (string) $item['label'];
				$own          = in_array( (string) $item['url'], array( '', '#' ), true ) ? array() : array( $item );
				$out[ $name ] = array_merge( $out[ $name ] ?? array(), $own, $children );
				continue;
			}
			$section = (string) ( $item['section'] ?? '' );
			if ( '' === $section ) {
				$section = 'AstraVita';
				foreach ( self::SECTIONS as $name => $icons ) {
					if ( in_array( $item['icon'], $icons, true ) ) {
						$section = $name;
					}
				}
			}
			$out[ $section ][] = $item;
		}
		foreach ( self::SECTIONS as $name => $icons ) {
			$place = array_flip( $icons );
			usort( $out[ $name ], static fn( $x, $y ) => ( $place[ $x['icon'] ] ?? 99 ) <=> ( $place[ $y['icon'] ] ?? 99 ) );
		}
		foreach ( $out as $name => $rows ) {
			foreach ( $rows as $i => $item ) {
				$out[ $name ][ $i ]['about'] = (string) ( ( $item['about'] ?? '' ) ?: ( self::ABOUT[ $item['icon'] ] ?? '' ) );
			}
		}
		return array_filter( $out );
	}

	/** The links for the tabs in the centre. */
	private static function tabs( array $items ): array {
		$items = array_values( array_filter( $items, static fn( $i ) => ! in_array( (string) $i['url'], array( '', '#' ), true ) ) );
		$place = array_flip( self::TAB_ORDER );
		$rank  = static function ( array $i ) use ( $place ): int {
			if ( ! empty( $i['tab'] ) ) {
				return -1;
			}
			// Unknown links before About and Contact; the start page is the logo.
			return $place[ $i['icon'] ] ?? ( 'home' === $i['icon'] ? 99 : ( in_array( $i['icon'], self::SECTIONS['AstraVita'], true ) ? 60 : 50 ) );
		};
		usort( $items, static fn( $x, $y ) => $rank( $x ) <=> $rank( $y ) ); // Equal ones keep the order of the menu.
		return array_slice( $items, 0, self::TABS );
	}

	public static function is_home( string $url ): bool {
		return untrailingslashit( $url ) === untrailingslashit( self::main_url() );
	}

	public static function render(): void {
		if ( ! self::active() || ( ! self::$embed && AVTP_Embed::framed() ) ) {
			return;
		}
		$kid   = self::is_kid();
		$items = array_values( self::items() );
		$tabs  = '';
		foreach ( self::tabs( $items ) as $item ) {
			$url   = (string) $item['url'];
			$tabs .= sprintf(
				'<a href="%s"%s>%s<span class="avtp-tip">%s</span></a>',
				esc_url( $url ),
				self::is_current( $url, self::is_home( $url ) ) ? ' class="is-active" aria-current="page"' : '',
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
		echo '</div>';
		if ( ! $kid && ! self::$embed ) {
			AVTP_Sides::render( $items );
		}
		echo '</nav>';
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

	/**
	 * Things this member can make, for the menu grid and Ctrl+K. Modules add theirs to their
	 * link: 'create' => array( 'label' => 'Listing', 'url' => '…' ).
	 *
	 * @return list<array{label:string,url:string,icon:string}>
	 */
	public static function create_items( array $items ): array {
		if ( ! is_user_logged_in() || self::is_kid() ) {
			return array();
		}
		$out = array();
		if ( function_exists( 'bp_is_active' ) ) {
			if ( bp_is_active( 'activity' ) && function_exists( 'bp_get_activity_directory_permalink' ) ) {
				$out[] = array( 'label' => 'Post', 'url' => bp_get_activity_directory_permalink(), 'icon' => 'post' );
			}
			if ( bp_is_active( 'groups' ) && function_exists( 'bp_user_can_create_groups' ) && bp_user_can_create_groups() ) {
				$out[] = array( 'label' => 'Group', 'url' => function_exists( 'bp_groups_get_create_url' ) ? bp_groups_get_create_url() : trailingslashit( self::groups_url() ) . 'create/', 'icon' => 'groups' );
			}
		}
		foreach ( self::sections( $items ) as $rows ) {
			foreach ( $rows as $item ) {
				if ( ! empty( $item['create']['label'] ) && ! empty( $item['create']['url'] ) ) {
					$out[] = array( 'label' => (string) $item['create']['label'], 'url' => (string) $item['create']['url'], 'icon' => (string) $item['icon'] );
				}
			}
		}
		return $out;
	}

	/** The front page, which tells what AstraVita is. Members begin at the feed, so nothing else leads them there. */
	public static function welcome(): string {
		return add_query_arg( 'welcome', '', get_home_url( self::main_id(), '/' ) );
	}

	private static function about(): string {
		return self::row( self::welcome(), 'info', 'About AstraVita', 'Front page and how to begin', did_action( 'wp' ) && is_main_site() && is_front_page() );
	}

	private static function render_grid( bool $kid, array $items ): void {
		$links = '';
		foreach ( self::sections( $items ) as $name => $rows ) {
			$links .= sprintf( '<section class="avtp-sec avtp-sec--%s"><h3>%s</h3>', esc_attr( sanitize_title( $name ) ), esc_html( $name ) );
			foreach ( $rows as $item ) {
				$url = (string) $item['url'];
				if ( self::is_home( $url ) && ! $kid ) {
					continue; // The logo.
				}
				if ( 'AstraVita' === $name && ! $kid && str_ends_with( untrailingslashit( (string) wp_parse_url( $url, PHP_URL_PATH ) ), '/about' ) ) {
					continue; // The front page below says it all, and leads to the long text.
				}
				$links .= self::row( $url, (string) $item['icon'], (string) $item['label'], (string) $item['about'], self::is_current( $url, self::is_home( $url ) ) );
			}
			$links .= 'AstraVita' === $name && ! $kid ? self::about() : '';
			$links .= '</section>';
			$about  = ( $about ?? false ) || 'AstraVita' === $name;
		}
		$links .= $kid || ! empty( $about ) ? '' : '<section class="avtp-sec avtp-sec--astravita"><h3>AstraVita</h3>' . self::about() . '</section>';
		$create = ''; // What a member can make is behind the star.
		$user_id = get_current_user_id();
		if ( $user_id && ! $kid && is_multisite() && class_exists( 'AVID_Multisite' ) && ! AVID_Multisite::own_site_id( $user_id ) && AVID_Multisite::may_create_site( $user_id ) ) {
			$create .= AVID_Multisite::create_site_form(); // Escaped in create_site_form().
		}
		// phpcs:disable WordPress.Security.EscapeOutput -- built from escaped parts.
		echo '<details class="avtp-drop avtp-apps"><summary class="avtp-round" title="Menu" aria-label="Menu">' . self::icon( 'grid' ) . '</summary>';
		echo '<div class="avtp-menu"><h2>Menu</h2>' . ( $kid ? '' : self::search_form() );
		echo $kid || self::$embed ? '' : '<label class="avtp-find" hidden>' . self::icon( 'search' ) . '<input type="text" autocomplete="off" placeholder="Find in this menu" aria-label="Find in this menu"></label>';
		echo '' !== $create ? '<div class="avtp-create"><h3>Create</h3>' . $create . '</div>' : '';
		echo '<div class="avtp-links">' . $links . '</div><p class="avtp-note" hidden>Nothing in the menu has this name. Press Enter to search the whole site.</p>';
		echo $kid || self::$embed || is_user_logged_in() ? '' : self::ways(); // Members: in the account menu.
		echo '</div></details>';
		// phpcs:enable
	}

	/** How the screen looks: once, in the account menu of members or in the menu of visitors. */
	private static function ways(): string {
		return '<div class="avtp-create avtp-ways"><button type="button" class="avtp-chip" data-avtp-focus>' . self::icon( 'wide' ) . 'Full screen<kbd>F ↵</kbd></button><button type="button" class="avtp-chip" data-avtp-deep>' . self::icon( 'deep' ) . 'Deep thinking<kbd>D ↵</kbd></button></div>'
			. '<label class="avtp-switch"><input type="checkbox" checked data-avtp-keys><span>Typing anywhere opens the menu</span></label>'
			. ( AVTP_Sides::places() ? '<label class="avtp-switch"><input type="checkbox" checked data-avtp-sides><span>Side menus on wide screens</span></label>' : '' );
	}

	/** Messages / notifications: a link to the page, which bar.js opens as a panel. */
	private static function panel( string $kind, string $title, string $icon, string $url, int $count, string $empty ): void {
		printf(
			'<div class="avtp-drop avtp-live" data-avtp-panel="%1$s" data-empty="%7$s"><a class="avtp-round" href="%2$s" title="%3$s" aria-label="%3$s">%4$s%5$s</a><div class="avtp-menu" hidden><header><h2>%3$s</h2>%8$s</header><div class="avtp-list" aria-live="polite"></div><a class="avtp-all" href="%2$s">%6$s</a></div></div>',
			esc_attr( $kind ),
			esc_url( $url ),
			esc_attr( $title ),
			self::icon( $icon ), // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
			self::badge( $kind, $count ), // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in badge().
			esc_html( 'See all ' . strtolower( $title ) ),
			esc_attr( $empty ),
			'notifications' === $kind ? '<div class="avtp-sort" role="group" aria-label="Which ones"><button type="button" aria-pressed="true" data-avtp-only="">All</button><button type="button" aria-pressed="false" data-avtp-only="1">Unread</button></div><button type="button" class="avtp-read" data-avtp-read hidden>Mark all as read</button>' : '' // phpcs:ignore WordPress.Security.EscapeOutput -- fixed HTML.
		);
	}

	/** The official Smart-ID icon from AstraVita ID; '' while that plugin is off, because then nobody can join with Smart-ID. */
	private static function smart_id_icon(): string {
		$file = 'assets/smart-id-icon.png';
		return defined( 'AVID_FILE' ) && is_readable( plugin_dir_path( AVID_FILE ) . $file ) ? plugins_url( $file, AVID_FILE ) : '';
	}

	private static function render_right( bool $kid, array $items ): void {
		if ( ! $kid && ! self::$embed ) {
			AVTP_Sides::star_button();
			AVTP_Sides::share_button();
			echo is_user_logged_in() ? '' : '<button type="button" class="avtp-round avtp-hide" data-avtp-focus title="Full screen, without the menus (type F, then Enter)" aria-label="Full screen, without the menus">' . self::icon( 'wide' ) . '</button>'; // phpcs:ignore WordPress.Security.EscapeOutput -- fixed SVG.
		}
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
			AVTP_Sides::today_button();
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
			if ( current_user_can( 'edit_posts' ) ) {
				$links .= self::row( admin_url(), 'grid', 'Site admin' );
				$edit   = is_singular() ? (string) get_edit_post_link( get_queried_object_id(), 'raw' ) : '';
				$links .= $edit ? self::row( $edit, 'post', 'Edit this page' ) : '';
			}
			$links .= '<div class="avtp-look"><h3>Screen</h3>' . self::ways() . '</div>';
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
