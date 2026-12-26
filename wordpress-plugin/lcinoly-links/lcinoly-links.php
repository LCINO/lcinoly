<?php
/**
 * Plugin Name: Lcinoly Links
 * Description: Use your domain for Lcinoly short links without moving your website. A link works only where your site has no page of its own.
 * Version: 1.0.0
 * Requires at least: 5.5
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const LCINOLY_VERSION        = '1.0.0';
const LCINOLY_API            = 'https://gdxmvhehwjpogcopdiwn.supabase.co';
// Public (anonymous) key: it only reaches what any visitor of a short link can.
const LCINOLY_KEY            = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkeG12aGVod2pwb2djb3BkaXduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3OTMwMzEsImV4cCI6MjA5OTM2OTAzMX0.JOhYCBtdQD9wacuN3FPBnzUnbDy3P94ASGyBOvLEE4s';
const LCINOLY_APP            = 'https://lcinoly.lcino.com';
const LCINOLY_DEFAULT_DOMAIN = 'lcino.com';

// Before WordPress guesses a similar page for an unknown address (priority 10).
add_action( 'template_redirect', 'lcinoly_handle_request', 0 );

function lcinoly_handle_request() {
	$method = isset( $_SERVER['REQUEST_METHOD'] ) ? $_SERVER['REQUEST_METHOD'] : 'GET';
	if ( 'GET' !== $method && 'HEAD' !== $method ) {
		return;
	}
	$path = lcinoly_request_path();
	if ( '_lcinoly-check' === $path ) {
		nocache_headers();
		wp_send_json( array( 'lcinoly' => 'wordpress' ), 200 );
	}
	// The website always wins: only addresses it has no page for.
	if ( ! is_404() ) {
		return;
	}
	$slug = lcinoly_slug( $path );
	if ( null === $slug ) {
		return;
	}
	lcinoly_redirect_slug( $slug, $method );
}

/** The request path below the site's home address, without slashes around it. */
function lcinoly_request_path() {
	$uri  = isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	$path = (string) wp_parse_url( $uri, PHP_URL_PATH );
	$home = rtrim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
	if ( '' !== $home && 0 === strpos( $path, $home . '/' ) ) {
		$path = substr( $path, strlen( $home ) );
	}
	return trim( $path, '/' );
}

function lcinoly_slug( $path ) {
	$slug = rawurldecode( $path );
	if ( class_exists( 'Normalizer' ) ) {
		$normal = Normalizer::normalize( $slug, Normalizer::FORM_C );
		$slug   = false === $normal ? $slug : $normal;
	}
	if ( '' === $slug || '_' === $slug[0] || preg_match( '/[\s.\/\\\\?#]/u', $slug ) ) {
		return null;
	}
	return preg_match( '/^.{1,32}$/u', $slug ) ? $slug : null;
}

function lcinoly_headers() {
	return array(
		'apikey'        => LCINOLY_KEY,
		'Authorization' => 'Bearer ' . LCINOLY_KEY,
		'Content-Type'  => 'application/json',
	);
}

/** Returns the decoded answer, or null on any failure. */
function lcinoly_rpc( $name, $args ) {
	$response = wp_remote_post(
		apply_filters( 'lcinoly_api_url', LCINOLY_API ) . '/rest/v1/rpc/' . $name,
		array(
			'timeout' => 3,
			'headers' => lcinoly_headers(),
			'body'    => wp_json_encode( $args ),
		)
	);
	if ( is_wp_error( $response ) || 200 !== wp_remote_retrieve_response_code( $response ) ) {
		return null;
	}
	return json_decode( wp_remote_retrieve_body( $response ), true );
}

/** null for the default domain, false when Lcinoly does not know this domain. */
function lcinoly_domain_id( $host ) {
	if ( LCINOLY_DEFAULT_DOMAIN === $host ) {
		return null;
	}
	$key    = 'lcinoly_domain_' . md5( $host );
	$cached = get_transient( $key );
	if ( is_string( $cached ) && '' !== $cached ) {
		return $cached;
	}
	$id = lcinoly_rpc( 'get_domain_id_by_hostname', array( '_host' => $host ) );
	if ( ! is_string( $id ) ) {
		return false;
	}
	set_transient( $key, $id, 5 * MINUTE_IN_SECONDS );
	return $id;
}

