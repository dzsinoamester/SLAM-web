# SLAM — HTTPS stream-proxy (2 perc az élesítése)

## Miért kell?

A rádió streamje **csak HTTP-n** jön:

```
http://uk22freenew.listen2myradio.com:33152/stream
```

Az **HTTPS-es** oldalról (Vercel, Netlify, bármilyen https cím) a böngésző ezt
*nem* indítja el — „mixed content" hiba, a lejátszó néma marad. Ezért nem a
stream címét változtatjuk meg, hanem **elé teszünk egy HTTPS-alagutat**.

## Telepítés — Cloudflare dashboardból (a legegyszerűbb)

1. Lépj be a [Cloudflare dashboardba](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Upload Worker** (vagy „Create Worker").
2. Töltsd fel ezt a `worker.js` fájlt (vagy másold be a tartalmát).
3. Kapni fogsz egy címet, pl. `https://slam-stream.abc123.workers.dev`.
4. Ezt a címet írd be a weboldalad `slam-all.js` fájljába:

   ```js
   window.SLAM_STREAM_PROXY = "https://slam-stream.abc123.workers.dev/stream";
   ```

5. Kész — a lejátszó automatikusan a HTTPS-es proxyról játszik, és ha az nem
   válaszol, **magától visszaesik** a régi közvetlen HTTP streamre.

## Telepítás — parancssorból

```bash
cd cf-stream-proxy
npx wrangler deploy
```

(Utána ugyanaz a 4. lépés.)

## Szolgáltatási díj

A Cloudflare Workers **ingyenes** csomagja bőven elég: nincs sávszélesség-korlát
a kimenő forgalomra, és egy élő audio-stream továbbítása pont erre való.

## Ellenőrzés

```bash
curl -I https://slam-stream.abc123.workers.dev/stream
```

Ha `200` vagy `206` jön és `Content-Type: audio/mpeg`, működik.
