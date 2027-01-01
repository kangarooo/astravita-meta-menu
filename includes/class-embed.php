<?php
defined( 'ABSPATH' ) || exit;

/**
 * The bar on pages outside WordPress, e.g. a member's GitHub Pages site:
 *
 *   <script src="https://astravita.pro/astravita-bar.js" defer></script>
 *
 * (code() adds a fallback: the last saved copy, embed/astravita-bar.js in the repo.)
 *
 * That address is built here from the same menu, HTML and CSS as the normal bar,
 * so a change in this plugin or in the menu appears on those pages by itself.
 *
 * The script always holds the logged-out bar: the page around it belongs to the
 * member, and its code must never see who is visiting.
 *
 * Menu links open in a panel under the bar without reloading the page. The panel
 * is a frame with ?avtp_framed=1, where the visitor counts as logged out, so the
 * page around it can neither read anything nor trick a member into clicking.
 */
final class AVTP_Embed {

	private const FILE  = 'astravita-bar.js';
	private const FONTS = array( 'unbounded-latin', 'unbounded-latin-ext', 'manrope-latin', 'manrope-latin-ext' );

	public static function init(): void {
		add_action( 'wp_loaded', array( __CLASS__, 'serve' ), 1 );
		add_filter( 'determine_current_user', array( __CLASS__, 'framed_user' ), PHP_INT_MAX );
		add_filter( 'show_admin_bar', static fn( $show ) => $show && ! self::framed(), PHP_INT_MAX );
		add_action( 'send_headers', array( __CLASS__, 'framed_headers' ) );
		add_action( 'wp_head', array( __CLASS__, 'framed_script' ), 1 );
	}

	public static function url(): string {
		return get_home_url( is_multisite() ? get_main_site_id() : null, '/' . self::FILE );
	}

	/** A saved copy of the script in the plugin's own repository, for when our server is down. */
	public const FALLBACK = 'https://cdn.jsdelivr.net/gh/kangarooo/astravita-meta-menu@main/embed/astravita-bar.js';

	/** The line members paste into their page. */
	public static function code(): string {
		return '<script src="' . esc_url( self::url() ) . '" onerror="var s=document.createElement(\'script\');s.src=\'' . self::FALLBACK . '\';document.head.appendChild(s)" defer></script>';
	}

	/* -------------------------------------------------------- the script */

