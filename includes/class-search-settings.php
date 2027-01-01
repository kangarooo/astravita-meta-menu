<?php
defined( 'ABSPATH' ) || exit;

/**
 * One network-wide option:
 *   open  – key that opens the menu, e.g. "ctrl+k"
 *   start – first visit: "intro" shows where the menu is, or "off"
 *   words – keywords and shortcut for links that already exist: id => [ keywords, shortcut ]
 *   links – own links: [ title, url, about, keywords, shortcut, who ]
 */
final class AVTP_Search_Settings {

	const OPTION = 'avtp_search';

	/** Keywords (English and Latvian) and shortcut a link has until someone changes them. By icon or built-in id. */
	const DEFAULTS = array(
		'home'          => array( 'start, main page, sākums, sākumlapa', 'g h' ),
		'activity'      => array( 'feed, posts, news, jaunumi, ieraksti', 'g a' ),
		'members'       => array( 'people, friends, users, biedri, cilvēki, draugi', 'g m' ),
		'groups'        => array( 'communities, chat, grupas, kopienas', 'g g' ),
		'theatre'       => array( 'stories, watch, teātris, stāsti', 'g t' ),
		'events'        => array( 'calendar, concerts, tickets, pasākumi, koncerti, biļetes', 'g e' ),
		'learn'         => array( 'courses, study, mācības, kursi', 'g l' ),
		'votes'         => array( 'voice, balss, polls, surveys, nominations, balsojumi, aptaujas, balsot', 'g v' ),
		'market'        => array( 'classifieds, ads, buy, sell, rent, sludinājumi, tirgus, pirkt, pārdot, īre', 'g k' ),
		'needs'         => array( 'help, hero, support, volunteer, palīdzība, vajadzības, atbalsts', 'g d' ),
		'medals'        => array( 'quests, achievements, awards, medaļas, uzdevumi', 'g q' ),
		'contests'      => array( 'competition, prizes, konkursi, sacensības', '' ),
		'pages'         => array( 'organisation, ngo, party, business, lapas, biedrība, partija, uzņēmums', '' ),
		'talents'       => array( 'casting, actors, models, talanti, aktieri, modeļi', '' ),
		'meetzy'        => array( 'dating, games, meet, iepazīšanās, spēles, randiņi', 'g z' ),
		'invite'        => array( 'friends, referral, uzaicināt, draugi, ielūgt', '' ),
		'cards'         => array( 'visit card, print, vizītkartes, drukāt', '' ),
		'ask'           => array( 'poll, street, survey, aptauja, jautāt cilvēkiem', '' ),
		'planner'       => array( 'share, schedule, social networks, facebook, dalīties, plānot ierakstus', '' ),
		'stats'         => array( 'share statistics, most shared, statistika', '' ),
		'resolutions'   => array( 'goals, promises, apņemšanās, jaunais gads, mērķi', '' ),
		'later'         => array( 'procrastination, two minutes, vēlāk, atlikt', '' ),
		'newpage'       => array( 'website, subdomain, create, izveidot lapu, mājaslapa', '' ),
		'check'         => array( 'official, scam, fake, krāpnieki, vai īsts', '' ),
		'printshop'     => array( 'printer, tipogrāfija, druka', '' ),
		'new-projects'  => array( 'idea, to-do, jauns projekts, jauna ideja, uzdevumi', 'c i' ),
		'new-votes'     => array( 'poll, survey, jauns balsojums, aptauja', 'c v' ),
		'new-market'    => array( 'sell, rent, ad, jauns sludinājums, pārdot', 'c l' ),
		'new-needs'     => array( 'ask for help, lūgt palīdzību', 'c n' ),
		'new-pages'     => array( 'jauna lapa', '' ),
		'new-talents'   => array( 'casting, talanta profils', '' ),
		'shop'          => array( 'store, buy, veikals, pirkt', 'g s' ),
		'projects'      => array( 'ideas, build, to-do, tasks, my projects, projekti, idejas, uzdevumi, darbi, mani projekti', 'g o' ),
		'contact'       => array( 'email, write, help, kontakti, rakstīt, palīdzība', 'g c' ),
		'about'         => array( 'info, who we are, par mums', 'g b' ),
		'join'          => array( 'volunteer, help, pievienoties, brīvprātīgie', '' ),
		'links'         => array( 'linktree, bio, saites', '' ),
		'post'          => array( 'new post, write, publish, ieraksts, publicēt', 'c p' ),
		'group'         => array( 'new group, community, jauna grupa', 'c g' ),
		'profile'       => array( 'me, my page, profils, es', 'g p' ),
		'messages'      => array( 'inbox, chat, write, ziņas, vēstules', 'g i' ),
		'notifications' => array( 'alerts, bell, paziņojumi', 'g n' ),
		'site'          => array( 'my website, blog, mana lapa, vietne', 'g w' ),
		'settings'      => array( 'account, smart-id, password, iestatījumi, konts, parole', '' ),
		'logout'        => array( 'sign out, exit, iziet', '' ),
		'login'         => array( 'sign in, smart-id, ieiet, pieslēgties', '' ),
		'signup'        => array( 'register, new account, reģistrēties', '' ),
		'copy'          => array( 'url, address, share, kopēt, saite, dalīties', '' ),
	);

