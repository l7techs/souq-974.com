// Souq 974 shared links: https://souq-974.com/listing/<id> and https://souq-974.com/s/<slug>[?src=qr].
//
// There is no file at those paths, so the static host serves 404.html, which loads this script. With the app
// installed, Android App Links and iOS Universal Links open the app before any page loads (verified by the files in
// /.well-known/). Reaching this page means the app isn't installed, or the link was opened inside another app's
// browser. The page shows the brand and what the link points to (the listing's photo, title and price, or the
// store's name and logo, read with the public key like the app does), and offers the stores once they exist.
// Store buttons stay hidden while their address in build_site.py is empty (the app is not in the stores yet).
//
// A store page opened here is counted as a web visit for the store owner's statistics (track_store_event, source
// "web"), with where it came from and a random visitor number kept in this browser (privacy policy, "Store page
// visits"). Nothing else is recorded.
(function () {
  var C = window.SOUQ_LINKS; // written by build_site.py: pkg, play, appStore, supabaseUrl, supabaseKey
  var root = document.documentElement;
  var path = location.pathname;
  var query = new URLSearchParams(location.search);
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var listingId = null, slug = null;
  var m = path.match(/^\/listing\/([0-9a-f-]{36})\/?$/i);
  if (m && UUID.test(m[1])) listingId = m[1].toLowerCase();
  else if (/^\/listing\/?$/.test(path) && UUID.test(query.get('id') || '')) listingId = query.get('id').toLowerCase();
  m = path.match(/^\/s\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])\/?$/i);
  if (m && m[1].indexOf('--') < 0) slug = m[1].toLowerCase();

  if (!listingId && !slug) return; // a real "page not found": the markup already says so
  root.classList.add('is-link', slug ? 'is-store' : 'is-listing');
  document.title = 'Souq 974 · سوق 974';

  function $(id) { return document.getElementById(id); }

  // ── Where to send the visitor ──────────────────────────────────────────────────────────
  var ua = navigator.userAgent || '';
  var isAndroid = /Android/i.test(ua);
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var referrerKey = listingId ? 'listing' : 'store';
  var referrerVal = listingId || slug;
  var play = C.play ? C.play + '&referrer=' + encodeURIComponent(referrerKey + '=' + referrerVal) : null;

  if (play && !isIOS) { $('android').href = play; $('android').hidden = false; }
  if (C.appStore && !isAndroid) { $('ios').href = C.appStore; $('ios').hidden = false; }
  if (!play && !C.appStore) $('soon').hidden = false;

  if (isAndroid) {
    // Opens the app if it is installed (also from in-app browsers); otherwise Google Play once the app is there.
    var intent = 'intent://' + location.host + path + location.search + '#Intent;scheme=https;package=' + C.pkg +
      (play ? ';S.browser_fallback_url=' + encodeURIComponent(play) : '') + ';end';
    $('open').href = intent;
    $('open').hidden = false;
    if (play) location.replace(intent);
  }

  // ── What the link points to ────────────────────────────────────────────────────────────
  function get(pathAndQuery) {
    return fetch(C.supabaseUrl + '/rest/v1/' + pathAndQuery, { headers: { apikey: C.supabaseKey } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { return rows && rows[0]; });
  }

  function text(el, value, dir) {
    if (!value) return;
    el.textContent = value;
    if (dir) el.dir = dir;
    el.hidden = false;
  }

  var UNITS = { hour: ['hour', 'ساعة'], day: ['day', 'يوم'], week: ['week', 'أسبوع'], month: ['month', 'شهر'], year: ['year', 'سنة'] };

  function showListing(l) {
    if (!l) { $('gone').hidden = false; return; }
    var img = (l.images || [])[0];
    if (img && /^https:\/\//.test(img)) { var p = $('photo'); p.src = img; p.hidden = false; }
    text($('title-en'), (l.title_en || '').trim(), 'ltr');
    text($('title-ar'), (l.title_ar || '').trim(), 'rtl');
    if (l.price != null && Number(l.price) > 0) {
      var n = Number(l.price).toLocaleString('en-US', { maximumFractionDigits: 2 });
      var u = UNITS[l.price_unit];
      text($('price'), 'QAR ' + n + (u ? ' / ' + u[0] : '') + ' · ' + n + ' ر.ق' + (u ? ' / ' + u[1] : ''));
    }
    $('card').hidden = false;
  }

  function source() {
    if (query.get('src') === 'qr') return 'qr';
    var r = document.referrer || '';
    var host = '';
    try { host = r ? new URL(r).hostname : ''; } catch (e) {}
    if (!host) return 'direct';
    if (host === location.hostname) return null;
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return 'whatsapp';
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return 'facebook';
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
    if (/(^|\.)(t\.me|telegram\.org)$/.test(host)) return 'telegram';
    if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok';
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
    return 'other';
  }

  function visitor() {
    try {
      var v = localStorage.getItem('souq974_visitor');
      if (!v || !UUID.test(v)) {
        v = crypto.randomUUID ? crypto.randomUUID() : null;
        if (v) localStorage.setItem('souq974_visitor', v);
      }
      return v;
    } catch (e) { return null; }
  }

  function track(storeId, type) {
    return fetch(C.supabaseUrl + '/rest/v1/rpc/track_store_event', {
      method: 'POST',
      headers: { apikey: C.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_store_id: storeId, p_type: type, p_source: 'web', p_referrer: source(), p_visitor: visitor() }),
    }).catch(function () {});
  }

  function showStore(s) {
    if (!s || !s.store_live || !s.approved) { $('gone').hidden = false; return; }
    var a = s.approved;
    if (a.logo_url && /^https:\/\//.test(a.logo_url)) { var p = $('photo'); p.src = a.logo_url; p.hidden = false; p.className = 'logo'; }
    text($('title-en'), (a.name_en || '').trim(), 'ltr');
    text($('title-ar'), (a.name_ar || '').trim(), 'rtl');
    $('card').hidden = false;
    // Count once per page load; the database ignores repeats from the same visitor within an hour.
    track(s.id, 'view');
    if (query.get('src') === 'qr') track(s.id, 'qr_scan');
  }

  if (listingId) {
    get('listings?id=eq.' + listingId + '&select=title_en,title_ar,price,price_unit,images&limit=1')
      .then(showListing, function () {});
  } else {
    get('store_pages?slug=eq.' + slug + '&select=id,approved,store_live&limit=1').then(showStore, function () {});
  }
})();