function lcinoly_redirect_slug( $slug, $method ) {
	$host      = preg_replace( '/^www\./', '', strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) ) );
	$domain_id = lcinoly_domain_id( $host );
	if ( false === $domain_id ) {
		return;
	}

	$rows = lcinoly_rpc(
		'get_link_for_redirect',
		array( 'p_short_code' => $slug ) + ( $domain_id ? array( 'p_domain_id' => $domain_id ) : array() )
	);
	if ( null === $rows ) {
		return;
	}
	$row   = isset( $rows[0] ) ? $rows[0] : null;
	$scope = $domain_id ? array( '_domain_id' => $domain_id ) : array();

	if ( ! $row ) {
		$bio = lcinoly_rpc( 'get_bio_page', array( '_username' => $slug, '_use_subdomain' => false ) + $scope );
		if ( ! empty( $bio ) ) {
			lcinoly_to_app( $slug, $host );
		}
		return;
	}

	if ( lcinoly_needs_app( $row ) || lcinoly_has_share_card( $slug, $scope ) ) {
		// The app logs these clicks itself.
		lcinoly_to_app( $slug, $host );
	}
	if ( 'GET' === $method ) {
		lcinoly_log_click( $slug, $domain_id );
	}
	lcinoly_go( lcinoly_with_utm( $row['original_url'], $row ), '301' === ( $row['redirect_type'] ?? '' ) ? 301 : 302 );
}

/** Password gates, rules, pixels and so on need a screen served by the app. */
function lcinoly_needs_app( $row ) {
	$flags = array(
		'has_password',
		'not_yet_active',
		'has_redirect_rules',
		'cloaking_enabled',
		'track_conversions',
		'fb_pixel_id',
		'google_ads_id',
		'ga_measurement_id',
		'backup_url_1',
		'backup_url_2',
		'cta_banner_enabled',
	);
	foreach ( $flags as $flag ) {
		if ( ! empty( $row[ $flag ] ) ) {
			return true;
		}
	}
	return empty( $row['original_url'] );
}

/** Social networks asking for a link with its own preview card get it from the app. */
function lcinoly_has_share_card( $slug, $scope ) {
	$agent = isset( $_SERVER['HTTP_USER_AGENT'] ) ? wp_unslash( $_SERVER['HTTP_USER_AGENT'] ) : '';
	if ( ! preg_match( '/facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|skypeuripreview/i', $agent ) ) {
		return false;
	}
	$rows = lcinoly_rpc( 'get_link_og', array( '_short_code' => $slug ) + $scope );
	$card = isset( $rows[0] ) ? $rows[0] : array();
	return ! empty( $card['og_title'] ) || ! empty( $card['og_description'] )
		|| ! empty( $card['og_image_url'] ) || ! empty( $card['og_platform_overrides'] );
}

function lcinoly_with_utm( $target, $row ) {
	foreach ( array( 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content' ) as $key ) {
		if ( ! empty( $row[ $key ] ) ) {
			$target = add_query_arg( $key, rawurlencode( trim( $row[ $key ] ) ), $target );
		}
	}
	return $target;
}

function lcinoly_to_app( $slug, $host ) {
	$target = apply_filters( 'lcinoly_app_url', LCINOLY_APP ) . '/' . rawurlencode( $slug );
	$query  = isset( $_SERVER['QUERY_STRING'] ) ? wp_unslash( $_SERVER['QUERY_STRING'] ) : '';
	if ( '' !== $query ) {
		$target .= '?' . $query;
	}
	if ( LCINOLY_DEFAULT_DOMAIN !== $host ) {
		$target = add_query_arg( 'via', $host, $target );
	}
	lcinoly_go( $target, 302 );
}

function lcinoly_go( $url, $status ) {
	nocache_headers();
	// Short links point anywhere on purpose, so wp_safe_redirect does not apply.
	wp_redirect( esc_url_raw( $url ), $status, 'Lcinoly' );
	exit;
}

function lcinoly_log_click( $slug, $domain_id ) {
	$headers = lcinoly_headers();
	$server  = array(
		'user-agent'      => 'HTTP_USER_AGENT',
		'accept-language' => 'HTTP_ACCEPT_LANGUAGE',
	);
	foreach ( $server as $header => $name ) {
		if ( ! empty( $_SERVER[ $name ] ) ) {
			$headers[ $header ] = wp_unslash( $_SERVER[ $name ] );
		}
	}
	$body = array( 'short_code' => $slug );
	if ( $domain_id ) {
		$body['domain_id'] = $domain_id;
	}
	if ( ! empty( $_SERVER['HTTP_REFERER'] ) ) {
		$body['referrer'] = wp_unslash( $_SERVER['HTTP_REFERER'] );
	}
	$ip = ! empty( $_SERVER['HTTP_CF_CONNECTING_IP'] ) ? $_SERVER['HTTP_CF_CONNECTING_IP']
		: ( $_SERVER['REMOTE_ADDR'] ?? '' );
	if ( filter_var( $ip, FILTER_VALIDATE_IP ) ) {
		$headers['x-forwarded-for'] = $ip;
		// Same salted hash the app stores, so unique visitors are counted once.
		$body['ip_hash'] = hash( 'sha256', 'lcinoly-ip:' . $ip );
	}
	wp_remote_post(
		apply_filters( 'lcinoly_api_url', LCINOLY_API ) . '/functions/v1/log-click-advanced',
		array(
			'timeout'    => 2,
			'headers'    => $headers,
			'user-agent' => $headers['user-agent'] ?? '',
			'body'       => wp_json_encode( $body ),
		)
	);
}
