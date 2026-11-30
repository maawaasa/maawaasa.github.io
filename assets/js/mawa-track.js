/*!
 * مأوى: قياس طلبات الإعلانات (نسخة 1)
 *
 * - يحفظ مصدر الزيارة (روابط التتبّع utm ومعرّفات النقر) لمدة 30 يوم في متصفح الزائر.
 * - يضيف «رمز الطلب» آخر كل رسالة واتساب تطلع من الموقع (الأزرار والنموذج)،
 *   عشان فريق مأوى يعرف كل طلب جاء من أي حملة، ويسجّله في سجل الحجوزات.
 * - يرسل حدث «طلب» لأدوات القياس المركّبة في الموقع (قوقل، ميتا، سناب، تيك توك)
 *   عند فتح الواتساب أو الضغط على الاتصال.
 * - ما يرسل الاسم ولا رقم الجوال لأي منصة.
 *
 * التركيب: قبل </body> مباشرة، بعد أكواد البكسل الرسمية من المنصات:
 *   <script>window.MAWA_TRACK = { adsSendTo: '' };</script>
 *   <script src="/assets/js/mawa-track.js" defer></script>
 * adsSendTo: تحويل قوقل أدز بالشكل AW-XXXXXXXXX/XXXXXXXXXXX (اختياري).
 * snapEvent: اسم حدث سناب للطلب، الافتراضي SIGN_UP (اختياري).
 */
(function () {
  'use strict';
  var CFG = window.MAWA_TRACK || {};
  var KEY = 'mawa_ref_v1', TTL = 30 * 864e5, TAG = 'رمز الطلب: ';
  var CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
    'gclid', 'gbraid', 'wbraid', 'fbclid', 'ScCid', 'ttclid', 'twclid'];

  function rand(n) { var s = ''; for (var i = 0; i < n; i++) s += CHARS.charAt(Math.floor(Math.random() * CHARS.length)); return s; }

  function query() {
    var o = {}, p;
    try { p = new URLSearchParams(location.search); } catch (e) { return o; }
    PARAMS.forEach(function (k) { var v = p.get(k); if (v) o[k] = String(v).slice(0, 150); });
    return o;
  }

  /* Prefix of the code: the campaign token from the plan (G1, M1 …), else where the visit came from. */
  function prefix(q) {
    var camp = (q.utm_campaign || '').trim();
    if (/^[a-z]{1,2}\d{1,2}$/i.test(camp)) return camp.toUpperCase();
    var src = (q.utm_source || '').toLowerCase(), med = (q.utm_medium || '').toLowerCase();
    if (q.gclid || q.gbraid || q.wbraid) return 'G';
    if (q.ScCid) return 'S';
    if (q.ttclid) return 'T';
    if (q.twclid) return 'X';
    if (/cpc|paid|ads/.test(med)) {
      if (/google/.test(src)) return 'G';
      if (/snap/.test(src)) return 'S';
      if (/tiktok/.test(src)) return 'T';
      if (/twitter|^x$/.test(src)) return 'X';
      if (/facebook|instagram|meta|^fb$|^ig$/.test(src)) return 'M';
      return 'P';
    }
    if (src) return 'U';
    var ref = document.referrer || '';
    if (!ref || ref.indexOf(location.hostname) > -1) return 'D';
    if (/(google|bing|yahoo|duckduckgo|yandex)\./i.test(ref)) return 'N';
    return 'R';
  }

  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.code && Date.now() - s.t < TTL) return s; } catch (e) {}
    return null;
  }
  function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  /* Last non-direct visit wins; a direct visit keeps the source it already had. */
  var q = query(), p = prefix(q), old = load(), S;
  if (old && p === 'D') S = old;
  else if (old && p === old.p) { S = old; S.t = Date.now(); store(S); }
  else { S = { t: Date.now(), p: p, code: p + '-' + rand(4), q: q }; store(S); }
  window.mawaTrack = { code: S.code, source: S.p };

  function isWA(h) { return /(^|\/\/)(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i.test(h) || /^whatsapp:/i.test(h); }

  function withCode(url) {
    try {
      var cut = url.indexOf('?'), base = cut < 0 ? url : url.slice(0, cut), qs = cut < 0 ? '' : url.slice(cut + 1);
      var rest = [], text = null;
      qs.split('&').forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
        if (k === 'text') { try { text = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { text = v; } }
        else rest.push(kv);
      });
      if (text == null) text = 'مرحباً مأوى للتصوير العقاري';
      if (text.indexOf(TAG) < 0) text += '\n\n' + TAG + S.code;
      rest.push('text=' + encodeURIComponent(text));
      return base + '?' + rest.join('&');
    } catch (e) { return url; }
  }

  function place(a) { return ((a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim()).slice(0, 40); }

  var last = 0;
  function fire(method, where) {
    var now = Date.now();
    if (now - last < 800) return;
    last = now;
    var d = { method: method, place: where || '', ref: S.code, source: S.p };
    try { (window.dataLayer = window.dataLayer || []).push({ event: 'mawa_lead', lead_method: method, lead_place: d.place, lead_ref: S.code, lead_source: S.p }); } catch (e) {}
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', { method: method, lead_place: d.place, lead_source: S.p });
        if (CFG.adsSendTo) window.gtag('event', 'conversion', { send_to: CFG.adsSendTo });
      }
    } catch (e) {}
    try { if (typeof window.fbq === 'function') window.fbq('track', 'Contact', { content_name: method }); } catch (e) {}
    try { if (typeof window.snaptr === 'function') window.snaptr('track', CFG.snapEvent || 'SIGN_UP'); } catch (e) {}
    try { if (window.ttq && typeof window.ttq.track === 'function') window.ttq.track('Contact'); } catch (e) {}
    try { if (typeof CFG.onLead === 'function') CFG.onLead(d); } catch (e) {}
  }

  /* WhatsApp buttons and the phone link. Runs before the browser follows the link, so the code is in the message. */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (isWA(h)) { a.setAttribute('href', withCode(h)); fire('whatsapp', place(a)); }
    else if (/^tel:/i.test(h)) fire('call', place(a));
  }, true);

  /* The request form opens WhatsApp with window.open, so the code is added there too. */
  var nativeOpen = window.open;
  if (typeof nativeOpen === 'function') {
    window.open = function (url) {
      try { if (typeof url === 'string' && isWA(url)) { arguments[0] = withCode(url); fire('whatsapp', 'نموذج الطلب'); } } catch (e) {}
      return nativeOpen.apply(window, arguments);
    };
  }
})();
