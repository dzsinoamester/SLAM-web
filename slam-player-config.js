/* ============================================================
   SLAM — LEJÁTSZÓ KONFIGURÁCIÓ (a külön ablakos playerhez)

   FONTOS: ezek UGYANAZOK az értékek, amik a slam-all.js
   33-34. és 52-53. soraiban vannak. Ha stream címet vagy
   "most szól" forrást változtatsz, ITT IS frissítsd.
   ============================================================ */

/* a rádió streamje — EREDETI, EHHEZ NE NYÚLJ */
window.SLAM_STREAM_URL = 'http://uk22freenew.listen2myradio.com:33152/stream';

/* HTTPS proxy (opcionális): ha van felügyelt Cloudflare Worker-ed
   (lásd cf-stream-proxy/ mappa), ide kerül a címe, és a lejátszó
   elsőként ezt használja — HTTPS oldalról is szól. Üresen hagyva
   minden a régi módon működik. */
window.SLAM_STREAM_PROXY = '';

/* "most szóló szám" forrása — a relé (radio-sync.js) tölti fel */
window.SLAM_NOWPLAYING_URL = 'api/tarolo?f=mostszol';
window.SLAM_NOWPLAYING_FALLBACK = 'mostszol.txt';
