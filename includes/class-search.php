<?php
defined( 'ABSPATH' ) || exit;

/** What is in the Ctrl+K menu, and the script that shows it. */
final class AVTP_Search {

	/** Icons the AstraVita bar does not have. */
	const ICONS = array(
		'copy'  => '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
		'link'  => '<path d="M5 12h14M13 6l6 6-6 6"/>',
		'close' => '<path d="M6 6l12 12M18 6L6 18"/>',
		'page'  => '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
	);

	public static function init(): void {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'assets' ), 20 );
		add_action( 'rest_api_init', array( 'AVTP_Search_Results', 'register' ) );
		AVTP_Search_Admin::init();
		if ( false === get_site_option( AVTP_Search_Settings::OPTION ) && is_array( get_site_option( 'avs_settings' ) ) ) {
			update_site_option( AVTP_Search_Settings::OPTION, get_site_option( 'avs_settings' ) ); // Kept when that plugin is deleted.
		}
		// AstraVita Search 0.1.0 had a menu of its own; only one may run. From 1.0.0 it adds keywords to this one.
		remove_action( 'plugins_loaded', array( 'AVS_Menu', 'init' ), 20 );
		remove_action( 'plugins_loaded', array( 'AVS_Admin', 'init' ), 20 );
		remove_action( 'rest_api_init', array( 'AVS_Results', 'register' ) );
	}

	/** Kids accounts have only the theatre; pages inside the bar's panel on other sites have the menu around them. */
	public static function active(): bool {
		$kid    = class_exists( 'AVID_Kids' ) && AVID_Kids::is_kid();
		$framed = AVTP_Embed::framed();
		return ! $kid && ! $framed && (bool) apply_filters( 'avtp_search_active', true );
	}

	public static function icon( string $name ): string {
		if ( ! isset( self::ICONS[ $name ] ) && class_exists( 'AVTP_Bar' ) ) {
			return AVTP_Bar::icon( $name );
		}
		return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . ( self::ICONS[ $name ] ?? self::ICONS['link'] ) . '</svg>';
	}

	private static function main_id(): int {
		return is_multisite() ? get_main_site_id() : get_current_blog_id();
	}

	/** One line of the menu. $kind = icon or built-in id: chooses the default keywords. */
	private static function row( string $title, string $url, string $icon, string $about = '', string $kind = '', string $id = '' ): array {
		$kind = $kind ?: $icon;
		$id   = $id ?: AVTP_Search_Settings::id( $url );
		list( $keywords, $shortcut ) = AVTP_Search_Settings::words( $id, $kind );
		return array(
			'id'       => $id,
			'title'    => html_entity_decode( wp_strip_all_tags( $title ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
			'url'      => $url,
			'icon'     => $icon,
			'about'    => html_entity_decode( $about, ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
			'keywords' => $keywords,
			'shortcut' => $shortcut,
		);
	}

	/** Links of the AstraVita bar, in the bar's own sections. */
	private static function bar_sections(): array {
		if ( ! class_exists( 'AVTP_Bar' ) ) {
			return array();
		}
		$map   = defined( 'AVTP_Bar::SECTIONS' ) ? AVTP_Bar::SECTIONS : array();
		$about = defined( 'AVTP_Bar::ABOUT' ) ? AVTP_Bar::ABOUT : array();
		$out   = array_fill_keys( array_keys( $map ), array() );
		$add   = static function ( array $item ) use ( $about ): array {
			$icon = (string) ( $item['icon'] ?? 'star' );
			return self::row( (string) $item['label'], (string) $item['url'], $icon, (string) ( ( $item['about'] ?? '' ) ?: ( $about[ $icon ] ?? '' ) ) );
		};
		foreach ( AVTP_Bar::items() as $item ) {
			$link     = ! in_array( (string) $item['url'], array( '', '#' ), true );
			$children = (array) ( $item['children'] ?? array() );
			$section  = 'AstraVita';
			if ( $children ) {
				$section = (string) $item['label'];
			} else {
				foreach ( $map as $name => $icons ) {
					$section = in_array( $item['icon'], $icons, true ) ? $name : $section;
				}
			}
			if ( $link ) {
				$out[ $section ][] = $add( $item );
			}
			foreach ( $children as $child ) {
				$out[ $section ][] = $add( $child );
			}
		}
		return $out;
	}

	/** Actions and account pages. $all: every row, for the settings screen. */
	private static function own_sections( bool $all = false ): array {
		$user   = get_current_user_id();
		$bp     = function_exists( 'bp_is_active' );
		$create = array();
		$you    = array();
		if ( $user ) {
			if ( $bp && bp_is_active( 'activity' ) && function_exists( 'bp_get_activity_directory_permalink' ) ) {
				$create[] = self::row( 'Write a post', bp_get_activity_directory_permalink(), 'post', '', 'post', 'post' );
			}
			if ( $bp && bp_is_active( 'groups' ) && function_exists( 'bp_groups_get_create_url' ) && bp_user_can_create_groups() ) {
				$create[] = self::row( 'Create a group', bp_groups_get_create_url(), 'groups', '', 'group', 'group' );
			}
			if ( function_exists( 'bp_members_get_user_url' ) ) {
				$profile = trailingslashit( bp_members_get_user_url( $user ) );
				$you[]   = self::row( 'Your profile', $profile, 'members', '', 'profile', 'profile' );
				if ( bp_is_active( 'messages' ) ) {
					$you[] = self::row( 'Messages', $profile . 'messages/', 'chat', '', 'messages', 'messages' );
				}
				if ( bp_is_active( 'notifications' ) ) {
					$you[] = self::row( 'Notifications', $profile . 'notifications/', 'bell', '', 'notifications', 'notifications' );
				}
			}
			$site = is_multisite() && class_exists( 'AVID_Multisite' ) ? (int) AVID_Multisite::own_site_id( $user ) : 0;
			if ( $site || $all ) {
				$you[] = self::row( 'My site', get_home_url( $site ?: self::main_id(), '/' ), 'site', '', 'site', 'site' );
			}
			$you[] = self::row( 'Settings & Smart-ID', get_admin_url( self::main_id(), 'profile.php' ), 'settings', '', 'settings', 'settings' );
			$you[] = self::row( 'Log out', html_entity_decode( wp_logout_url( get_home_url( self::main_id(), '/' ) ) ), 'logout', '', 'logout', 'logout' );
		}
		if ( ! $user || $all ) {
			$you[] = self::row( 'Log in', get_site_url( self::main_id(), 'wp-login.php', 'login' ), 'members', '', 'login', 'login' );
			$you[] = self::row( 'Join AstraVita', is_multisite() ? network_site_url( 'wp-signup.php' ) : wp_registration_url(), 'join', '', 'signup', 'signup' );
		}
		return array(
			'Create'    => $create,
			'You'       => $you,
			'This page' => array( self::row( 'Copy the link to this page', '#copy', 'copy', '', 'copy', 'copy' ) ),
		);
	}

	/** Links added on the settings screen, for this visitor. */
	private static function added(): array {
		$rows = array();
		foreach ( AVTP_Search_Settings::get()['links'] as $link ) {
			$who = (string) ( $link['who'] ?? 'all' );
			if ( ( 'in' === $who && ! is_user_logged_in() ) || ( 'out' === $who && is_user_logged_in() ) ) {
				continue;
			}
			$url    = (string) $link['url'];
			$rows[] = array(
				'id'       => 'own',
				'title'    => (string) $link['title'],
				'url'      => str_starts_with( $url, '/' ) ? get_home_url( self::main_id(), $url ) : $url,
				'icon'     => 'link',
				'about'    => (string) $link['about'],
				'keywords' => (string) $link['keywords'],
				'shortcut' => (string) $link['shortcut'],
			);
		}
		return $rows;
	}

	/** @return array<string,list<array>> section name => rows */
	public static function sections( bool $all = false ): array {
		$out = self::bar_sections();
		if ( ! $all && self::added() ) {
			$out['More'] = array_merge( $out['More'] ?? array(), self::added() );
		}
		foreach ( self::own_sections( $all ) as $name => $rows ) {
			$out[ $name ] = array_merge( $out[ $name ] ?? array(), $rows );
		}
		return array_filter( (array) apply_filters( 'avtp_search_sections', $out, $all ) );
	}

	/** Settings for search.js. $embed: the bar on a page outside WordPress, where the visitor is nobody. */
	public static function config( bool $embed = false ): array {
		$settings = AVTP_Search_Settings::get();
		$sections = array();
		$icons    = array( 'search' => self::icon( 'search' ), 'close' => self::icon( 'close' ), 'page' => self::icon( 'page' ), 'groups' => self::icon( 'groups' ), 'members' => self::icon( 'members' ) );
		foreach ( self::sections() as $name => $rows ) {
			$list = array();
			foreach ( $rows as $row ) {
				unset( $row['id'] );
				$icons[ $row['icon'] ] = $icons[ $row['icon'] ] ?? self::icon( $row['icon'] );
				$row['url']            = '#copy' === $row['url'] ? '#copy' : esc_url_raw( $row['url'] );
				if ( $embed ) {
					$row['shortcut'] = ''; // Plain keys belong to the page itself there; only Ctrl+K is ours.
				}
				$list[] = $row;
			}
			$sections[] = array( 'name' => (string) $name, 'rows' => $list );
		}
		return array(
			'open'     => $settings['open'],
			'start'    => ! $embed && is_main_site() && is_front_page() && ! is_paged() ? $settings['start'] : 'off',
			'sections' => $sections,
			'icons'    => $icons,
			'rest'     => esc_url_raw( $embed ? get_rest_url( self::main_id(), 'avtp/v1/search' ) : rest_url( 'avtp/v1/search' ) ),
			'nonce'    => is_user_logged_in() ? wp_create_nonce( 'wp_rest' ) : '',
			'all'      => esc_url_raw( get_home_url( self::main_id(), '/' ) ),
		);
	}

	public static function assets(): void {
		if ( ! AVTP_Bar::active() || ! self::active() ) {
			return;
		}
		wp_enqueue_style( 'avtp-search', AVTP_URL . 'assets/search.css', array( 'avtp-bar' ), AVTP_VERSION );
		wp_enqueue_script( 'avtp-search', AVTP_URL . 'assets/search.js', array(), AVTP_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
		wp_add_inline_script( 'avtp-search', 'window.AVTP_SEARCH=' . wp_json_encode( self::config(), JSON_HEX_TAG | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) . ';', 'before' );
	}
}