	public static function serve(): void {
		if ( is_multisite() && ! is_main_site() ) {
			return;
		}
		$path = (string) wp_parse_url( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- only compared.
		if ( (string) wp_parse_url( self::url(), PHP_URL_PATH ) !== $path ) {
			return;
		}
		$font = isset( $_GET['font'] ) && is_string( $_GET['font'] ) ? $_GET['font'] : ''; // phpcs:ignore WordPress.Security -- checked against a fixed list.
		header( 'Access-Control-Allow-Origin: *' );
		header( 'Cross-Origin-Resource-Policy: cross-origin' );
		header( 'X-Content-Type-Options: nosniff' );
		if ( '' !== $font ) {
			if ( ! in_array( $font, self::FONTS, true ) ) {
				status_header( 404 );
				exit;
			}
			status_header( 200 );
			header( 'Content-Type: font/woff2' );
			header( 'Cache-Control: public, max-age=31536000, immutable' );
			readfile( AVTP_DIR . "assets/fonts/$font.woff2" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			exit;
		}
		wp_set_current_user( 0 );
		$js   = self::script();
		$etag = '"' . md5( $js ) . '"';
		header( 'Content-Type: application/javascript; charset=utf-8' );
		// "private": otherwise Cloudflare keeps it and tells browsers to keep it for 4 hours.
		header( 'Cache-Control: private, max-age=300' );
		header( 'X-LiteSpeed-Cache-Control: no-cache' );
		header( 'ETag: ' . $etag );
		if ( trim( (string) ( $_SERVER['HTTP_IF_NONE_MATCH'] ?? '' ) ) === $etag ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- only compared.
			status_header( 304 );
			exit;
		}
		status_header( 200 );
		echo $js; // phpcs:ignore WordPress.Security.EscapeOutput -- JavaScript; the data in it is JSON.
		exit;
	}

	public static function script(): string {
		$css = (string) file_get_contents( AVTP_DIR . 'assets/bar.css' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$css = (string) preg_replace_callback(
			'~url\(fonts/([a-z-]+)\.woff2\)~',
			static fn( array $m ): string => 'url("' . self::url() . '?font=' . $m[1] . '")',
			$css
		);
		// "rem" depends on the page around the bar; there it must not change our sizes.
		$css = (string) preg_replace_callback( '/(\d*\.?\d+)rem\b/', static fn( array $m ): string => round( (float) $m[1] * 16, 2 ) . 'px', $css );
		// The looks of the theme. In the bar's own tree the look is said on its host element.
		$look = AVTP_Bar::look_file( true ) ? (string) file_get_contents( AVTP_Bar::look_file( true ) ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions
		$look = (string) preg_replace( '/html((?:\[data-look=\w+\]|:is\((?:\[data-look=\w+\],?)+\)))/', ':host($1)', $look );
		// Fonts only load from the page itself, not from inside the bar's own shadow tree.
		preg_match_all( '/@font-face\s*\{[^}]*\}/', $css, $faces );
		$config = array(
			'home'   => get_home_url( is_multisite() ? get_main_site_id() : null, '/' ),
			'height' => AVTP_Bar::HEIGHT,
			'fonts'  => implode( '', $faces[0] ),
			'css'    => str_replace( $faces[0], '', $css ) . (string) file_get_contents( AVTP_DIR . 'assets/search.css' ) . (string) file_get_contents( AVTP_DIR . 'assets/embed.css' ) . $look, // phpcs:ignore WordPress.WP.AlternativeFunctions
			'html'   => AVTP_Bar::html_for_embed(),
			'back'   => AVTP_Bar::icon( 'back' ),
			'full'   => AVTP_Bar::icon( 'full' ),
			'search' => AVTP_Search::active() ? AVTP_Search::config( true ) : null,
		);
		return "/* AstraVita bar. Made by the AstraVita menu plugin; do not copy, link to it. */\n"
			// Add-ons of the Ctrl+K menu, e.g. keywords from AstraVita Search. Always for a logged-out visitor.
			. ( $config['search'] ? (string) apply_filters( 'avtp_embed_search_js', '' ) : '' )
			. file_get_contents( AVTP_DIR . 'assets/search.js' ) . "\n(" // phpcs:ignore WordPress.WP.AlternativeFunctions
			. rtrim( (string) file_get_contents( AVTP_DIR . 'assets/embed.js' ), "; \n" ) // phpcs:ignore WordPress.WP.AlternativeFunctions
			. ')(' . wp_json_encode( $config, JSON_HEX_TAG | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) . ");\n";
	}

	/* --------------------------------------------------- pages in the panel */

	/** A page shown in the panel, or a background request made by such a page. */
	public static function framed(): bool {
		if ( isset( $_GET['avtp_framed'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return true;
		}
		if ( ! wp_doing_ajax() && ! str_contains( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), '/' . rest_get_url_prefix() . '/' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- only compared.
			return false;
		}
		parse_str( (string) wp_parse_url( (string) ( $_SERVER['HTTP_REFERER'] ?? '' ), PHP_URL_QUERY ), $from ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		return isset( $from['avtp_framed'] );
	}

	public static function framed_user( $user_id ) {
		return self::framed() ? 0 : $user_id;
	}

	public static function framed_headers(): void {
		if ( self::framed() ) {
			header( 'X-Robots-Tag: noindex' );
			header( 'Referrer-Policy: same-origin' ); // Background requests must show that they come from the panel.
		}
	}

	public static function framed_script(): void {
		if ( self::framed() ) {
			echo '<script>window.AVTP_OPEN=' . wp_json_encode( AVTP_Search_Settings::get()['open'] ) . ';' . file_get_contents( AVTP_DIR . 'assets/framed.js' ) . "</script>\n"; // phpcs:ignore WordPress -- our own file.
		}
	}
}
