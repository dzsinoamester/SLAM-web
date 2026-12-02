<?php
/* ============================================================
   SLAM — adatok.php
   SAJÁT adattároló a tárhelyeden — a megszűnt/befuccsolt
   jsonbin.io helyett. Egyetlen JSON-fájlban tárolja a közös
   rekordot: { posts: [...], schedule: { overrides: {...} },
               actions: [...] } — ugyanazt a szerkezetet, amit
   a JSONBin-ben használtunk, így az oldalak csak a kérés
   címét cserélték le.

   HASZNÁLAT:
     GET  adatok.php?f=tarolo        → nyilvános olvasás (a JSON)
     POST adatok.php?f=tarolo        → írás, X-Slam-Secret fejléccel
     (OPTIONS = CORS előkérdezés, a helyi fejlesztéshez)

   A titok ugyanaz, mint a save-np.php-ban — a kliens-oldali
   kódban (admin.html) is ez van, mint korábban a JSONBin kulcsa:
   személyes admin-eszközhöz elég, nem helyettesít valódi
   jogosultság-kezelést.

   TELEPÍTÉS: töltsd fel ezt a fájlt a gyökérbe (ugyanoda, ahol
   az index.html van). A mentett adatok az adatok/ almappába,
   tarolo.json néven kerülnek — ezt a mappát a szkript maga
   létrehozza az első mentéskor.
   ============================================================ */

const SECRET = 'slam-7f3c9e21x5';
const ALLOWED = ['tarolo'];            /* csak ezek a fájlnevek kérhetők */
const MAX_BYTES = 2097152;             /* 2 MB felső határ */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
/* a böngészős admin / helyi fejlesztés (localhost) és a node
   blog-generalo.js is ugyanerről olvas — CORS szabadon */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Slam-Secret');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$f = isset($_GET['f']) ? $_GET['f'] : '';
if (!in_array($f, ALLOWED, true)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'err' => 'f']);
    exit;
}
$dir = __DIR__ . '/adatok';
$target = $dir . '/' . $f . '.json';

/* ---------- olvasás: bárki, kulcs nélkül ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!file_exists($target)) { echo '{}'; exit; }   /* üres tároló → üres rekord */
    readfile($target);
    exit;
}

/* ---------- írás: titkos fejléc kell ---------- */
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $given = isset($_SERVER['HTTP_X_SLAM_SECRET']) ? $_SERVER['HTTP_X_SLAM_SECRET'] : '';
    if (!hash_equals(SECRET, $given)) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'err' => 'secret']);
        exit;
    }
    $body = file_get_contents('php://input');
    if (strlen($body) > MAX_BYTES) {
        http_response_code(413);
        echo json_encode(['ok' => false, 'err' => 'meret']);
        exit;
    }
    $decoded = json_decode($body, true);
    if (!is_array($decoded)) {                            /* csak JSON objektum/tömb mehet */
        http_response_code(400);
        echo json_encode(['ok' => false, 'err' => 'json']);
        exit;
    }
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    /* atomikus csere: előbb .tmp, majd átnevezés — a látogatók
       sose látnak félkész fájlt */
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
    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'err' => 'method']);
