/* ════════════════════════════════════════════════════════════════════
   SLAM — HTTPS STREAM-PROXY (Cloudflare Worker)

   MIÉRT KELL?
   A rádió streamje csak HTTP-n jön:
       http://uk22freenew.listen2myradio.com:33152/stream
   HTTPS-es oldalról (pl. a Vercel-oldalról) a böngésző ezt
   "mixed content" miatt NEM indítja el — a lejátszó néma marad.
   Ez a Worker egy nyilvános HTTPS-alagút: a látogató a Worker
   https címéről hallgat, a Worker pedig továbbkéri a rádió
   szerverétől a hangot — élőben, pufferelés nélkül.

   TELEPÍTÉS (két út, egyik sem kell hozzá fejlesztői fiók a másikhoz):
     1) Cloudflare dashboard → Workers & Pages → Create → Upload
        (töltsd fel ezt a worker.js fájlt) — a kapott
        https://xxx.workers.dev/stream címet írd be a
        slam-all.js-be (window.SLAM_STREAM_PROXY).
     2) Parancssorból:  npx wrangler deploy   (a mappából)

   UTÁNA a lejátszó automatikusan ezt használja, és ha a Worker
   nem válaszol, magától visszaesik a közvetlen HTTP streamre
   (a régi cím MEGMARAD tartaléknak, semmit nem írtunk felül).

   MEGJEGYZÉS: a stream élő, ezért a Worker nem tárol semmit,
   nem gyorsítótáraz, nem cache-el — tiszta továbbítás.
   ════════════════════════════════════════════════════════════════════ */

const ORIGIN = 'http://uk22freenew.listen2myradio.com:33152/stream';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Icy-MetaData, Content-Type, Accept',
  'Access-Control-Expose-Headers': 'Content-Type, Content-Length, Icy-MetaData, Icy-Name'
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    /* böngészős előkérdezés */
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Csak GET/HEAD kérés engedélyezett', { status: 405, headers: CORS });
    }
    /* csak a / és a /stream útvonal visz tovább — minden más 404,
       hogy senki ne használja általános proxyként */
    if (url.pathname !== '/' && url.pathname !== '/stream') {
      return new Response('Nincs ilyen stream', { status: 404, headers: CORS });
    }

    /* a fejléceket továbbítjuk, hogy az "icy" metaadat (most szóló szám)
       is átjöjjön, ha a böngésző kéri */
    const headers = new Header();
    const ua = request.headers.get('User-Agent');
    if (ua) headers.set('User-Agent', ua);
    const icy = request.headers.get('Icy-MetaData');
    if (icy) headers.set('Icy-MetaData', icy);
    headers.set('Accept', '*/*');

    let res;
    try {
      res = await fetch(ORIGIN, {
        headers: headers,
        redirect: 'follow',
        cf: { cacheTtl: 0, cacheEverything: false }
      });
    } catch (e) {
      return new Response('A rádió szerver most nem elérhető', { status: 502, headers: CORS });
    }

    /* a válasz élő stream: visszaadjuk a testet változtatás nélkül,
       csak a CORS/gyorsítás-fejléceket írjuk felül */
    const out = new Headers(CORS);
    out.set('Content-Type', res.headers.get('Content-Type') || 'audio/mpeg');
    out.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    const icyName = res.headers.get('icy-name');
    if (icyName) out.set('Icy-Name', icyName);

    return new Response(request.method === 'HEAD' ? null : res.body, {
      status: res.status,
      headers: out
    });
  }
};
