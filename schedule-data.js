/* =========================================================
   SLAM — közös műsorrend-adat.
   Ezt tölti be mind az index.html, mind a musorrend.html
   a saját logikai <script>-jük ELŐTT, így a DAYS_FULL,
   DAYS_SHORT, HU_MONTHS_ABBR, DJ_PHOTOS és SHOWS globális
   változók mindkét helyen elérhetők — a műsorrendet mostantól
   csak ITT kell szerkeszteni.

   EGYEDI MŰSOROLDAL-LINK: ha egy adott műsorhoz saját oldal
   tartozik (nem a generikus musor-reszlet.html sablon), add
   hozzá az "url" mezőt az adott bejegyzéshez, pl.:
     {time:'20:00',end:'21:00',name:'Global Dance Radio', dj:'Rudy Cassago',
      desc:'...', genre:'Music', initial:'GDC TOP20',
      url:'/musor/global-dance-radio.html'}
   Ha nincs megadva "url", a link automatikusan a
   musor-reszlet.html?nev=<szlög>-re mutat.
   ========================================================= */

var DAYS_FULL  = ['Hétfő','Kedd','Szerda','Csütörtök','Péntek','Szombat','Vasárnap'];
var DAYS_SHORT = ['Hét','Ke','Sze','Csüt','Pén','Szo','Vas'];
var HU_MONTHS_ABBR = ['JAN','FEBR','MÁRC','ÁPR','MÁJ','JÚN','JÚL','AUG','SZEPT','OKT','NOV','DEC'];

var DJ_PHOTOS = {
  'Kalla Dzsínó': 'img/01/dzsino.png',
  'Rázga Zsombor': 'img/01/zsombi.png',
  'Rudy Cassago': 'img/01/gdc.svg',
  'Armin Van Buuren': 'img/01/armin.png',
  'Nicky Romero': 'img/01/nicky.png',
  'Afrojack': 'img/01/afrojack.png',
  'Tiësto': 'img/01/tiesto.png',
  'Oliver Heldens': 'img/01/oliver.png',
  'Spinnin Records': 'img/01/Spinnin.png',
  'DJ Dark': 'img/01/djdark.png',
  'Lucas & Steve': 'img/01/lucasandsteve2.png',
  'Top 40' : 'img/01/top%2040.png'
  // 'Dance 1000': 'img/01/dance1000.png',
  // 'House Top 1000': 'img/01/housetop1000.png'
  // 'Hardwell': 'img/01/hardwell.png',
  // 'Martin Garrix': 'img/01/martin.png',
  // 'David Guetta': 'img/01/david.png',
  // 'Sam Feldt': 'img/01/samfeldt.png',
  // 'Skytech': 'img/01/skytech.png',
};

/* =========================================================
   SLAM ESEMÉNYEK (tematikus arculat-váltás).

   Egy-egy nagyobb esemény (pl. SLAM DANCE 1000, HOUSE TOP 1000)
   idejére az OLDAL MINDEN ELEME automatikusan átváltozik: a műsorrend
   nappali sávjai az esemény blokkjaira cserélődnek, a hero-kártya, a
   mini lejátszó-sáv és a műsor-kártyák pedig az esemény saját
   háttérképét / logóját kapják.

   Az esemény IDEJE az admin.html „Műsorrend” fülén az „Esemény"
   szekcióban adható meg: időszak (dátumtól dátumig) ÉS az esemény
   SÁVAI (kezdés, vég, név, műsorvezető) — ugyanúgy, mint a rendes
   műsorrendnél. Adatban: schedule.events = [ {id, from, to, rows} ],
   a rows optional: ha nincs vagy üres, a lenti blocks alap-sávok
   érvényesek. Itt a TARTALOM van megadva: név, logó, színek.
   ÚJ esemény hozzáadása = új bejegyzés ebbe a listába (az admin
   legördülője és minden vizuális elem automatikusan követi).
   ========================================================= */
