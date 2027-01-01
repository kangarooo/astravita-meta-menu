<?php
defined( 'ABSPATH' ) || exit;

/**
 * What is new, for the menu:
 *
 * - the bell: who did what, unread first under "New", the rest under "Earlier"; a friend request is answered right there;
 *   a new one pops out in the corner (assets/news.js). Messages have their own list, so they are not in the bell as well;
 * - the places on the left: how many new things each has had since this browser opened it. The server only says when
 *   things were made, the same for everybody and kept for five minutes; what you have seen stays in your browser.
 *
 * Other plugins: filter avtp_news( array( icon => times, numbers or UTC dates ), $since ).
 */
final class AVTP_News {

	const DAYS  = 14;
	const TYPES = array( 'votes' => 'avv_vote', 'events' => 'avev_event', 'needs' => 'avne_need', 'pages' => 'avpg_page', 'theatre' => 'avth_story', 'market' => 'avli_listing', 'contests' => 'avct_contest' );

	public static function init(): void {
		add_action( 'rest_api_init', array( __CLASS__, 'rest' ) );
	}

	public static function rest(): void {
		$may = static fn(): bool => is_user_logged_in() && ! AVTP_Bar::is_kid();
		$say = static function ( $data ) {
			$r = rest_ensure_response( $data );
			$r->header( 'Cache-Control', 'no-store' );
			return $r;
		};
		register_rest_route( 'avtp/v1', '/news', array( 'methods' => 'GET', 'permission_callback' => $may, 'callback' => static fn() => $say( self::places() ) ) );
		register_rest_route(
			'avtp/v1',
			'/seen',
			array(
				'methods'             => 'POST',
				'permission_callback' => $may,
				'args'                => array( 'id' => array( 'type' => 'integer', 'minimum' => 0, 'default' => 0 ) ),
				'callback'            => static function ( WP_REST_Request $r ) use ( $say ) {
					$me = get_current_user_id();
					self::seen( $me, (int) $r['id'] );
					return $say( AVTP_Bar::counts( $me ) );
				},
			)
		);
		register_rest_route(
			'avtp/v1',
			'/friend',
			array(
				'methods'             => 'POST',
				'permission_callback' => $may,
				'args'                => array( 'id' => array( 'type' => 'integer', 'minimum' => 1, 'required' => true ), 'yes' => array( 'type' => 'boolean', 'required' => true ) ),
				'callback'            => static function ( WP_REST_Request $r ) use ( $say ) {
					$me = get_current_user_id();
					$f  = function_exists( 'bp_is_active' ) && bp_is_active( 'friends' ) ? new BP_Friends_Friendship( (int) $r['id'] ) : null;
					if ( ! $f || (int) $f->friend_user_id !== $me || ! empty( $f->is_confirmed ) ) { // Only the one who was asked answers.
						return new WP_Error( 'avtp_friend', 'This request is not open any more.', array( 'status' => 404 ) );
					}
					$done = $r['yes'] ? friends_accept_friendship( $f->id ) : friends_reject_friendship( $f->id );
					return $done ? $say( AVTP_Bar::counts( $me ) ) : new WP_Error( 'avtp_friend', 'That did not work. Try again.', array( 'status' => 500 ) );
				},
			)
		);
	}

	/* -------------------------------------------------------------- bell */

	/** Unread ones, without messages: those have their own button. */
	private static function unread( int $user ): array {
		return array_values( array_filter( (array) bp_notifications_get_all_notifications_for_user( $user ), static fn( $n ) => 'messages' !== $n->component_name ) );
	}

	public static function count( int $user ): int {
		return count( self::unread( $user ) );
	}

	private static function seen( int $user, int $id ): void {
		if ( ! function_exists( 'bp_notifications_get_all_notifications_for_user' ) || ! class_exists( 'BP_Notifications_Notification' ) ) {
			return;
		}
		foreach ( self::unread( $user ) as $n ) {
			if ( ( $id && (int) $n->id === $id ) || ( ! $id && 'friendship_request' !== $n->component_action ) ) { // "All read" leaves requests: they wait for an answer.
				BP_Notifications_Notification::update( array( 'is_new' => 0 ), array( 'id' => (int) $n->id, 'user_id' => $user ) );
			}
		}
		wp_cache_delete( $user, 'bp_notifications_unread_count' );
		wp_cache_delete( 'all_for_user_' . $user, 'bp_notifications' );
	}

	/** The member who did it, where the notification says so; 0 otherwise. */
	private static function who( object $n ): int {
		if ( in_array( $n->component_name, array( 'friends', 'avrf' ), true ) ) {
			return (int) $n->item_id;
		}
		return 'activity' === $n->component_name || 'new_membership_request' === $n->component_action ? (int) $n->secondary_item_id : 0;
	}

