<?php
/* ============================================================
   SLAM — fiok.php
   VALÓDI fiók-kezelés a saját tárhelyeden — a Fiókom overlay
   (slam-all.js) háttere. Ugyanabban a szellemben, mint az
   adatok.php: egyetlen JSON-fájl (adatok/fiokok.json),
   atomikus írás, CORS a helyi fejlesztéshez.

   VIPONTOK (?m=...):
     GET  fiok.php?m=me                → { ok, user } — ki vagyok-e jelentkezve
     POST fiok.php?m=regisztracio      → { nev, email, jelszo }  → létrehoz + beléptet
     POST fiok.php?m=bejelentkezes     → { email, jelszo, remember } → beléptet
     POST fiok.php?m=kijelentkezes     → kijelentkeztet
     POST fiok.php?m=mentes            → { kedvencek?, beallitasok? } — mentés a
                                          BEJELENTKEZETT felhasználónak

   BIZTONSÁG:
     • jelszó: password_hash() (bcrypt/argon, a PHP verziótól függően),
       soha nincs sima szövegként tárolva
     • belépés: session_regenerate_id(true) — session-fixáció ellen
     • érzékeny mezők: trim + kisbetűs e-mail, jelszó min. 8 karakter
     • a felhasználókat SAJÁT maguk azonosítják — nincs globális titok,
       mint az adatok.php-nál (ott admin-írásról van szó)

   TELEPÍTÉS: töltsd fel a gyökérbe (ugyanoda, ahol az adatok.php).
   Az adatok/ mappát a szkript maga hozza létre.
   ============================================================ */

session_start([
    'cookie_httponly' => true,
    'cookie_samesite' => 'Lax',
    'cookie_secure'   => !empty($_SERVER['HTTPS']),
    'use_strict_mode' => true
]);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
/* CORS — a kliens credentiales fetch-szel hív (credentials:'include', hogy
   a session-süti utazhason). A böngésző ilyenkor NEM fogadja el a '*'
   wildcardot: pontos Origin-t kell visszaküldeni. Ezért a kérés
   Origin-fejlécét tükrözzük (ha van), Allow-Credentials: true mellé. */
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : null;
header('Access-Control-Allow-Origin: ' . ($origin !== null ? $origin : '*'));
header('Access-Control-Allow-Credentials: true');
if ($origin !== null) header('Vary: Origin');   /* proxik/gyorsítótár: ne keverje az originöket */
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

const MAX_BYTES = 16384;                 /* elég egy űrlapnak, nem fájltároló */
const MIN_JELSZO = 8;

$dir  = __DIR__ . '/adatok';
$file = $dir . '/fiokok.json';

/* ---------- tároló ---------- */

function usersBetolt() {
    global $file;
    if (!file_exists($file)) return ['felhasznalok' => []];
    $raw = file_get_contents($file);
    $d = json_decode($raw, true);
    if (!is_array($d) || !isset($d['felhasznalok']) || !is_array($d['felhasznalok'])) {
        return ['felhasznalok' => []];
    }
    return $d;
}

function usersMent($d) {
    global $dir, $file;
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $body = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    $tmp = $file . '.tmp';
    if (file_put_contents($tmp, $body, LOCK_EX) === false) return false;
    if (!@rename($tmp, $file)) { @unlink($tmp); return false; }
    return true;
}

function valasz($status, $obj) {
    http_response_code($status);
    echo json_encode($obj, JSON_UNESCAPED_UNICODE);
    exit;
}

function bodyBetolt() {
    $raw = file_get_contents('php://input');
    if (strlen($raw) > MAX_BYTES) valasz(413, ['ok' => false, 'err' => 'túl nagy kérés']);
    $d = json_decode($raw, true);
    if (!is_array($d)) valasz(400, ['ok' => false, 'err' => 'hibás JSON']);
    return $d;
}

/* a szerveroldali felhasználó-blokk, amit a kliensnek adunk
   (a jelszó-hash SOHA nem megy ki) */
function publikus($u) {
    return [
        'nev'          => $u['nev'],
        'email'        => $u['email'],
        'letrehozas'   => $u['letrehozas'],
        'kedvencek'    => isset($u['kedvencek']) ? $u['kedvencek'] : [],
        'beallitasok'  => isset($u['beallitasok']) ? $u['beallitasok'] : new stdClass()
    ];
}

function emailNormalizal($e) {
    return strtolower(trim((string)$e));
}

/* a session-ben tárolt e-mail cím alapján megkeressük a felhasználót */
function aktuelFelhasznalo($d) {
    if (empty($_SESSION['email'])) return null;
    foreach ($d['felhasznalok'] as $u) {
        if ($u['email'] === $_SESSION['email']) return $u;
    }
    return null;
}

$me = isset($_GET['m']) ? $_GET['m'] : '';

/* ---------- ME: ki vagyok? ---------- */
if ($me === 'me') {
    $d = usersBetolt();
    $u = aktuelFelhasznalo($d);
    valasz(200, ['ok' => true, 'user' => $u ? publikus($u) : null]);
}

/* ---------- EXPORT (GDPR: a felhasználó a saját adatait tölti le) ----------
   GET kérés — ezért a POST-ellenőrzés ELŐTT van */
