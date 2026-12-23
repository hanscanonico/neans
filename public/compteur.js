/* Compte les visites avec PostHog, dont les serveurs sont dans l'Union européenne. Ni cookie, ni rien de gardé sur votre appareil : PostHog tire de votre adresse
   et de votre navigateur un numéro anonyme qui change chaque jour, puis jette les deux. Seule la page est notée, jamais ce que vous y tapez.
   Si votre navigateur demande à ne pas être suivi, rien n'est envoyé. */
{
  const { hostname, origin } = location, muet = hostname !== 'neans.vantage-ledger.com' || navigator.webdriver || navigator.doNotTrack === '1' || navigator.globalPrivacyControl;
  // l'adresse d'où l'on vient, sans ce qui suit le « ? » : on a pu y taper un nom ou une date
  const [ref, de] = (() => { try { const u = new URL(document.referrer); return [u.origin + u.pathname, u.hostname]; } catch { return ['$direct', '$direct']; } })();
  const envoie = (event, plus = {}) => {
    if (muet) return; const p = location.pathname.replace(/^\/(jour|journal)\/.+/, '/$1'); // sans la date : on a pu la taper
    fetch('https://eu.i.posthog.com/i/v0/e/', { method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: 'phc_yPb6aYFE3N7ngXitudWoKR3er9jUCUQUEJ7T7WRkzveW', event, distinct_id: '$posthog_cookieless', timestamp: new Date().toISOString(), properties: { $current_url: origin + p, $host: hostname, $pathname: p, $referrer: ref, $referring_domain: de, $device_type: matchMedia('(pointer: coarse)').matches ? (Math.min(screen.width, screen.height) < 600 ? 'Mobile' : 'Tablet') : 'Desktop', $browser_language: navigator.language, $viewport_width: innerWidth, $viewport_height: innerHeight, $raw_user_agent: navigator.userAgent, $cookieless_mode: true, $process_person_profile: false, $device_id: null, $lib: 'compteur.js', ...plus } }) }).catch(() => {});
  };
  let debut = Date.now(), parti = false; const quitte = () => { if (!parti) envoie('$pageleave', { $prev_pageview_duration: (Date.now() - debut) / 1000 }); parti = true; };
  window.compteur = () => { envoie('$pageview', { title: document.title }); debut = Date.now(); parti = false; }; window.compteur(); addEventListener('pagehide', quitte);
}