	public static function get(): array {
		$saved = get_site_option( self::OPTION, array() );
		$all   = array_merge(
			array( 'open' => 'ctrl+k', 'start' => 'intro', 'words' => array(), 'links' => array() ),
			is_array( $saved ) ? $saved : array()
		);
		// Until 0.5.0 the menu could cover the main page ("always", "session"); now it only introduces itself.
		$all['start'] = 'off' === $all['start'] ? 'off' : 'intro';
		return $all;
	}

	/** Id of an existing link in "words": the same for http/https and for every member site. */
	public static function id( string $url ): string {
		return 'u:' . strtolower( untrailingslashit( (string) preg_replace( '~^https?://~i', '', $url ) ) );
	}

	/** @return array{0:string,1:string} keywords, shortcut */
	public static function words( string $id, string $default ): array {
		$own = self::get()['words'][ $id ] ?? null;
		return is_array( $own ) ? array( (string) $own[0], (string) $own[1] ) : ( self::DEFAULTS[ $default ] ?? array( '', '' ) );
	}

	/**
	 * "Ctrl + M" → "ctrl+m", "G  m" → "g m"; '' when it can't be used.
	 * A key with Ctrl or Alt, or two or three plain keys one after another.
	 */
	public static function shortcut( string $text ): string {
		$text = strtolower( trim( (string) preg_replace( array( '/\s*\+\s*/', '/\s+/' ), array( '+', ' ' ), $text ) ) );
		$text = str_replace( array( 'cmd+', 'command+', 'control+', 'option+' ), array( 'ctrl+', 'ctrl+', 'ctrl+', 'alt+' ), $text );
		if ( preg_match( '/^[a-z0-9]( [a-z0-9]){1,2}$/', $text ) ) {
			return $text;
		}
		if ( preg_match( '/^((?:ctrl\+|alt\+|shift\+)+)([a-z0-9])$/', $text, $m ) && preg_match( '/ctrl|alt/', $m[1] ) ) {
			$out = '';
			foreach ( array( 'ctrl+', 'alt+', 'shift+' ) as $mod ) {
				$out .= str_contains( $m[1], $mod ) ? $mod : '';
			}
			return $out . $m[2];
		}
		return '';
	}

	public static function keywords( string $text ): string {
		$words = array_filter( array_map( 'trim', explode( ',', sanitize_text_field( $text ) ) ), static fn( $w ) => '' !== $w );
		return implode( ', ', array_slice( array_unique( $words ), 0, 40 ) );
	}
}
