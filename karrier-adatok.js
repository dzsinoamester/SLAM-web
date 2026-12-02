/* =========================================================
   SLAM — karrier adatok (karrier.html + karrier-reszlet.html).
   Ezt tölti be mindkét karrier-oldal a saját logikai <script>-je
   ELŐTT, így a KARRIER_CATS és KARRIER_JOBS globálisok mindkét
   helyen elérhetők — az álláshirdetéseket csak ITT kell szerkeszteni.

   ÚJ pozíció: új bejegyzés a KARRIER_JOBS listába. A "slug" lesz
   a karrier-reszlet.html?nev=<slug> URL része — egyedi legyen!
   A kategóriának szerepelnie kell a KARRIER_CATS között is,
   különben a szűrő nem jeleníti meg.
   ========================================================= */

var KARRIER_CATS = [];

var KARRIER_JOBS = [
  {
    slug: 'radios-musorvezeto',
    title: 'Rádiós műsorvezető',
    cat: 'Műsor',
    type: 'Részmunkaidő',
    place: 'Budapest',
    intro: 'A SLAM Magyarország vezető dance rádióállomása — napi szinten több százezer hallgatóval. Most bővül a műsorvezetői csapatunk: keressük azt a hangot, amelyik együtt lélegzik a zenével és a hallgatókkal. Nálunk nem egy sablonműsort kapsz, hanem teret a saját stílusodnak egy olyan márkán belül, amit az ország egész tánczenei közössége ismer.',
    duties: [
      'Napi élő műsorvezetés a stúdióból, a SLAM zenei arculatához igazodva',
      'Műsorblokkok felépítése, időzítése és vezetése (hírek, ajánlók, dedikálások)',
      'Hallgatói tartalmak kezelése: kérések, üzenetek, social média bejátszások',
      'Élő események, koncertek és promóciók moderálása helyszínen',
      'Részvétel a műsorstratégia és a tartalmi koncepció alakításában'
    ],
    requires: [
      'Van rádiós vagy élő műsorvezetői tapasztalatod (stúdiógyakorlat előny)',
      'Magabiztos, természetes beszédstílus, jó helyzetfelismerő képesség',
      'Erős zenei érzék, a dance/elektronikus zene otthonos ismerete',
      'Csapatjátékos vagy és pontosan tartod a határidőket',
      'Előny: saját hangminta (demo) vagy podcast'
    ],
    offers: [
      'Rugalmas beosztás, részmunkaidőben is végezhető',
      'Korszerű stúdiótechnika és profi háttércsapat',
      'Kreatív szabadság a saját műsorszakaszodban',
      'Belépő az élő zenei események, fesztiválok világába',
      'A SLAM márkájának és közösségének ereje'
    ]
  },
  {
    slug: 'musorszerkeszto',
    title: 'Műsorszerkesztő',
    cat: 'Műsor',
    type: 'Teljes munkaidő',
    place: 'Hibrid',
    intro: 'A műsorrend a rádió gerince — és téged keresünk, aki ezt napról napra a legjobb formában tartja. Műsorszerkesztőként te alakítod, hogy mit hallgat a SLAM közönsége: a zenei blokkoktól a tematikus műsorokon át a különleges tartalmakig.',
    duties: [
      'Napi és heti műsorrend összeállítása, frissítése',
      'Zenei playlistek összeállítása az arculat és a hallgatói adatok mentén',
      'Műsorok tartalmi előkészítése: szövegek, bejátszások, vendégek',
      'Kooperáció a műsorvezetőkkel és a technikai csapattal',
      'Hallgatói visszajelzések és adatok elemzése a műsorstratégia javítására'
    ],
    requires: [
      'Volt már dolgod tartalomgyártással vagy műsorstruktúrával',
      'Precíz szervezőkészség, egyszerre több feladat kezelése',
      'Kiváló magyar nyelvi készség',
      'Érdeklődés a dance és elektronikus zene iránt',
      'Előny: rádiós vagy média tapasztalat, CMS-ismeret'
    ],
    offers: [
      'Teljes munkaidős, stabil állás',
      'Hibrid munkavégzés (iroda + távmunka)',
      'Modern eszközök, belső képzések',
      'Fiatalos, lendületes csapat',
      'Karrierút a tartalmi vezetői szerepek felé'
    ]
  },
  {
    slug: 'social-media-menedzser',
    title: 'Social media menedzser',
    cat: 'Online',
    type: 'Teljes munkaidő',
    place: 'Távmunka',
    intro: 'A SLAM a neten él: Instagram, TikTok, YouTube, Facebook — és most rád bízzuk, hogy ezek mind egységes, szerethető történetet meséljenek. Ha tudod, hogyan szólítsd meg a 18–34 közötti közönséget egy jó Reellel, ez a te állásod.',
    duties: [
      'Napi posztok, sztorik, Reels és TikTok tartalmak tervezése és gyártása',
      'Közösségmenedzselés: kommentek, üzenetek, hallgatói párbeszéd',
      'Kampányok tervezése és végrehajtása (műsorpromó, események, partnerek)',
      'Statisztikák figyelése, riportálás, optimalizálás',
      'Együttműködés a műsorvezetőkkel és a grafikusokkal'
    ],
    requires: [
      'Biztos rálátás a főbb social platformok működésére',
      'Villámgyors tartalomgyártás mobilnal és Canva/Figma szinten',
      'Éles hangérzék: tudsz írni úgy, hogy az "SLAMesen" szóljon',
      'Alapszintű videószerkesztés (CapCut, Premiere vagy hasonló)',
      'Előny: tapasztalat rádióval, márkával vagy médiával'
    ],
    offers: [
      'Teljes távmunka, saját időbeosztással',
      'Kreatív szabadság és saját felelősségi kör',
      'Kész eszközök és tartalmi keretek',
      'Részvétel élő eseményeken, fesztiválokon',
      'Teljesítményhez kötött bónuszlehetőség'
    ]
  },
  {
    slug: 'videos-tartalomkeszito',
    title: 'Videós tartalomkészítő',
    cat: 'Online',
    type: 'Részmunkaidő',
    place: 'Budapest',
    intro: 'A stúdióban mindig történik valami — a te dolgod lesz, hogy mindezt képben is elmeséld. Interjúk, kulisszák mögötti pillanatok, eseményvágatok: a SLAM YouTube-csatornájának hangja a te kezedben lesz.',
    duties: [
      'Stúdió- és eseményfelvételek készítése, vágása',
      'Rövidformátumú videók (Reels, Shorts, TikTok) gyártása',
      'Interjúk és backstage tartalmak rögzítése',
      'Feliratok, grafikák, thumbnail-ek elkészítése',
      'Kiadási naptár vezetése és feltöltések menedzselése'
    ],
    requires: [
      'Videós portfólió (bármilyen platformon)',
      'Magabiztos vágótudás (Premiere, DaVinci vagy Final Cut)',
      'Erős vizuális érzék és tempóérzék',
      'Saját felszerelés előny, de a stúdióbiztosítás adott',
      'Rugalmas megjelenés élő eseményeken'
    ],
    offers: [
      'Részmunkaidő, rugalmas óraszám',
      'Teljes stúdió- és vágófelszerelés helyben',
      'Bemutatkozás egy országos márka csatornáján',
      'Kreatív vezetői támogatás',
      'Növekedés teljes állás vagy projektvezető irányba'
    ]
  },
  {
    slug: 'webfejleszto',
    title: 'Webfejlesztő',
    cat: 'Online',
    type: 'Rugalmas',
    place: 'Távmunka',
    intro: 'A slamwelovemusic.hu a rádió napi kapuja — miatta keresnek műsort, indítják el a streames lejátszót, böngészik a blogot. Ha szereted a letisztult, gyors és szép felületeket, csatlakozz a digitális csapathoz.',
    duties: [
      'A SLAM weboldal fejlesztése, karbantartása (HTML/CSS/JS)',
      'Új funkciók tervezése és megvalósítása (lejátszó, műsorrend, blog)',
      'Reszponzív megjelenés és teljesítmény optimalizálása',
      'Együttműködés a tartalmi és marketing csapattal',
      'Hibák feltárása és javítása, folyamatos fejlesztés'
    ],
    requires: [
      'Magabiztos HTML, CSS és JavaScript tudás',
      'Responszív és akadálymentes felületek ismerete',
      'Git-alapú munkafolyamat ismerete',
      'Önálló, proaktív munkavégzés',
      'Előny: Svelte/React, PHP, alapszintű backend-ismeret'
    ],
    offers: [
      'Teljes távmunka, rugalmas munkaidő',
      'Modern eszköztár, saját hardver támogatása',
      'Valódi, országosan látható terméken dolgozhatsz',
      'Képzési keret konferenciákra, kurzusokra',
      'Hosszú távú, együttműködésre építő kapcsolat'
    ]
  },
  {
    slug: 'irodai-asszisztens',
    title: 'Irodai asszisztens',
    cat: 'Iroda',
    type: 'Teljes munkaidő',
    place: 'Budapest',
    intro: 'A jó műsor mögött jó szervezettség áll. Irodai asszisztensként te leszel a csapat hátországa: te intézed, hogy minden a helyén és időben legyen — a szerződésektől a partnertalálkozókig.',
    duties: [
      'Napi irodai ügyintézés, adminisztráció, dokumentumkezelés',
      'Partnerek és vendégek szervezése, kommunikáció',
      'Események és forgatások logisztikája',
      'Kapcsolattartás a könyveléssel és a jogi területtel',
      'Támogatás a vezetőség munkájában'
    ],
    requires: [
      'Precíz, rendszerszintű gondolkodás',
      'Magabiztos Office/Google Workspace használat',
      'Kiváló kommunikáció, diszkréció',
      'Nyitottság a gyorsan változó helyzetekre',
      'Előny: hasonló területen szerzett tapasztalat'
    ],
    offers: [
      'Teljes munkaidős, stabil állás',
      'Központi, jól megközelíthető iroda',
      'Barátságos, támogató légkör',
      'Betanítás és folyamatos segítség',
      'Cafetéria és egyéb juttatások'
    ]
  }
];