var SLAM_EVENTS = {
  dance1000: {
    id: 'dance1000',
    name: 'SLAM DANCE 1000',
    initial: 'DANCE 1000',
    desc: 'Egész nap a legnagyobb tánczenék — a 1000 legnagyobb dance-sláger non-stop.',
    logo: 'img/01/dance1000.png',
    bg: 'img/01/slamdance1000-fejlec.jpg',
    accent: '#22e07a',
    pill: '#1f55e0', /* az esemény idő-pirulájának és play-gombjának színe (referencia: kék) */
    blocks: [
      { time: '09:00', end: '10:00' },
      { time: '10:00', end: '12:00' },
      { time: '12:00', end: '14:00' },
      { time: '14:00', end: '16:00' },
      { time: '16:00', end: '17:00' }
    ]
  },
  housetop1000: {
    id: 'housetop1000',
    name: 'HOUSE TOP 1000',
    initial: 'HOUSE TOP 1000',
    desc: 'Egész nap a legnagyobb house-zenék — a 1000 legnagyobb house-klubhimnusz non-stop.',
    logo: 'img/01/housetop1000.png',
    bg: 'img/01/housetop1000-fejlec.jpg',
    accent: '#26e07d',
    pill: '#1f55e0', /* HOUSE TOP: KÉK idő-pirula és play-gomb a referencia szerint (a cím zöld) */
    blocks: [
      { time: '09:00', end: '10:00' },
      { time: '10:00', end: '12:00' },
      { time: '12:00', end: '14:00' },
      { time: '14:00', end: '16:00' },
      { time: '16:00', end: '17:00' }
    ]
  }
};

