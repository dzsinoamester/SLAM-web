#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
idojaras.json készítése a HungaroMet nyílt adatszerveréről (odp.met.hu) — mért, órás adatok.
Csak Python 3.9+ kell hozzá (Windows-on: pip install tzdata).

  python idojaras-frissit.py            -> egyszer lefut, idojaras.json a script mellé kerül
  python idojaras-frissit.py --loop     -> 30 percenként újra
  python idojaras-frissit.py --file x.csv.zip   -> helyi fájlból (teszt)

Forrás: HungaroMet Nonprofit Zrt. (odp.met.hu) — a megjelenítésnél a forrás feltüntetése kötelező.
"""
import csv, io, json, math, os, re, sys, time, zipfile, urllib.request
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

BASE = 'https://odp.met.hu/weather/weather_reports/synoptic/hungary/hourly/'
LISTAK = [BASE + 'csv/', BASE]                 # ide kerülnek a HABP_1H_SYNOP_<idő>.csv.zip fájlok
VAROSOK = {'Szombathely': (47.23, 16.62), 'Budapest': (47.50, 19.04), 'Debrecen': (47.53, 21.63),
           'Pécs': (46.07, 18.23), 'Szeged': (46.25, 20.15),
           'Balaton': (46.90, 18.05)}      # Balaton = Siófok környéki állomás léghőmérséklete
REGGEL_ORA, ESTE_ORA = 7, 19                  # helyi idő szerint, a kártya "reggel" és "este" értéke
MAX_TAV_FOK = 0.45                            # ennél messzebbi állomást nem fogad el a városhoz
KIMENET = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'idojaras.json')
TZ = ZoneInfo('Europe/Budapest')

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'slam-visual-radio/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def legfrissebb_zip():
    hiba = []
    for lista in LISTAK:
        try:
            html = get(lista).decode('utf-8', 'ignore')
        except Exception as e:
            hiba.append('%s -> %s' % (lista, e)); continue
        nevek = sorted(set(re.findall(r'HABP_1H_SYNOP_\d{14}\.csv\.zip', html)))
        if nevek:
            return get(lista + nevek[-1])
        hiba.append('%s -> nincs HABP_1H_SYNOP_*.csv.zip a listában' % lista)
    raise RuntimeError('Nem találom az órás fájlt:\n  ' + '\n  '.join(hiba))

def beolvas(zip_bytes):
    z = zipfile.ZipFile(io.BytesIO(zip_bytes))
    szoveg = z.read(z.namelist()[0]).decode('utf-8', 'ignore')
    sorok = [l for l in szoveg.splitlines() if l.strip() and not l.startswith('#')]
    olv = csv.reader(sorok, delimiter=';')
    fej = [h.strip() for h in next(olv)]
    kis = [h.lower() for h in fej]
    def oszlop(*nevek):
        for n in nevek:
            if n.lower() in kis: return kis.index(n.lower())
        return None
    i_t, i_lat, i_lon = oszlop('Time'), oszlop('Latitude'), oszlop('Longitude')
    i_nev, i_ta = oszlop('StationName', 'Station Name'), oszlop('ta')
    i_r, i_sg = oszlop('r'), oszlop('sg')          # csapadék (mm/óra), globálsugárzás (W/m2) — az égbolt becsléséhez
    if None in (i_t, i_lat, i_lon, i_nev, i_ta):
        raise RuntimeError('Ismeretlen oszlopok a CSV-ben, fejléc: ' + ';'.join(fej))
    allomasok = {}
    for r in olv:
        try:
            t = float(r[i_ta].replace(',', '.'))
            if t <= -900: continue
            ido = datetime.strptime(r[i_t].strip()[:12], '%Y%m%d%H%M').replace(tzinfo=timezone.utc).astimezone(TZ)
            k = (r[i_nev].strip(), float(r[i_lat]), float(r[i_lon]))
        except (ValueError, IndexError):
            continue
        def szam(i):
            try:
                v = float(r[i].replace(',', '.')); return None if v <= -900 else v
            except (TypeError, ValueError, IndexError): return None
        allomasok.setdefault(k, {})[ido] = (t, szam(i_r) if i_r is not None else None, szam(i_sg) if i_sg is not None else None)
    return allomasok

def nap_magassag(lat, lon, ido):
    """Közelítő napmagasság fokban (az órás átlag közepére)."""
    u = ido.astimezone(timezone.utc)
    nap = u.timetuple().tm_yday
    d = math.radians(23.44) * math.sin(2 * math.pi * (284 + nap) / 365)
    ora = u.hour + u.minute / 60.0 + 0.5 + lon / 15.0 - 12.0
    la = math.radians(lat)
    sin_e = math.sin(la) * math.sin(d) + math.cos(la) * math.cos(d) * math.cos(math.radians(15 * ora))
    return math.degrees(math.asin(max(-1, min(1, sin_e))))

def ikon(k, ido, r, sg):
    """Az automata állomások nem mérnek felhőzetet, ezért: eső (csapadék), különben a besugárzás a derült égbolthoz képest."""
    if r is not None and r >= 0.1: return 'eso'
    el = nap_magassag(k[1], k[2], ido)
    if el < 3: return 'ejszaka'
    if sg is None: return None
    cz = math.sin(math.radians(el))
    tiszta = 1098 * cz * math.exp(-0.059 / cz)      # Haurwitz derült ég modell
    arany = sg / tiszta if tiszta > 0 else 0
    return 'nap' if arany >= 0.75 else ('reszben' if arany >= 0.35 else 'felhos')

def tav(a, b):
    return math.hypot((a[0] - b[0]), (a[1] - b[1]) * math.cos(math.radians(a[0])))

def ertek(sor, ora, ma):
    for ido, t in sor.items():
        if ido.date() == ma and ido.hour == ora and ido.minute < 30: return t[0]
    return None

def keszit(allomasok):
    ma = datetime.now(TZ).date()
    varosok, reggelek, estek = {}, [], []
    for nev, (la, lo) in VAROSOK.items():
        legjobb = min(allomasok, key=lambda k: tav((la, lo), (k[1], k[2])), default=None)
        if legjobb is None or tav((la, lo), (legjobb[1], legjobb[2])) > MAX_TAV_FOK: continue
        sor = allomasok[legjobb]
        utolso = max(sor); t, r_, sg_ = sor[utolso]
        ik = ikon(legjobb, utolso, r_, sg_)
        varosok[nev] = {'t': round(t), 'ikon': ik} if ik else round(t)
        r, e = ertek(sor, REGGEL_ORA, ma), ertek(sor, ESTE_ORA, ma)
        if r is not None: reggelek.append(r)
        if e is not None: estek.append(e)
    atl = lambda l: round(sum(l) / len(l)) if l else None
    return {'ma': {'reggel': atl(reggelek), 'este': atl(estek)}, 'varosok': varosok,
            'frissitve': datetime.now(TZ).isoformat(timespec='minutes'), 'forras': 'HungaroMet (odp.met.hu)'}

def fut(fajl=None):
    adat = beolvas(open(fajl, 'rb').read() if fajl else legfrissebb_zip())
    ki = keszit(adat)
    tmp = KIMENET + '.tmp'
    json.dump(ki, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    os.replace(tmp, KIMENET)
    print(datetime.now().strftime('%H:%M'), 'kész:', json.dumps(ki, ensure_ascii=False))

if __name__ == '__main__':
    fajl = sys.argv[sys.argv.index('--file') + 1] if '--file' in sys.argv else None
    while True:
        try: fut(fajl)
        except Exception as e: print('HIBA:', e, file=sys.stderr)      # a régi idojaras.json megmarad
        if '--loop' not in sys.argv: break
        time.sleep(30 * 60)
