<?php
defined( 'ABSPATH' ) || exit;

/** Live results while typing: members, groups and published pages of the main site. */
final class AVTP_Search_Results {

	const LIMIT = 5;

	public static function register(): void {
		register_rest_route(
			'avtp/v1',
			'/search',
			array(
				'methods'             => 'GET',
				'permission_callback' => static fn() => AVTP_Search::active(),
				'args'                => array( 'q' => array( 'type' => 'string', 'required' => true ) ),
				'callback'            => array( __CLASS__, 'search' ),
			)
		);
	}

	public static function search( WP_REST_Request $request ): WP_REST_Response {
		$q    = mb_substr( trim( sanitize_text_field( (string) $request['q'] ) ), 0, 60 );
		$list = array();
		if ( mb_strlen( $q ) >= 2 ) {
			$list = array_filter(
				array(
					'Members' => self::members( $q ),
					'Groups'  => self::groups( $q ),
					'Pages'   => self::pages( $q ),
				)
			);
		}
		$out = array();
		foreach ( $list as $name => $rows ) {
			$out[] = array( 'name' => $name, 'rows' => $rows );
		}
		$response = rest_ensure_response( $out );
		$response->header( 'Cache-Control', 'no-store' );
		return $response;
	}

	private static function row( string $title, string $url, string $icon, string $about = '', string $image = '' ): array {
		return array(
			'title' => html_entity_decode( wp_strip_all_tags( $title ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
			'url'   => esc_url_raw( $url ),
			'icon'  => $icon,
			'about' => html_entity_decode( wp_strip_all_tags( $about ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ),
			'image' => esc_url_raw( $image ),
		);
	}

	/** BuddyPress can be closed to visitors; then its people and groups are not shown here either. */
	private static function may_view( string $component ): bool {
		return function_exists( 'bp_is_active' ) && ( 'members' === $component || bp_is_active( $component ) )
			&& ( ! function_exists( 'bp_current_user_can' ) || is_user_logged_in() || bp_current_user_can( 'bp_view', array( 'bp_component' => $component ) ) );
	}

	private static function members( string $q ): array {
		if ( ! self::may_view( 'members' ) || ! function_exists( 'bp_members_get_user_url' ) ) {
			return array();
		}
		$found = bp_core_get_users( array( 'type' => 'alphabetical', 'search_terms' => $q, 'per_page' => 20, 'populate_extras' => false ) );
		$rows  = array();
		foreach ( (array) ( $found['users'] ?? array() ) as $user ) {
			$id = (int) $user->ID;
			if ( class_exists( 'AVID_Kids' ) && AVID_Kids::is_kid( $id ) ) {
				continue; // Children are never shown in search.
			}
			$rows[] = self::row( bp_core_get_user_displayname( $id ), bp_members_get_user_url( $id ), 'members', '', (string) get_avatar_url( $id, array( 'size' => 80 ) ) );
			if ( count( $rows ) >= self::LIMIT ) {
				break;
			}
		}
		return $rows;
	}

	private static function groups( string $q ): array {
		if ( ! self::may_view( 'groups' ) || ! function_exists( 'groups_get_groups' ) || ! function_exists( 'bp_get_group_url' ) ) {
			return array();
		}
		$found = groups_get_groups( array( 'search_terms' => $q, 'per_page' => self::LIMIT, 'show_hidden' => false, 'type' => 'active' ) );
		$rows  = array();
		foreach ( (array) ( $found['groups'] ?? array() ) as $group ) {
			$rows[] = self::row( (string) $group->name, bp_get_group_url( $group ), 'groups', wp_trim_words( (string) $group->description, 10, '…' ) );
		}
		return $rows;
	}

	private static function pages( string $q ): array {
		$switched = is_multisite() && ! is_main_site();
		if ( $switched ) {
			switch_to_blog( get_main_site_id() );
		}
		$types = array_diff( array_values( get_post_types( array( 'public' => true, 'exclude_from_search' => false ) ) ), array( 'attachment', 'buddypress' ) );
		$query = new WP_Query(
			array(
				's'                   => $q,
				'post_type'           => $types,
				'post_status'         => 'publish',
				'has_password'        => false,
				'posts_per_page'      => self::LIMIT,
				'no_found_rows'       => true,
				'ignore_sticky_posts' => true,
			)
		);
		$rows  = array();
		foreach ( $query->posts as $post ) {
			$type   = get_post_type_object( $post->post_type );
			$rows[] = self::row( get_the_title( $post ), (string) get_permalink( $post ), 'page', $type && 'page' !== $post->post_type ? (string) $type->labels->singular_name : '' );
		}
		if ( $switched ) {
			restore_current_blog();
		}
		return $rows;
	}
}