var SHOWS = {
  0:[
    {time:'00:00',end:'07:00',name:'WE. LOVE. NIGHT', dj:'', desc:'Megállás nélkül a legjobb SLAM-zenék, a legtöbb DANCE és ELEKTRONIKUS zenével fűszerezve.',genre:'Music',initial:'NON-STOP', url:'.'},
    {time:'07:00',end:'10:00',name:'EARLY BIRDS', dj:'', desc:'',genre:'Music',initial:'EARLY B.', url:'.'},
    {time:'10:00',end:'12:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WORK', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'16:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'16:00',end:'19:00',name:'SLAM AFTERNOON', dj:'', desc:'',genre:'Music',initial:'AFTERNOON', url:'.'},
    {time:'19:00',end:'21:00',name:'SLAM THROWBACK', dj:'', desc:'',genre:'Music',initial:'SLAM THROWBACK', url:'.'},
    {time:'21:00',end:'00:00',name:'EVENING BITES', dj:'', desc:'',genre:'Music',initial:'NIGHT', url:'.'},
  ],
  1:[
    {time:'00:00',end:'07:00',name:'WE. LOVE. NIGHT', dj:'', desc:'Megállás nélkül a legjobb SLAM-zenék, a legtöbb DANCE és ELEKTRONIKUS zenével fűszerezve.',genre:'Music',initial:'NON-STOP', url:'.'},
    {time:'07:00',end:'10:00',name:'EARLY BIRDS', dj:'', desc:'',genre:'Music',initial:'EARLY B.', url:'.'},
    {time:'10:00',end:'12:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WORK', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'16:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'16:00',end:'19:00',name:'SLAM AFTERNOON', dj:'', desc:'',genre:'Music',initial:'AFTERNOON', url:'.'},
    {time:'19:00',end:'21:00',name:'SLAM THROWBACK', dj:'', desc:'',genre:'Music',initial:'SLAM THROWBACK', url:'.'},
    {time:'21:00',end:'00:00',name:'EVENING BITES', dj:'', desc:'',genre:'Music',initial:'NIGHT', url:'.'},
    
  ],
  2:[
    {time:'00:00',end:'07:00',name:'WE. LOVE. NIGHT', dj:'', desc:'Megállás nélkül a legjobb SLAM-zenék, a legtöbb DANCE és ELEKTRONIKUS zenével fűszerezve.',genre:'Music',initial:'NON-STOP', url:'.'},
    {time:'07:00',end:'10:00',name:'EARLY BIRDS', dj:'', desc:'',genre:'Music',initial:'EARLY B.', url:'.'},
    {time:'10:00',end:'12:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WORK', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'16:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'16:00',end:'19:00',name:'SLAM AFTERNOON', dj:'', desc:'',genre:'Music',initial:'AFTERNOON', url:'.'},
    {time:'19:00',end:'21:00',name:'SLAM THROWBACK', dj:'', desc:'',genre:'Music',initial:'SLAM THROWBACK', url:'.'},
    {time:'21:00',end:'00:00',name:'EVENING BITES', dj:'', desc:'',genre:'Music',initial:'NIGHT', url:'.'},
  ],
  3:[
    {time:'00:00',end:'07:00',name:'WE. LOVE. NIGHT', dj:'', desc:'Megállás nélkül a legjobb SLAM-zenék, a legtöbb DANCE és ELEKTRONIKUS zenével fűszerezve.',genre:'Music',initial:'NON-STOP', url:'.'},
    {time:'07:00',end:'10:00',name:'EARLY BIRDS', dj:'', desc:'',genre:'Music',initial:'EARLY B.', url:'.'},
    {time:'10:00',end:'12:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WORK', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'16:00',name:'SLAM WORKDAY', dj:'', desc:'',genre:'Music',initial:'WORKDAY', url:'.'},
    {time:'16:00',end:'19:00',name:'SLAM AFTERNOON', dj:'', desc:'',genre:'Music',initial:'AFTERNOON', url:'.'},
    {time:'19:00',end:'21:00',name:'SLAM THROWBACK', dj:'', desc:'',genre:'Music',initial:'SLAM THROWBACK', url:'.'},
    {time:'21:00',end:'00:00',name:'EVENING BITES', dj:'', desc:'',genre:'Music',initial:'NIGHT', url:'.'},
  ],
  4:[
    {time:'00:00',end:'06:00',name:'WE. LOVE. NIGHT', dj:'', desc:'Megállás nélkül a legjobb SLAM-zenék, a legtöbb DANCE és ELEKTRONIKUS zenével fűszerezve.',genre:'Music',initial:'NON-STOP', url:'.'},
    {time:'06:00',end:'07:00',name:'BEST OF WEEKENDER', dj:'', desc:'Az előző hét legjobb WEEKENDER mixe a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'07:00',end:'08:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'08:00',end:'09:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'09:00',end:'10:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'10:00',end:'11:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixmsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'11:00',end:'12:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'12:00',end:'13:00',name:'DJ DARK BY WEEKENDER', dj:'DJ Dark', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'13:00',end:'14:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'14:00',end:'15:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'15:00',end:'16:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},  
    {time:'16:00',end:'17:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'17:00',end:'18:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'18:00',end:'19:00',name:'LUCAS & STEVE BY WEEKENDER', dj:'Lucas & Steve', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'19:00',end:'20:00',name:'HELDEEP BY WEEKENDER', dj:'Oliver Heldens', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'20:00',end:'21:00',name:'PROTOCOL BY WEEKENDER', dj:'Nicky Romero', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'21:00',end:'22:00',name:'PRISMATIC BY WEEKENDER', dj:'Tiësto', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'22:00',end:'00:00',name:'ASOT BY WEEKENDER', dj:'Armin Van Buuren', desc:'A SLAM leghosszabb elektronikus mixműsora Armin Van Buuren vezetésével a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
  ],
  5:[
    {time:'00:00',end:'01:00',name:'SPINNIN BY WEEKENDER', dj:'Spinnin Records', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'01:00',end:'02:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'02:00',end:'03:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'03:00',end:'04:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'04:00',end:'05:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixmsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'05:00',end:'06:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'06:00',end:'07:00',name:'WEEKENDER', dj:'', desc:'A SLAM leghosszabb elektronikus mixműsora a hétvége elkezdéséhez.',genre:'Music',initial:'WEEKENDER', url:'.'},
    {time:'07:00',end:'10:00',name:'GOOD MORNING!', dj:'', desc:'',genre:'Music',initial:'EARLY B.', url:'.'},
    {time:'10:00',end:'12:00',name:'WEEKEND', dj:'', desc:'',genre:'Music',initial:'WEEKEND', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WEEKEND', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'17:00',name:'NON-STOP TOP 40', dj:'Top 40', desc:'',genre:'Music',initial:'NON-STOP TOP 40', url:'.'},
    {time:'17:00',end:'20:00',name:'WEEKEND', dj:'', desc:'',genre:'Music',initial:'WEEKEND', url:'.'},
    {time:'20:00',end:'21:00',name:'Global Dance Radio', dj:'Rudy Cassago', desc:'',genre:'Music',initial:'GDC TOP20', url:'.'},          
    {time:'21:00',end:'00:00',name:'Club Vibes Radio', dj:'Kalla Dzsínó', desc:'',genre:'Music',initial:'CVR', url:'.'},          
  ],
  6:[
    {time:'00:00',end:'01:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'01:00',end:'02:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'02:00',end:'03:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'03:00',end:'04:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'04:00',end:'05:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'05:00',end:'06:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'06:00',end:'07:00',name:'SLAM MIXES', dj:'', desc:'',genre:'Music',initial:'MIXES', url:'.'},
    {time:'07:00',end:'10:00',name:'GOOD MORNING!', dj:'', desc:'',genre:'Music',initial:'GOOD MORNING!', url:'.'},
    {time:'10:00',end:'12:00',name:'WEEKEND', dj:'', desc:'',genre:'Music',initial:'WEEKEND', url:'.'},
    {time:'12:00',end:'14:00',name:'HOUSE AT WEEKEND', dj:'', desc:'',genre:'Music',initial:'HOUSE', url:'.'},
    {time:'14:00',end:'17:00',name:'NON-STOP TOP 40', dj:'Top 40', desc:'',genre:'Music',initial:'NON-STOP TOP 40', url:'.'},
    {time:'17:00',end:'21:00',name:'WEEKEND', dj:'', desc:'',genre:'Music',initial:'WEEKEND', url:'.'},
    {time:'21:00',end:'00:00',name:'ChillOUT WEEKEND', dj:'', desc:'Megállás nélkül a legjobb lazító mixek a vasárnapi esti pihenéshez.',genre:'Music',initial:'CHILL', url:'.'},
  ]
};

/* =========================================================
   SLAM_SCHEDULE — dátum szerinti (naptári) felülírások.

   A fenti SHOWS tömb az ISMÉTLŐDŐ HETI SABLON (hétfő..vasárnap) —
   ez marad az alapértelmezett minden olyan napra, amire nincs
   egyedi bejegyzés. Az admin.html "Műsorrend" szekciójában viheted
   fel egy-egy KONKRÉT NAPTÁRI NAPRA (pl. 2026-10-01) az attól a
   naptól eltérő műsorrendet — akár jóval előre is eltervezve.
   Ezeket a felülírásokat ugyanabból a JSONBinből olvassuk ki, amit
   az admin ír (ugyanaz a Bin, mint a TRENDING-hez használt posts —
   csak egy másik kulcs alatt, "schedule.overrides.<ÉÉÉÉ-HH-NN>").

   HASZNÁLAT az oldalakon (index.html, musorrend.html):
   ne közvetlenül a SHOWS[hétnapja]-t olvasd ki egy adott naptári
   napra, hanem: SLAM_SCHEDULE.getShowsFor(dateObjektum) — ez adja
   vissza a felülírást, ha van, egyébként a heti sablont.
   Mivel a betöltés hálózati kérés (aszinkron), az oldal saját
   renderelő kódja várja meg a SLAM_SCHEDULE.ready Promise-t az
   első kirajzolás előtt, hogy ne "villanjon" a sablon-adat. */
var SLAM_SCHEDULE = (function () {
  /* A tároló a SAJÁT szervereden van (adatok.php) — csak olvasunk
    belőle (GET), a mentés az admin.html-ből történik. Ugyanaz a
    rekord-szerkezet, mint a régi JSONBin-ben volt. */
  var ADATOK_URL = window.SLAM_ADATOK_URL || 'adatok.php?f=tarolo';

  var overrides = {}; /* 'ÉÉÉÉ-HH-NN' -> [ {time,end,name,dj,desc,genre,initial,url,photo}, ... ] */
  var periods = [];   /* [ {from:'ÉÉÉÉ-HH-NN', to:'ÉÉÉÉ-HH-NN', rows:[...]}, ... ] — IDŐSZAKOS felülírások */
  var events = [];    /* [ {id:'dance1000', from:'ÉÉÉÉ-HH-NN', to:'ÉÉÉÉ-HH-NN'}, ... ] — ESEMÉNY-időszakok (arculat-váltás) */

  /* ---- idő <-> perc segédek (esemény-egyesítéshez) ---- */
  function toMins(t) {
    var p = String(t || '0:0').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function fmtMins(m) {
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function cloneRow(r, over) {
    var c = {}, k;
    for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) c[k] = r[k];
    if (over) for (k in over) if (Object.prototype.hasOwnProperty.call(over, k)) c[k] = over[k];
    return c;
  }

  function dateKey(d) {
    var y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function weekdayIdx(d) {
    var jd = d.getDay();
    return jd === 0 ? 6 : jd - 1;
  }
  /* a megadott Date-hez tartozó műsorsáv: egyedi felülírás (akár ÜRES tömb
    is lehet, ha a napra szándékosan nincs adás felvíve), egyébként a heti
    sablon (SHOWS[a nap hétköznapja]) */
  /* a dátumot lefedő IDŐSZAK (from <= d <= to, ISO dátumoknál a szöveges
     rendezés pontos) — több is fedheti, ilyenkor a legutóbb felvett nyer */
  function periodFor(d) {
    var key = dateKey(d), hit = null, i, p;
    for (i = 0; i < periods.length; i++) {
      p = periods[i];
      if (p && p.from && p.to && key >= p.from && key <= p.to) hit = p;
    }
    return hit;
  }
  /* a dátumot lefedő ESEMÉNY (schedule.events időszak) → a SLAM_EVENTS
     definíció (név, logó, háttérkép, sávok), vagy null. Több is fedheti
     ugyanazt a napot, ilyenkor a legutóbb felvett nyer. */
  function eventFor(d) {
    var key = dateKey(d), hit = null, i, e;
    for (i = 0; i < events.length; i++) {
      e = events[i];
      if (e && e.from && key >= e.from && (!e.to || key <= e.to) &&
          typeof SLAM_EVENTS !== 'undefined' && SLAM_EVENTS[e.id]) hit = e;
    }
    if (!hit) return null;
    var def = SLAM_EVENTS[hit.id];
    /* az időszak SAJÁT sávjai (admin „Esemény” szekció, rows) felülírják
       a registry alap-blokkokat — ha nincs rows vagy üres, a blocks áll */
    var custom = null;
    if (Array.isArray(hit.rows) && hit.rows.length) {
      custom = hit.rows.filter(function (b) { return b && b.time && b.end; });
      if (!custom.length) custom = null;
    }
    if (!custom) return def;
    var merged = {}, k;
    for (k in def) { if (Object.prototype.hasOwnProperty.call(def, k)) merged[k] = def[k]; }
    merged.blocks = custom;
    return merged;
  }

  /* Az esemény sávjai ÁTFEDIK a nap alap-műsorrendjét (heti sablón vagy
     felülírásból): az ablakon (első sáv kezdete → utolsó sáv vége) belül
     lévő sorok eltűnnek, az ablak szélén lévők levágódnak, és bekerülnek
     az esemény saját blokkjai — a műsor neve, logója és teljes
     arculata innentől minden oldalon magától megjelenik. */
  function applyEvent(rows, ev) {
    if (!ev || !Array.isArray(ev.blocks) || !ev.blocks.length) return rows;
    var winS = toMins(ev.blocks[0].time);
    var winE = toMins(ev.blocks[ev.blocks.length - 1].end);
    if (winE <= winS) winE += 1440; /* éjfélt átnyúló esemény-ablak */
    var out = [];
    (rows || []).forEach(function (r) {
      var s = toMins(r.time), e = toMins(r.end);
      if (e <= s) e += 1440; /* éjfélt átnyúló alap-sáv */
      if (e <= winS || s >= winE) { out.push(r); return; }        /* nincs átfedés */
      if (s < winS) out.push(cloneRow(r, { end: fmtMins(winS) })); /* bal oldali maradék */
      if (e > winE) out.push(cloneRow(r, { time: fmtMins(winE) })); /* jobb oldali maradék */
    });
    ev.blocks.forEach(function (b) {
      out.push({
        time: b.time, end: b.end, name: b.name || ev.name, dj: b.dj || '',
        desc: b.desc || ev.desc || '', genre: 'Music',
        initial: b.initial || ev.initial || '',
        url: b.url || '.', photo: b.photo || '', event: ev.id
      });
    });
    out.sort(function (a, b) { return toMins(a.time) - toMins(b.time); });
    return out;
  }

  /* A sorrend: KONKRÉT NAP (legpontosabb) → IDŐSZAK → heti sablon,
     majd ezek FÖLÉ még rápakolódik az adott napot fedő ESEMÉNY. */
  function getShowsFor(d) {
    var key = dateKey(d), base;
    if (Object.prototype.hasOwnProperty.call(overrides, key)) base = overrides[key];
    else {
      var p = periodFor(d);
      base = (p && Array.isArray(p.rows)) ? p.rows : (SHOWS[weekdayIdx(d)] || []);
    }
    var ev = eventFor(d);
    return ev ? applyEvent(base, ev) : base;
  }

  /* ---- OLDAL-TÉMA ----
     Ha ÉPPEN egy eseménysáv szól, a <html> elem kap egy .slam-event
     osztályt (és .slam-event-<id> jelölőt), plusz --slam-event-* CSS
     változókat — a slamcss-all.css ezekre építi a hero-kártya, a mini
     lejátszó-sáv és a teljes képernyős lejátszó automatikus
     átváltozását. Így minden oldalon (index, műsorrend, blogok, …)
     egyetlen közös kapcsoló vezérli a kinézetet. */
  var themedId = null;
  function applyEventTheme() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    var now = new Date();
    var list = getShowsFor(now) || [];
    var nm = now.getHours() * 60 + now.getMinutes();
    var ev = null, i, s, st, en, n;
    for (i = 0; i < list.length; i++) {
      s = list[i];
      if (!s.event) continue;
      st = toMins(s.time); en = toMins(s.end);
      if (en <= st) en += 1440;
      n = nm; if (en > 1440 && nm < st) n += 1440;
      if (n >= st && n < en) {
        if (typeof SLAM_EVENTS !== 'undefined' && SLAM_EVENTS[s.event]) ev = SLAM_EVENTS[s.event];
        break;
      }
    }
    var root = document.documentElement;
    var id = ev ? ev.id : null;
    if (id !== themedId) {
      if (themedId) root.classList.remove('slam-event', 'slam-event-' + themedId);
      if (id) root.classList.add('slam-event', 'slam-event-' + id);
      themedId = id;
    }
    if (ev) {
      var st2 = root.style;
      if (ev.bg) st2.setProperty('--slam-event-bg', 'url("' + ev.bg + '")');
      if (ev.logo) st2.setProperty('--slam-event-logo', 'url("' + ev.logo + '")');
      if (ev.accent) st2.setProperty('--slam-event-accent', ev.accent);
      if (ev.pill) st2.setProperty('--slam-event-pill', ev.pill);
    }
  }
  function hasOverride(d) {
    if (Object.prototype.hasOwnProperty.call(overrides, dateKey(d))) return true;
    return !!periodFor(d);
  }

  function refresh() {
    /* a slam-adatok.js a legjobban elérhető forrást választja (Vercel /api
       → régi PHP → statikus JSON); ha nincs betöltve, a régi egyetlen cím */
    var kereses = (window.SLAM_ADATOK && SLAM_ADATOK.get)
      ? SLAM_ADATOK.get()
      : fetch(ADATOK_URL, { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('adatok GET ' + r.status);
          return r.json();
        });
    return kereses
      .then(function (record) {
        /* a teljes rekord elérhető legyen az oldalakon is (admin "Műsorok /
           Műsorvezetők / Állomások / Karrier" fülei) — SLAM_RECORD. Ha nincs
           ilyen kulcs a rekordban, minden a régi statikus adatokról fut. */
        try { window.SLAM_RECORD = record; } catch (e) {}
        var sched = record && record.schedule;
        if (sched && sched.overrides && typeof sched.overrides === 'object') {
          overrides = sched.overrides;
        }
        /* időszakos felülírások — régi tárolóban nincs ilyen kulcs, akkor üres tömb */
        periods = (sched && Array.isArray(sched.periods))
          ? sched.periods.filter(function (p) {
              return p && typeof p.from === 'string' && typeof p.to === 'string' && Array.isArray(p.rows);
            })
          : [];
        /* esemény-időszakok (arculat-váltás) — régi tárolóban nincs ilyen kulcs */
        events = (sched && Array.isArray(sched.events))
          ? sched.events.filter(function (e) {
              return e && typeof e.id === 'string' && typeof e.from === 'string' &&
                (!e.to || typeof e.to === 'string') &&
                typeof SLAM_EVENTS !== 'undefined' && SLAM_EVENTS[e.id];
            })
          : [];
        applyEventTheme();
      })
      .catch(function (err) {
        console.error('SLAM: nem sikerült a műsorrend-felülírásokat betölteni, a heti alap-műsorrend marad érvényben.', err);
      });
  }

  var api = {
    ready: refresh(),      /* az első betöltés Promise-a */
    refresh: refresh,      /* újra lekérdezhető (pl. időzítve), hogy admin-szerkesztés után frissüljön a nyílvános oldal is */
    getShowsFor: getShowsFor,
    hasOverride: hasOverride,
    periodFor: periodFor,   /* a dátumot lefedő időszak (vagy null) — pl. "időszak" felirat jelzéséhez */
    eventFor: eventFor,     /* a dátumot lefedő ESEMÉNY definíció (vagy null) */
    applyEventTheme: applyEventTheme, /* téma újraszámítása (műsorváltás / éjféli váltás) */
    dateKey: dateKey,
    weekdayIdx: weekdayIdx
  };
  /* a téma a műsorváltásoknál (pl. 10:00-kor esemény indul) magától
     frissüljön még azokon az oldalakon is, amelyek csak ritkán
     töltik újra az adatot */
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    setInterval(function () { try { applyEventTheme(); } catch (e) {} }, 60000);
  }
  return api;
})();