if ($me === 'export') {
    $d = usersBetolt();
    $u = aktuelFelhasznalo($d);
    if (!$u) valasz(401, ['ok' => false, 'err' => 'Nincs bejelentkezve.']);
    /* a hash SOHA nem megy ki — csak a felhasználó saját adatai */
    valasz(200, [
        'ok'         => true,
        'exportalas' => date('c'),
        'adatok'     => publikus($u)
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    valasz(405, ['ok' => false, 'err' => 'ismeretlen művelet']);
}

$in = bodyBetolt();

/* ---------- REGISZTRÁCIÓ ---------- */
if ($me === 'regisztracio') {
    $email = emailNormalizal(isset($in['email']) ? $in['email'] : '');
    $jelszo = isset($in['jelszo']) ? (string)$in['jelszo'] : '';
    $nev = trim(isset($in['nev']) ? (string)$in['nev'] : '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        valasz(400, ['ok' => false, 'err' => 'Érvénytelen e-mail cím.']);
    }
    if (mb_strlen($nev) < 2) {
        valasz(400, ['ok' => false, 'err' => 'A név legalább 2 karakter legyen.']);
    }
    if (mb_strlen($jelszo) < MIN_JELSZO) {
        valasz(400, ['ok' => false, 'err' => 'A jelszó legalább 8 karakter legyen.']);
    }

    $d = usersBetolt();
    foreach ($d['felhasznalok'] as $u) {
        if ($u['email'] === $email) {
            valasz(409, ['ok' => false, 'err' => 'Ez az e-mail cím már foglalt. Jelentkezz be inkább!']);
        }
    }

    $d['felhasznalok'][] = [
        'email'       => $email,
        'nev'         => $nev,
        'hash'        => password_hash($jelszo, PASSWORD_DEFAULT),
        'letrehozas'  => date('c'),
        'kedvencek'   => [],
        'beallitasok' => []
    ];
    if (!usersMent($d)) valasz(500, ['ok' => false, 'err' => 'Nem sikerült menteni — próbáld újra.']);

    session_regenerate_id(true);
    $_SESSION['email'] = $email;
    valasz(200, ['ok' => true, 'user' => publikus($d['felhasznalok'][count($d['felhasznalok']) - 1])]);
}

/* ---------- BEJELENTKEZÉS ---------- */
if ($me === 'bejelentkezes') {
    $email = emailNormalizal(isset($in['email']) ? $in['email'] : '');
    $jelszo = isset($in['jelszo']) ? (string)$in['jelszo'] : '';
    $remember = !empty($in['remember']);

    $d = usersBetolt();
    $talalt = null;
    foreach ($d['felhasznalok'] as $u) {
        if ($u['email'] === $email) { $talalt = $u; break; }
    }
    /* azonos időt vesz igénybe létező és nem létező fióknál is,
       hogy ne lehessen időzítéssel kiszűrni az e-mail-eket:
       hiányzó felhasználónál is lefut egy password_verify */
    $ok = $talalt
        ? password_verify($jelszo, $talalt['hash'])
        : (password_verify($jelszo, '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi') && false);
    if (!$ok) {
        usleep(300000);
        valasz(401, ['ok' => false, 'err' => 'Hibás e-mail cím vagy jelszó.']);
    }

    session_regenerate_id(true);
    $_SESSION['email'] = $email;
    if ($remember) {
        /* 30 napos emlékezés a session-süti élettartamával */
        session_set_cookie_params([
            'lifetime' => 60 * 60 * 24 * 30,
            'httponly' => true,
            'samesite' => 'Lax',
            'secure'   => !empty($_SERVER['HTTPS']),
            'path'     => '/'
        ]);
        session_commit();
    }
    valasz(200, ['ok' => true, 'user' => publikus($talalt)]);
}

/* ---------- KIJELENTKEZÉS ---------- */
if ($me === 'kijelentkezes') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
    valasz(200, ['ok' => true]);
}

/* ---------- MENTÉS (kedvencek / beállítások) ---------- */
if ($me === 'mentes') {
    $d = usersBetolt();
    $u = aktuelFelhasznalo($d);
    if (!$u) valasz(401, ['ok' => false, 'err' => 'Nincs bejelentkezve.']);

    foreach ($d['felhasznalok'] as $i => $x) {
        if ($x['email'] === $u['email']) {
            if (isset($in['kedvencek']) && is_array($in['kedvencek'])) {
                $d['felhasznalok'][$i]['kedvencek'] = array_values($in['kedvencek']);
            }
            if (isset($in['beallitasok']) && is_array($in['beallitasok'])) {
                $d['felhasznalok'][$i]['beallitasok'] = $in['beallitasok'];
            }
            if (!usersMent($d)) valasz(500, ['ok' => false, 'err' => 'Nem sikerült menteni.']);
            valasz(200, ['ok' => true, 'user' => publikus($d['felhasznalok'][$i])]);
        }
    }
    valasz(404, ['ok' => false, 'err' => 'Nem található a fiók.']);
}

/* ---------- TÖRLÉS (GDPR: fiók végleges törlése, jelszó-megerősítéssel) ---------- */
if ($me === 'torles') {
    $jelszo = isset($in['jelszo']) ? (string)$in['jelszo'] : '';
    $d = usersBetolt();
    $u = aktuelFelhasznalo($d);
    if (!$u) valasz(401, ['ok' => false, 'err' => 'Nincs bejelentkezve.']);
    if (!password_verify($jelszo, $u['hash'])) {
        usleep(300000);
        valasz(401, ['ok' => false, 'err' => 'Hibás jelszó — a törléshez a saját jelszavad kell.']);
    }
    $d['felhasznalok'] = array_values(array_filter($d['felhasznalok'], function ($x) use ($u) {
        return $x['email'] !== $u['email'];
    }));
    if (!usersMent($d)) valasz(500, ['ok' => false, 'err' => 'Nem sikerült törölni — próbáld újra.']);
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000,
            $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
    valasz(200, ['ok' => true]);
}

valasz(400, ['ok' => false, 'err' => 'ismeretlen művelet']);
