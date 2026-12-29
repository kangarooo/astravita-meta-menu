<?php
defined( 'ABSPATH' ) || exit;

/** Search & shortcuts: one screen in Network Admin (or in the dashboard of a single site). */
final class AVTP_Search_Admin {

	const PAGE = 'avs-search';

	public static function init(): void {
		add_action( is_multisite() ? 'network_admin_menu' : 'admin_menu', array( __CLASS__, 'menu' ) );
	}

	private static function cap(): string {
		return is_multisite() ? 'manage_network_options' : 'manage_options';
	}

	public static function menu(): void {
		$hook = add_menu_page( 'Search & shortcuts', 'Search', self::cap(), self::PAGE, array( __CLASS__, 'page' ), 'dashicons-search', 59 );
		add_action( 'load-' . $hook, array( __CLASS__, 'save' ) );
	}

	/** Rows that already exist: section => rows, without repeats. */
	private static function existing(): array {
		$out  = array();
		$seen = array();
		foreach ( AVTP_Search::sections( true ) as $name => $rows ) {
			foreach ( $rows as $row ) {
				if ( ! isset( $seen[ $row['id'] ] ) ) {
					$seen[ $row['id'] ] = true;
					$out[ $name ][]     = $row;
				}
			}
		}
		return $out;
	}