	/** @return list<array> The newest 20, read or not. */
	public static function notices( int $user ): array {
		if ( ! function_exists( 'bp_has_notifications' ) || ! bp_has_notifications( array( 'user_id' => $user, 'is_new' => 'both', 'per_page' => 30, 'page' => 1, 'order_by' => 'date_notified', 'sort_order' => 'DESC', 'search_terms' => false ) ) ) {
			return array();
		}
		$icons = array( 'friends' => 'members', 'activity' => 'chat', 'groups' => 'groups', 'avrf' => 'share', 'avmq' => 'medals', 'avne' => 'needs', 'avv' => 'votes', 'avpr' => 'projects' );
		$out   = array();
		while ( bp_the_notifications() ) {
			bp_the_notification();
			$n    = buddypress()->notifications->query_loop->notification;
			$html = bp_get_the_notification_description();
			if ( 'messages' === $n->component_name || ! is_string( $html ) || '' === trim( $html ) || count( $out ) > 19 ) {
				continue;
			}
			$who   = self::who( $n );
			$text  = AVTP_Bar::plain( $html );
			$name  = $who ? AVTP_Bar::plain( (string) bp_core_get_user_displayname( $who ) ) : '';
			$lead  = '' !== $name && str_starts_with( $text, $name ); // "Anna accepted …": the name in bold, once.
			$open  = (bool) $n->is_new;
			$asks  = $open && 'friendship_request' === $n->component_action;
			$out[] = array(
				'id'     => (int) $n->id,
				'title'  => $lead ? $name : '',
				'text'   => $lead ? ltrim( substr( $text, strlen( $name ) ) ) : $text,
				'url'    => preg_match( '/href=(["\'])(.*?)\1/i', $html, $m ) ? esc_url_raw( html_entity_decode( $m[2], ENT_QUOTES, 'UTF-8' ) ) : '',
				'image'  => $who ? esc_url_raw( (string) get_avatar_url( $who, array( 'size' => 96 ) ) ) : '',
				'icon'   => $icons[ $n->component_name ] ?? ( str_contains( $n->component_name, 'medal' ) ? 'medals' : ( str_contains( $n->component_name, 'need' ) ? 'needs' : ( str_contains( $n->component_name, 'vo' ) ? 'votes' : 'star' ) ) ),
				'time'   => human_time_diff( (int) strtotime( $n->date_notified . ' UTC' ) ),
				'unread' => $open,
				'friend' => $asks ? (int) $n->secondary_item_id : 0,
			);
		}
		return $out;
	}

	/* ------------------------------------------------------------ places */

	/** @return array<string,int[]> icon => times of new public things, newest first, at most 20 */
	public static function places(): array {
		$got = get_transient( 'avtp_news' );
		if ( is_array( $got ) ) {
			return $got;
		}
		global $wpdb;
		$from  = time() - self::DAYS * DAY_IN_SECONDS;
		$since = gmdate( 'Y-m-d H:i:s', $from );
		$out   = array();
		// phpcs:disable WordPress.DB -- small lists, kept for five minutes.
		foreach ( array_filter( self::TYPES, 'post_type_exists' ) as $icon => $type ) {
			$out[ $icon ] = $wpdb->get_col( $wpdb->prepare( "SELECT post_date_gmt FROM $wpdb->posts WHERE post_type = %s AND post_status = 'publish' AND post_password = '' AND post_date_gmt >= %s ORDER BY post_date_gmt DESC LIMIT 20", $type, $since ) );
		}
		if ( function_exists( 'buddypress' ) ) {
			$bp = buddypress();
			if ( bp_is_active( 'activity' ) ) {
				$out['activity'] = $wpdb->get_col( $wpdb->prepare( "SELECT date_recorded FROM {$bp->activity->table_name} WHERE type = 'activity_update' AND component = 'activity' AND hide_sitewide = 0 AND is_spam = 0 AND date_recorded >= %s ORDER BY date_recorded DESC LIMIT 20", $since ) );
			}
			if ( bp_is_active( 'groups' ) ) {
				$out['groups'] = $wpdb->get_col( $wpdb->prepare( "SELECT date_created FROM {$bp->groups->table_name} WHERE status = 'public' AND date_created >= %s ORDER BY date_created DESC LIMIT 20", $since ) );
			}
		}
		// phpcs:enable
		$clean = array();
		foreach ( (array) apply_filters( 'avtp_news', $out, $from ) as $icon => $times ) {
			$clean[ sanitize_key( $icon ) ] = array_slice( array_values( array_filter( array_map( static fn( $t ) => is_numeric( $t ) ? (int) $t : (int) strtotime( $t . ' UTC' ), (array) $times ) ) ), 0, 20 );
		}
		$clean = array_filter( $clean );
		set_transient( 'avtp_news', $clean, 5 * MINUTE_IN_SECONDS );
		return $clean;
	}
}
