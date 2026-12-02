<?php
/* ============================================================
   SLAM — save-np.php
   "Most szól" + playlist FELTÖLTŐ végpont a megosztott
   tárhelyre (pl. InfinityFree), ahol nincs Node, tehát a
   helyi radio-sync.js nem tud fájlokat írni.

   HOGYAN MŰKÖDIK:
   A radio-sync.js 10 másodpercenként POST-ol ide egy JSON-t
   (csak ha változott), a fájl nevével (?f=mostszol vagy
   ?f=playlist) és egy titkos fejléccel (X-Slam-Secret).
   Ez a szkript a szerveren felülírja a megfelelő fájlt a
   webgyökérben — az oldalak innen olvassák tovább, ahogy
   eddig is (relatív úton: mostszol.json / playlist.json).

   TELEPÍTÉS: töltsd fel ezt a fájlt a tárhely gyökerébe
   (ugyanoda, ahol az index.html van). Kész.

   A SECRET legyen ugyanaz itt és a radio-sync.js-ben!
   ============================================================ */

const SECRET = 'slam-7f3c9e21x5';

header('Content-Type: application/json; charset=utf-8');

/* --- titok ellenőrzése --- */
$given = isset($_SERVER['HTTP_X_SLAM_SECRET']) ? $_SERVER['HTTP_X_SLAM_SECRET'] : '';
if (!hash_equals(SECRET, $given)) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'err' => 'secret']);
    exit;
}

/* --- melyik fájlt frissítsük --- */
$file = isset($_GET['f']) ? $_GET['f'] : '';
$file = preg_replace('/\.json$/', '', $file);   /* a relé 'mostszol.json'-t küld — levágjuk a toldalékot */
$map = ['mostszol' => 'mostszol.json', 'playlist' => 'playlist.json'];
if (!isset($map[$file])) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'err' => 'f']);
    exit;
}
$target = __DIR__ . '/' . $map[$file];

/* --- kérés törzse: a JSON tartalma (vagy a "null" = törlés) --- */
$body = file_get_contents('php://input');
$decoded = json_decode($body, true);
if ($decoded === null && trim($body) !== 'null') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'err' => 'json']);
    exit;
}

/* nincs érvényes adat -> töröljük a régi fájlt az oldalon is,
   hogy ne egy elavult számot mutasson */
if ($decoded === null) {
    if (file_exists($target)) @unlink($target);
    echo json_encode(['ok' => true, 'deleted' => true]);
    exit;
}

/* --- atomikus felülírás: előbb .tmp-ra, majd átnevezés,
       hogy a látogatók sose lássanak félkész fájlt --- */
$tmp = $target . '.tmp';
if (file_put_contents($tmp, $body) === false) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'err' => 'write']);
    exit;
}
if (!@rename($tmp, $target)) {
    @unlink($tmp);
    http_response_code(500);
    echo json_encode(['ok' => false, 'err' => 'rename']);
    exit;
}

echo json_encode(['ok' => true]);