	public static function save(): void {
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			return;
		}
		if ( ! current_user_can( self::cap() ) ) {
			wp_die( 'You are not allowed to change these settings.' );
		}
		check_admin_referer( 'avs_save' );
		$in    = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- cleaned field by field below.
		$text  = static fn( $value ): string => is_string( $value ) ? $value : '';
		$bad   = array();
		$short = static function ( $value ) use ( $text, &$bad ): string {
			$clean = AVTP_Search_Settings::shortcut( $text( $value ) );
			if ( '' === $clean && '' !== trim( $text( $value ) ) ) {
				$bad[] = sanitize_text_field( $text( $value ) );
			}
			return $clean;
		};
		$old   = AVTP_Search_Settings::get();
		$open  = $short( $in['open'] ?? '' );
		$start = $text( $in['start'] ?? '' );
		$new   = array(
			'open'  => str_contains( $open, '+' ) ? $open : $old['open'],
			'start' => in_array( $start, array( 'always', 'session', 'off' ), true ) ? $start : 'always',
			'words' => $old['words'], // Links that are not on the screen now keep their words.
			'links' => array(),
		);
		foreach ( (array) ( $in['words'] ?? array() ) as $row ) {
			$id = is_array( $row ) ? sanitize_text_field( $text( $row['id'] ?? '' ) ) : '';
			if ( '' === $id ) {
				continue;
			}
			$words   = array( AVTP_Search_Settings::keywords( $text( $row['keywords'] ?? '' ) ), $short( $row['shortcut'] ?? '' ) );
			$default = AVTP_Search_Settings::DEFAULTS[ sanitize_key( $text( $row['kind'] ?? '' ) ) ] ?? array( '', '' );
			if ( $words === $default ) {
				unset( $new['words'][ $id ] );
			} else {
				$new['words'][ $id ] = $words;
			}
		}
		foreach ( (array) ( $in['links'] ?? array() ) as $row ) {
			if ( ! is_array( $row ) ) {
				continue;
			}
			$title = sanitize_text_field( $text( $row['title'] ?? '' ) );
			$url   = trim( $text( $row['url'] ?? '' ) );
			if ( '' === $title && '' === $url ) {
				continue;
			}
			$url = preg_match( '~^/(?!/)~', $url ) ? sanitize_url( $url ) : sanitize_url( $url, array( 'http', 'https', 'mailto', 'tel' ) );
			if ( '' === $title || '' === $url ) {
				$bad[] = '' !== $title ? $title : 'link without a name';
				continue;
			}
			$who            = $text( $row['who'] ?? '' );
			$new['links'][] = array(
				'title'    => $title,
				'url'      => $url,
				'about'    => sanitize_text_field( $text( $row['about'] ?? '' ) ),
				'keywords' => AVTP_Search_Settings::keywords( $text( $row['keywords'] ?? '' ) ),
				'shortcut' => $short( $row['shortcut'] ?? '' ),
				'who'      => in_array( $who, array( 'in', 'out' ), true ) ? $who : 'all',
			);
		}
		update_site_option( AVTP_Search_Settings::OPTION, $new );
		set_site_transient( 'avs_bad_' . get_current_user_id(), $bad, 60 );
		wp_safe_redirect( add_query_arg( array( 'page' => self::PAGE, 'saved' => 1 ), self_admin_url( 'admin.php' ) ) );
		exit;
	}

	/** Shortcuts used twice, or hidden behind a shorter one ("g m" hides "g m x"). */
	private static function clashes( array $rows, string $open ): array {
		$used = array( $open => array( 'Open the menu' ) );
		foreach ( $rows as $row ) {
			if ( '' !== $row['shortcut'] ) {
				$used[ $row['shortcut'] ][] = $row['title'];
			}
		}
		$out = array();
		foreach ( $used as $key => $titles ) {
			if ( count( $titles ) > 1 ) {
				$out[] = $key . ': ' . implode( ', ', $titles );
			}
			foreach ( array_keys( $used ) as $other ) {
				if ( str_starts_with( (string) $other, $key . ' ' ) ) {
					$out[] = "$key hides $other";
				}
			}
		}
		return $out;
	}

	private static function link_row( string $n, array $link ): string {
		$field = static fn( string $key, string $label, string $hint = '' ): string => sprintf( '<td><input type="text" name="links[%s][%s]" value="%s" aria-label="%s" placeholder="%s"></td>', esc_attr( $n ), $key, esc_attr( (string) ( $link[ $key ] ?? '' ) ), esc_attr( $label ), esc_attr( $hint ) );
		$who   = '';
		foreach ( array( 'all' => 'Everyone', 'in' => 'Members', 'out' => 'Visitors' ) as $key => $label ) {
			$who .= sprintf( '<option value="%s"%s>%s</option>', $key, selected( $link['who'] ?? 'all', $key, false ), $label );
		}
		return '<tr>' . $field( 'title', 'Name', 'Cat houses' ) . $field( 'url', 'Address', '/cat-houses/' ) . $field( 'about', 'Description' ) . $field( 'keywords', 'Keywords', 'cats, kaķi' ) . $field( 'shortcut', 'Shortcut', 'g k' )
			. sprintf( '<td><select name="links[%s][who]" aria-label="Who sees it">%s</select></td><td><button type="button" class="button-link-delete avs-remove">Remove</button></td></tr>', esc_attr( $n ), $who );
	}

	public static function page(): void {
		$set    = AVTP_Search_Settings::get();
		$groups = self::existing();
		$flat   = array_merge( $groups ? array_merge( ...array_values( $groups ) ) : array(), $set['links'] );
		$bad    = isset( $_GET['saved'] ) ? get_site_transient( 'avs_bad_' . get_current_user_id() ) : array(); // phpcs:ignore WordPress.Security.NonceVerification -- only a message.
		$clash  = self::clashes( $flat, $set['open'] );
		$kinds  = array( 'profile', 'messages', 'notifications', 'login', 'signup', 'group' );

		echo '<div class="wrap avs"><h1>Search & shortcuts</h1>';
		if ( isset( $_GET['saved'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			echo '<div class="notice notice-success is-dismissible"><p>Saved.</p></div>';
		}
		if ( $bad ) {
			echo '<div class="notice notice-warning"><p>Not saved, because they can’t be used: <b>' . esc_html( implode( ' · ', (array) $bad ) ) . '</b>. A shortcut is two or three keys one after another (g m), or a key with Ctrl or Alt (alt+m). A link needs a name and an address.</p></div>';
		}
		if ( $clash ) {
			echo '<div class="notice notice-warning"><p>Shortcuts used more than once, so only the first link opens: <b>' . esc_html( implode( ' · ', $clash ) ) . '</b></p></div>';
		}
		echo '<form method="post">';
		wp_nonce_field( 'avs_save' );
		echo '<table class="form-table"><tr><th><label for="avs-open">Open the menu with</label></th><td><input id="avs-open" name="open" type="text" class="regular-text" style="width:10em" value="' . esc_attr( $set['open'] ) . '"><p class="description">On a Mac, Ctrl also means ⌘.</p></td></tr><tr><th>On the main page</th><td>';
		foreach ( array( 'always' => 'Start with the menu open every time', 'session' => 'Start open once per visit', 'off' => 'Start closed' ) as $key => $label ) {
			printf( '<label style="display:block;margin-bottom:6px"><input type="radio" name="start" value="%s"%s> %s</label>', esc_attr( $key ), checked( $set['start'], $key, false ), esc_html( $label ) );
		}
		echo '</td></tr></table>';

		echo '<h2>Links in the menu</h2><p>Separate keywords with commas. Letters with and without marks find the same thing: <code>zinas</code> finds <code>ziņas</code>. The links themselves are changed in the main site’s Appearance → Menus.</p>';
		echo '<table class="widefat striped"><thead><tr><th>Link</th><th>Keywords</th><th class="avs-key">Shortcut</th></tr></thead><tbody>';
		$i = 0;
		foreach ( $groups as $name => $rows ) {
			echo '<tr><th colspan="3"><b>' . esc_html( $name ) . '</b></th></tr>';
			foreach ( $rows as $row ) {
				$kind = str_starts_with( $row['id'], 'u:' ) ? $row['icon'] : $row['id'];
				printf(
					'<tr><td>%2$s<input type="hidden" name="words[%1$d][id]" value="%3$s"><input type="hidden" name="words[%1$d][kind]" value="%4$s"></td><td><input type="text" name="words[%1$d][keywords]" value="%5$s" aria-label="Keywords for %2$s"></td><td><input type="text" name="words[%1$d][shortcut]" value="%6$s" aria-label="Shortcut for %2$s"></td></tr>',
					(int) $i++,
					esc_html( $row['title'] ),
					esc_attr( $row['id'] ),
					esc_attr( $kind ),
					esc_attr( $row['keywords'] ),
					esc_attr( $row['shortcut'] )
				);
			}
		}
		echo '</tbody></table>';

		echo '<h2>Your own links</h2><p>Shown in the menu under “More”. An address can be a path on the main site or a full address.</p>';
		echo '<table class="widefat striped"><thead><tr><th>Name</th><th>Address</th><th>Description</th><th>Keywords</th><th class="avs-key">Shortcut</th><th>Who sees it</th><th></th></tr></thead><tbody id="avs-links">';
		foreach ( $set['links'] as $n => $link ) {
			echo self::link_row( (string) (int) $n, $link ); // phpcs:ignore WordPress.Security.EscapeOutput -- escaped in link_row().
		}
		if ( ! $set['links'] ) {
			echo self::link_row( '0', array() ); // phpcs:ignore WordPress.Security.EscapeOutput
		}
		echo '</tbody></table><template id="avs-row">' . self::link_row( '__N__', array() ) . '</template>'; // phpcs:ignore WordPress.Security.EscapeOutput
		echo '<p><button type="button" class="button" id="avs-add">Add a link</button></p>';
		submit_button( 'Save' );
		echo '</form></div>';
		?>
<style>.avs table.widefat input[type=text]{width:100%}.avs table.widefat{max-width:1200px}.avs .avs-key{width:110px}.avs h2{margin-top:2em}</style>
<script>
(function () {
	var body = document.getElementById('avs-links'), n = 1000;
	document.getElementById('avs-add').addEventListener('click', function () {
		body.insertAdjacentHTML('beforeend', document.getElementById('avs-row').innerHTML.replace(/__N__/g, String(n++)));
		body.lastElementChild.querySelector('input').focus();
	});
	body.addEventListener('click', function (e) {
		if (e.target.classList.contains('avs-remove')) { e.target.closest('tr').remove(); }
	});
})();
</script>
		<?php
	}
}
