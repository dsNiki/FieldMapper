# Terepi geoadatgyűjtő alkalmazás készítése Androidra a Google Maps SDK segítségével

**Tantárgy:** Térinformatika – 3. beadandó feladat
**Téma:** Google Maps API for Mobile (Android)
**Készítette:** DN
**Mintaalkalmazás:** FieldMapper (Android, React Native / Expo)

---

## 1. Bevezetés és a feladat

A feladat annak ismertetése, hogyan lehet olyan okostelefonos alkalmazást készíteni, amellyel egy földtudós szakember a terepen adatokat gyűjthet. A kiírás minimális feltételei:

- az alkalmazásban legyen térkép;
- a térképre lehessen pontokat, vonalakat és felületeket rajzolni;
- lehessen fényképet készíteni, és a fénykép neve attribútumként mentődjön el a berajzolt objektumhoz;
- lehessen kézzel attribútumadatokat felvenni.

A választott operációs rendszer az Android, a térképi alap a Google Maps SDK for Android. A dokumentáció három részből áll. Először bemutatom magát az eszközt, és azt, hogy milyen térinformatikai feladatokra használható. Ezután egy saját példán, a FieldMapper nevű alkalmazáson keresztül megmutatom, hogyan oldottam meg vele a fenti feladatot. Végül értékelem, mennyire alkalmas az eszköz terepi adatgyűjtésre, milyen kiegészítő eszközök kellenek hozzá, és mivel váltható ki.

A mintaalkalmazás nem csak elméleti vázlat: elkészült, Android telefonon fut, és a kiírás minden pontját teljesíti.

---

## 2. A Google Maps Platform és a Maps SDK for Android

### 2.1 Mi az a Maps SDK for Android?

A Google Maps Platform a Google térképes szolgáltatásainak fejlesztőknek szóló csomagja. Webes, mobilos és szerveroldali részekből áll: térképmegjelenítés, címkeresés (geokódolás), útvonaltervezés, helyadatbázis (Places) és még több. Mobilalkalmazáshoz a **Maps SDK for Android** a megfelelő rész. Ez egy natív programkönyvtár, amely egy interaktív Google-térképet ágyaz be az alkalmazásba.

Az SDK nem kész alkalmazás, hanem építőelem. A térképet megjeleníti, kezeli a nagyítást, a görgetést és a forgatást, és lehetővé teszi, hogy a program saját tartalmat rajzoljon rá. Hogy a térképen mi történjen, azt a fejlesztő dönti el.

### 2.2 A térinformatikai szempontból fontos képességek

A terepi adatgyűjtéshez az SDK képességei közül a következők a lényegesek:

| Képesség | Mire jó a terepen |
|---|---|
| **Térképtípusok:** normál, műholdas, hibrid, domborzati | A műholdkép és a domborzat sokkal jobban segít egy kibúvás vagy egy bányafal felismerésében, mint az úthálózatos térkép. |
| **Marker** (jelölő) | Pontszerű objektum, pl. mintavételi hely vagy fúráspont megjelenítése. |
| **Polyline** (törtvonal) | Vonalas objektum, pl. vető, szelvényvonal, terepbejárás útvonala. |
| **Polygon** (sokszög) | Felületi objektum, pl. feltárás, csuszamlás vagy bánya körvonala. |
| **Circle, Ground overlay, Tile overlay** | Kör alakú puffer, georeferált kép (pl. szkennelt földtani térkép) vagy saját csempeszolgáltatás ráhelyezése. |
| **Térképkattintás esemény** | A koppintás földrajzi koordinátát ad vissza. Erre épül a rajzolás. |
| **Húzható marker** | Egy már letett csúcspont utólagos pontosítása. |
| **Saját pozíció réteg** | A felhasználó GPS-pozíciója kék pontként a térképen. |
| **Kamera vezérlése** | A térkép programból egy adott területre állítható, pl. „mutasd az összes felvett objektumot”. |

A koordináták minden esetben WGS84 földrajzi koordináták (szélesség, hosszúság fokban, EPSG:4326). Ez egyezik a GPS által adott és a GeoJSON által elvárt rendszerrel, így nem kell vetületi átszámítás a gyűjtés és az export között.

### 2.3 Hozzáférés: API kulcs

Az SDK használatához Google Cloud projekt és **API kulcs** kell. A lépések:

1. Projekt létrehozása a Google Cloud Console-ban.
2. A **Maps SDK for Android** szolgáltatás engedélyezése.
3. API kulcs létrehozása, majd korlátozása Android-alkalmazásra: a kulcs csak a megadott csomagnévvel és aláíró tanúsítvánnyal (SHA-1 ujjlenyomattal) aláírt alkalmazásból működjön.

A korlátozás biztonsági okból fontos: a kulcs belekerül az alkalmazásba, tehát kinyerhető. Korlátozás nélkül bárki más alkalmazásában is használható lenne.

### 2.4 Költségek

A Google Maps Platform „pay as you go” elszámolású, a legtöbb szolgáltatás egy ingyenes keret felett fizetős. A Maps SDK for Android mobilos térképmegjelenítése azonban a Google jelenlegi dokumentációja szerint korlátlan, csak a Street View kéréseknek van fizetős keretük ([Maps SDK for Android Usage and Billing](https://developers.google.com/maps/documentation/android-sdk/usage-and-billing)). Egy terepi adatgyűjtő alkalmazás, amely csak térképet jelenít meg és arra rajzol, így gyakorlatilag ingyenes. Számlázási fiókot ettől függetlenül be kell állítani a projekthez.

Ha az alkalmazás később címkeresést vagy útvonaltervezést is használna, azok már külön, keretes szolgáltatások lennének.

### 2.5 Fejlesztési lehetőségek Androidon

Az SDK-t többféle technológiából lehet használni:

- **Natív Android (Kotlin vagy Java):** közvetlenül a Google könyvtárával. Ez adja a legtöbb lehetőséget, de csak Androidon fut.
- **Maps Compose:** a Google hivatalos, Jetpack Compose-hoz készült változata, modern natív felülethez.
- **Flutter** (`google_maps_flutter`) vagy **React Native** (`react-native-maps`): keresztplatformos keretrendszerek, amelyek a natív SDK-t csomagolják be.

A mintaalkalmazáshoz a React Native-ot és az Expo keretrendszert választottam a `react-native-maps` könyvtárral. Az indok gyakorlati: TypeScriptben gyorsabb volt fejleszteni, és az Expo kész modulokat ad a kamerához, a GPS-hez, a fájlrendszerhez és a helyi adatbázishoz. A térképet Androidon ilyenkor is a natív Google Maps SDK rajzolja, a `react-native-maps` csak egy vékony réteg fölötte. A térképi képességek tehát ugyanazok, mint natív fejlesztésnél.

---

## 3. Térinformatikai alapok a mobilos adatgyűjtésben

Egy terepi adatgyűjtő alkalmazás valójában egy kis, egyfelhasználós térinformatikai rendszer. Érdemes tisztázni, milyen térinformatikai fogalmakra épül.

**Vektoros adatmodell.** A terepen felvett objektumok vektoros adatok: egy-egy objektumot a geometriája (koordinátái) és a hozzá tartozó leíró adatok, az attribútumok határoznak meg. A három alapvető geometriatípus:

- **pont:** egyetlen koordinátapár (pl. mintavételi hely, forrás);
- **vonal:** koordináták rendezett sorozata (pl. vető nyomvonala, szelvény);
- **felület (poligon):** zárt koordinátasorozat (pl. feltárás, csuszamlás körvonala).

**Attribútumtábla.** A geometria önmagában csak azt mondja meg, *hol* van valami. Hogy *mi* az, azt az attribútumok írják le: név, kategória, időpont és a szakterület mérési adatai. Egy földtani pontnál ilyen lehet a kőzettípus, a rétegdőlés iránya és szöge vagy a minta azonosítója.

**Fénykép mint attribútum.** A terepi fotó dokumentációs érték: utólag is bizonyítja, mit látott a terepen dolgozó szakember. A térinformatikai rendszerekben a képet általában nem magába az adatbázisba tesszük, hanem külön fájlként tároljuk, és az objektum attribútumaként csak a fájl nevét vagy elérési útját rögzítjük. Pontosan ezt kéri a feladatkiírás is.

**Helymeghatározás és pontosság.** Az okostelefon beépített GNSS-vevője (GPS, Galileo, GLONASS, BeiDou) nyílt égbolt alatt jellemzően néhány méteres pontosságot ad, erdőben vagy szűk völgyben ennél rosszabbat. Ezért fontos, hogy a gyűjtött adat mellé a pontosságot is elmentsük, mert csak így ítélhető meg később az adat megbízhatósága.

---

## 4. Saját példa: a FieldMapper alkalmazás

### 4.1 A megoldandó probléma

Kiinduló helyzetként egy földtani terepbejárást vettem: egy felhagyott mészkőbánya felmérését. A terepen dolgozó geológus a következőket akarja rögzíteni:

- **pontként** a mintavételi helyeket és a rétegdőlés-mérési pontokat;
- **vonalként** a bányafalon látható vető nyomvonalát és a felvett szelvény vonalát;
- **felületként** a bánya és egy kisebb omlásos terület körvonalát;
- minden objektumhoz **fényképet** és **szakmai attribútumokat** (kőzettípus, dőlésirány, dőlésszög, minta azonosítója).

Az adatokat a terepbejárás után asztali térinformatikai szoftverbe (pl. QGIS) kell tudni átvinni további feldolgozásra.

A FieldMapper ezt a folyamatot fedi le. A következő alfejezetek azt mutatják be, hogyan használtam fel a Google Maps SDK-t a megoldásban.

> **[1. ábra helye]** A főképernyő: műholdas Google-térkép a felvett pontokkal, vonalakkal és felületekkel.

### 4.2 Az alkalmazás felépítése

Az alkalmazás rétegekre tagolódik. Mindegyik réteg csak az alatta lévőt használja:

| Réteg | Feladata | Példa fájlok |
|---|---|---|
| **Képernyők** | A felhasználói felület: térkép, lista, rajzolás, attribútumszerkesztő, részletek | `app/map.tsx`, `app/feature/draw.tsx`, `app/feature/attributes.tsx` |
| **Komponensek** | Újrahasznosítható elemek: rajzolófelület, attribútumszerkesztő, jelölők | `GeometryDrawer.tsx`, `AttributeEditor.tsx`, `FeatureMarker.tsx` |
| **Szolgáltatások** | Üzleti logika: mentés, validálás, geometriai számítások, export | `featureService.ts`, `geoService.ts`, `exportService.ts` |
| **Adatbázis** | SQLite-táblák kezelése | `featureRepository.ts`, `attributeRepository.ts` |

Az adatok a telefonon, helyi **SQLite** adatbázisban tárolódnak, a fényképek pedig az alkalmazás saját dokumentummappájában. Az alkalmazás tehát internet nélkül is menti az adatokat, csak a térképi háttér betöltéséhez kell hálózat (erről bővebben az értékelésben).

### 4.3 Az adatmodell

Az adatmodell középpontjában az **objektum** (feature) áll. A geometria, a fényképek és a kézi attribútumok mind hozzá kapcsolódnak, egy-a-többhöz kapcsolattal:

```sql
-- Egy berajzolt objektum: pont, vonal vagy felület
CREATE TABLE features (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  geometry_type TEXT NOT NULL CHECK (geometry_type IN ('point', 'line', 'polygon')),
  name          TEXT,
  description   TEXT,
  category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  recorded_at   TEXT,     -- a terepi megfigyelés időpontja
  accuracy_m    REAL,     -- a GPS-pontosság méterben
  created_at    TEXT NOT NULL,
  updated_at    TEXT
);

-- A geometria csúcspontjai rajzolási sorrendben
CREATE TABLE feature_vertices (
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  seq        INTEGER NOT NULL,
  latitude   REAL NOT NULL,
  longitude  REAL NOT NULL,
  altitude   REAL,
  PRIMARY KEY (feature_id, seq)
);

-- A fényképek: az attribútum a fájl neve
CREATE TABLE feature_photos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  file_name  TEXT NOT NULL,
  taken_at   TEXT, latitude REAL, longitude REAL, bearing REAL,
  width INTEGER, height INTEGER
);

-- Kézzel felvett attribútumok, kulcs–érték párokként
CREATE TABLE feature_attributes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  key        TEXT NOT NULL,
  value      TEXT,
  UNIQUE (feature_id, key)
);
```

Néhány tervezési döntés indoklása:

- **Egy táblában van mindhárom geometriatípus.** A típust a `geometry_type` oszlop jelzi, a csúcspontok külön táblában vannak. Egy pontnak egy, egy vonalnak legalább kettő, egy felületnek legalább három csúcspontja van. Így a lekérdezés, a szűrés és az export egységesen kezelheti az összes objektumot.
- **A kézi attribútumok kulcs–érték párok, nem rögzített oszlopok.** Egy vetőnél a dőlésszög és a dőlésirány érdekes, egy forrásnál a vízhozam és a vezetőképesség. Rögzített oszlopokkal minden új felméréstípushoz módosítani kellene az adatbázist. Kulcs–érték párokkal a szakember a terepen dönti el, mit rögzít.
- **A fényképnél csak a fájlnév tárolódik**, a teljes elérési út nem. Androidon az alkalmazás dokumentummappájának útvonala újratelepítéskor megváltozhat, a fájlnév viszont állandó. A teljes útvonalat az alkalmazás olvasáskor rakja össze.
- **Kaszkádolt törlés.** Ha a felhasználó töröl egy objektumot, a hozzá tartozó csúcspontok, fotók és attribútumok is törlődnek. A képfájlokat a program külön törli a mappából.

### 4.4 Geometria rajzolása a térképre

Ez a feladat központi része, és itt használom ki leginkább a Google Maps SDK-t. Az új objektum felvétele két lépésből áll: előbb a geometria, utána az attribútumok. A sorrend szándékos: a terepen a szakember az objektum mellett áll, ezért először azt kell rögzítenie, amihez a jelenléte kell, vagyis a helyet.

A rajzolófelület tetején egy kapcsolóval választható a **pont, vonal vagy felület** típus. Csúcspontot kétféleképpen lehet letenni:

1. **Koppintás a térképre.** A Google Maps SDK térképkattintás-eseménye megadja a koppintás földrajzi koordinátáját, és az alkalmazás ott csúcspontot helyez el. Ez akkor hasznos, ha az objektum látható, de nem érhető el, például egy bányafal a szakadék túloldalán.
2. **„GPS point” gomb.** Az alkalmazás lekéri a telefon aktuális helyzetét, és oda tesz csúcspontot. Közben a pontosságot (méterben) és a tengerszint feletti magasságot is elmenti. Ez akkor hasznos, ha a szakember az objektumon áll, például egy mintavételi helyen.

A letett csúcspontokat számozott jelölők (Marker) mutatják, és ujjal áthúzhatók, ha pontosítani kell őket. A program a rajzolás közben élőben kirajzolja az alakzatot: vonalnál Polyline, felületnél Polygon elemet használ. A felület két csúcspontnál még csak vonalként látszik, három csúcsponttól zárul sokszöggé. Egy „Undo” gomb az utolsó csúcspontot, a „Clear” az egészet törli.

Pontnál egy újabb koppintás nem ad hozzá második csúcspontot, hanem áthelyezi a meglévőt, mert egy pont csak egy koordinátából állhat. A „Continue” gomb csak akkor aktív, ha a geometria már elég csúcspontból áll: pontnál 1, vonalnál 2, felületnél 3.

> **[2. ábra helye]** A rajzolófelület felület típussal: számozott csúcspontok, kitöltött sokszög és az élő területkijelzés.

**Élő mérések.** A képernyő alján a program folyamatosan kijelzi a geometria méreteit: vonalnál a hosszt, felületnél a területet és a kerületet. Ez terepen ellenőrzésre szolgál: ha egy körülbelül 2 hektáros bányáról 20 hektárt mutat, a szakember azonnal látja, hogy egy csúcspont rossz helyre került.

A hosszt a **haversine-képlettel** számolom, amely két földrajzi koordináta közti gömbi távolságot adja meg:

$$d = 2R \cdot \arcsin\sqrt{\sin^2\frac{\Delta\varphi}{2} + \cos\varphi_1 \cos\varphi_2 \sin^2\frac{\Delta\lambda}{2}}$$

ahol $R = 6\,371\,000$ m a Föld közepes sugara, $\varphi$ a szélesség, $\lambda$ a hosszúság radiánban. A vonal hossza a szakaszok hosszának összege.

A felület területét a gömbi többletet közelítő képlettel számolom, amely közvetlenül földrajzi koordinátákból dolgozik, vetítés nélkül:

$$A = \left| \frac{R^2}{2} \sum_{i=1}^{n} (\lambda_{i+1} - \lambda_i)\,(2 + \sin\varphi_i + \sin\varphi_{i+1}) \right|$$

Az abszolút érték miatt nem számít, hogy a csúcspontokat az óramutató járásával egyező vagy ellentétes irányban rajzolta-e a felhasználó. A képlet helyességét automatikus tesztekkel ellenőriztem: egy egyenlítői, 0,01°-os négyzet területe 1%-on belül egyezik az elméleti értékkel.

### 4.5 A fénykép és a fájlnév mint attribútum

A rajzolás után az attribútumszerkesztő képernyő következik. A „+ Add photo” gombbal a szakember fényképet készíthet a kamerával, vagy kiválaszthat egy már meglévő képet a galériából. Egy objektumhoz több fotó is tartozhat.

A fájlnevet a program **már a fotó elkészítésekor** kiosztja, nem csak a mentéskor. Így a szakember még mentés előtt látja a képernyőn, pontosan milyen néven kerül a kép az objektum attribútumai közé. A név az időbélyegből és egy rövid véletlen részből áll, például `1733820411930-a3f9c1.jpg`. Ez egyedi, és időrendbe rendezhető.

Mentéskor a program bemásolja a képet az alkalmazás saját mappájába, és a fájlnevet az objektumhoz rendeli. Ha a mentés közben bármi hiba történik, a már bemásolt képeket is törli, így nem maradnak a mappában gazdátlan fájlok.

A fotó EXIF-metaadataiból a program kiolvassa a készítés idejét, a fényképező GPS-koordinátáját és az irányszöget is, és ezeket is elmenti. A fotó helye így független marad az objektum geometriájától. Ez akkor számít, amikor a szakember a bánya pereméről fotózza le a szemközti falat: a kép helye nem azonos a lefotózott objektum helyével.

> **[3. ábra helye]** Az attribútumszerkesztő: név, kategória, időpont, a fotó a fájlnevével és a kézi attribútumok.

### 4.6 Kézi attribútumok

Az attribútumszerkesztő rögzített mezői:

- **név** (pl. „3. kibúvás – homokkő”);
- **objektumosztály**, egy legördülő listából: kibúvás, vető/törés, rétegtani szelvény, fúrás, talajszelvény, mintavételi hely, forrás/vízpont, csuszamlás, bánya/kőfejtő, mérési pont, egyéb;
- **felvétel időpontja**, alapértelmezetten az aktuális idő;
- **terepi jegyzet**, szabad szöveg.

Ezek alatt következnek a **szabad kulcs–érték sorok**. A „+ Add attribute” gomb új sort ad hozzá, amelybe a szakember beírja a jellemző nevét és értékét. A gyakori földtani jellemzőkhöz egy koppintásos gyorsgomb is van: Lithology (kőzettípus), Strike (csapás), Dip (dőlésszög), Dip direction (dőlésirány), Formation (formáció), Age (kor), Thickness (vastagság), Grain size (szemcseméret), Weathering (mállottság), Sample ID (mintaazonosító), Observer (megfigyelő). A gyorsgomb csak beírja a kulcsot, az értéket a szakember adja meg. Egy már felvett kulcs gyorsgombja eltűnik a listából.

Mentéskor a program ellenőrzi az adatokat:

- az üresen hagyott sorokat elhagyja;
- ha egy sorban van érték, de nincs kulcs, hibaüzenetet ad, mert különben az adat elveszne;
- az ismétlődő kulcsot (kis- és nagybetűtől függetlenül) hibának jelzi.

Az adatbázisban a kulcs paraméterként kerül az SQL-utasításba. Mivel a kulcsot a felhasználó adja meg, ez véd az SQL-befecskendezés ellen.

### 4.7 Megjelenítés, keresés és szűrés

A főképernyőn a Google-térkép minden felvett objektumot megmutat. A színek a geometriatípust jelölik: piros a pont, kék a vonal, zöld a felület. A pontoknál, ha van fénykép, a jelölőben a kép bélyegképe látszik, mert egy lefotózott kibúvást könnyebb a képéről felismerni, mint egy feliratról. A térkép alapja egy gombbal váltható műholdas, normál és domborzati nézet között.

Ha sok pont van közel egymáshoz, a program kicsinyítéskor összevonja őket egy számmal jelölt csoportba (klaszterezés). A vonalakat és felületeket szándékosan nem vonja össze: egy kiterjedt objektumnak az alakja a lényeg, annak láthatónak kell maradnia. Egy csoportra koppintva a térkép ránagyít a csoportba tartozó pontokra.

A keresőmező szabadszavas keresést ad a nevekben, a jegyzetekben, az attribútumok kulcsaiban és értékeiben, sőt a fotók fájlneveiben is. Például a „vető 32” keresés megtalálja azt az objektumot, amelynek a neve „vető” és van egy 32-es értékű attribútuma.

A szűrőpanelen geometriatípusra, objektumosztályra, időtartományra, egy ponttól mért távolságra, illetve egy térképre rajzolt területre lehet szűrni. A térbeli szűrők akkor tekintenek egy vonalat vagy felületet találatnak, ha legalább egy csúcspontja a kijelölt területen belül van. Így egy szelvényvonal akkor is megjelenik, ha csak az egyik vége ér bele a vizsgált körbe.

> **[4. ábra helye]** Egy objektum részletes adatlapja: kis térkép a geometriával, mérések, attribútumtábla és fotók fájlnévvel.

### 4.8 Adatexport és továbbfeldolgozás QGIS-ben

A terepi adatgyűjtés csak az első lépés: az adatokat asztali térinformatikai szoftverben kell feldolgozni. A FieldMapper két formátumba exportál, és az Android megosztási menüjével küldi tovább az eredményt (e-mail, Google Drive stb.):

**GeoJSON.** Szabványos (RFC 7946) térinformatikai formátum, amelyet a QGIS, az ArcGIS és a legtöbb webes térképkönyvtár közvetlenül megnyit. Minden objektum egy GeoJSON Feature lesz Point, LineString vagy Polygon geometriával. Az attribútumok, köztük a fényképek fájlnevei, a `properties` mezőbe kerülnek. Egy exportált vető így néz ki:

```json
{
  "type": "Feature",
  "id": 7,
  "geometry": {
    "type": "LineString",
    "coordinates": [[18.95412, 47.51873], [18.95498, 47.51902], [18.95561, 47.51944]]
  },
  "properties": {
    "name": "Északi vető",
    "category": "Fault / fracture",
    "geometry_type": "line",
    "recorded_at": "2026-11-28T10:42:00",
    "accuracy_m": 4,
    "vertex_count": 3,
    "length_m": 138.6,
    "photos": "1733820411930-a3f9c1.jpg; 1733820455120-k8p2qd.jpg",
    "photo_count": 2,
    "Strike": "65",
    "Dip": "78",
    "Dip direction": "NW"
  }
}
```

A GeoJSON-ban a koordináták sorrendje **hosszúság, szélesség**, vagyis fordított ahhoz képest, ahogy a térképen és az adatbázisban tároljuk. Ez gyakori hibaforrás, ezért az export ezt kifejezetten kezeli. A felületek gyűrűjét a program lezárja (az utolsó pont megegyezik az elsővel), mert ezt a szabvány előírja.

**CSV.** Táblázatkezelőben (pl. Excel) olvasható formátum. Minden objektum egy sor, és minden kézi attribútumkulcs **külön oszlopot** kap, így a „Dip” értékek egy oszlopban sorba rendezhetők. A geometria egy `wkt` oszlopba kerül WKT (Well-Known Text) formátumban, például `POINT (18.95412 47.51873)`. A QGIS ebből a CSV-ből is vissza tudja építeni a geometriát.

Az export mindig azt tartalmazza, amit a lista éppen mutat, a szűrésekkel együtt. Így a szakember például csak egy nap vagy csak a mintavételi helyek adatait is továbbküldheti.

A QGIS-ben a GeoJSON-fájl egyszerűen ráhúzható a térképablakra, vagy a **Réteg → Réteg hozzáadása → Vektorréteg hozzáadása** menüvel nyitható meg. A pontok, vonalak és felületek ilyenkor rétegként jelennek meg, az attribútumtáblában pedig ott vannak a terepen felvett adatok és a fotók fájlnevei. A képek a fájlnév alapján kapcsolhatók össze az objektumokkal, ha a fotókat is átmásoljuk a gépre.

> **[5. ábra helye]** Az exportált GeoJSON megnyitva a QGIS-ben, az attribútumtáblával.

### 4.9 Engedélyek és konfiguráció

Egy Android-alkalmazás csak a felhasználó engedélyével fér hozzá a kamerához, a helyadatokhoz és a galériához. A FieldMapper három engedélyt kér, mindegyiket csak akkor, amikor először szükség van rá:

- **pontos helymeghatározás:** a GPS-csúcspontokhoz és a saját pozíció megjelenítéséhez;
- **kamera:** a fényképek készítéséhez;
- **fényképek elérése:** egy meglévő kép csatolásához.

Ha a felhasználó megtagadja az engedélyt, az alkalmazás tovább működik, csak az adott funkció nem érhető el. Ilyenkor üzenetben elmagyarázza, hol lehet utólag engedélyezni.

A Google Maps API kulcsot a program nem a forráskódban tárolja, hanem egy külön `.env` konfigurációs fájlban, amely nem kerül verziókövetésbe. A kulcs a fordításkor kerül be az Android-alkalmazás manifest fájljába.

---

## 5. Értékelés

### 5.1 Mennyire alkalmas a Google Maps SDK a feladatra?

A kiírás minden pontja megoldható vele, és a mintaalkalmazás ezt igazolja. Az erősségei a terepi adatgyűjtésben:

- **Kiváló háttértérkép.** A Google műholdképei Magyarországon jó felbontásúak és naprakészek, ami egy kibúvás vagy bányafal azonosításánál sokat számít.
- **Kész rajzolási építőelemek.** A pont, a vonal és a felület megjelenítése, a térképkattintás és a húzható jelölők mind beépített funkciók, a rajzolófelületet ezekből lehet összerakni.
- **Ismerős kezelés.** A felhasználó a Google Térképből már ismeri a gesztusokat, nem kell betanulnia.
- **Ingyenes mobilos használat.** A térképmegjelenítés mobilon korlátlan.

A korlátai viszont terepen komolyak:

- **Nincs valódi offline térkép.** Ez a legnagyobb hiányosság. Az SDK csak a már megjelenített csempéket tárolja ideiglenesen, előre letölteni egy területet nem lehet. A Google felhasználási feltételei kifejezetten tiltják a térképi tartalom saját célú tárolását, ha azt a szolgáltatás feltételei kifejezetten nem engedik ([Maps SDK for Android Policies](https://developers.google.com/maps/documentation/android-sdk/policies)). Egy térerő nélküli völgyben ezért a háttértérkép nem töltődik be. A FieldMapper az adatokat ilyenkor is menti, és a GPS is működik, de a szakember a térképen nem látja, hova rajzol.
- **Mérőeszköznek nem elég pontos.** A telefon GPS-e néhány méteres pontosságú. Egy felderítő terepbejáráshoz ez elég, de egy vető pontos bemérésére vagy kataszteri jellegű felmérésre nem.
- **Google-függőség.** Az SDK-hoz Google Play-szolgáltatások kellenek a telefonon, és a Google feltételei bármikor változhatnak.
- **Nincs beépített térinformatikai elemzés.** Az SDK megjelenít, de nem számol: a hosszt, a területet és a térbeli szűrést nekem kellett megírnom. Vetületi átszámítás (pl. EOV-ba) sincs benne.

Összességében a Google Maps SDK **jó választás** egy saját fejlesztésű, egyszerű terepi adatgyűjtőhöz, ahol van mobilnet, és néhány méteres pontosság elég. Hivatásszerű, hosszabb terepmunkára az offline térkép hiánya miatt önmagában nem elég.

### 5.2 Szükséges kiegészítő eszközök

- **Asztali térinformatikai szoftver** (pl. QGIS) a gyűjtött adatok feldolgozásához, elemzéséhez és térképpé szerkesztéséhez. A mobilalkalmazás csak adatot gyűjt.
- **Külső GNSS-vevő** a nagyobb pontossághoz. Egy Bluetooth-on csatlakozó, RTK-korrekciót fogadó vevő centiméteres pontosságot ad. Ennek az alkalmazásba kötése további fejlesztést igényel.
- **Adatszinkronizálás.** Több terepi munkatárs esetén kellene egy szerveroldali adatbázis (pl. PostGIS), ahová a telefonok feltöltik az adatokat. A FieldMapper jelenleg csak exportfájlt ad.
- **Geológiai iránytű** a csapás és a dőlés méréséhez. Ezeket az értékeket a szakember kézzel viszi be az attribútumok közé. Egyes telefonos alkalmazások a telefon szenzoraival is mérnek dőlést, de ennek pontossága vitatott.

### 5.3 Mivel váltható ki, helyettesíthető?

**Más térképkönyvtárral saját fejlesztésben:**

- **MapLibre Native** vagy **Mapbox:** vektoros térképek, és ami terepen döntő, **valódi offline támogatás**: egy terület előre letölthető. Saját háttértérkép is használható, például OpenStreetMap vagy egy földtani térkép.
- **osmdroid:** nyílt forrású Android-könyvtár OpenStreetMap-csempékkel, offline tárolással.
- **expo-maps:** az Expo saját térképmodulja, amely Androidon szintén Google Mapset használ, így ugyanazokkal a korlátokkal jár.

**Kész terepi adatgyűjtő alkalmazással, saját fejlesztés nélkül:**

- **QField:** ingyenes, nyílt forrású Android-alkalmazás, amely QGIS-projekteket visz ki a terepre, offline módon. Egy QGIS-t használó egyetemi vagy kutatói környezetben ez a legkézenfekvőbb választás.
- **Mergin Maps:** szintén QGIS-alapú, felhős szinkronizálással több felhasználónak.
- **ArcGIS Field Maps** és **Survey123:** az Esri fizetős megoldásai, offline gyűjtéssel és űrlapokkal, ArcGIS-környezetbe integrálva.
- **KoBoToolbox:** ingyenes, űrlapközpontú adatgyűjtő, egyszerűbb térképi igényekhez.

A kész alkalmazások offline képességben, szinkronizálásban és a külső GNSS-vevők támogatásában ma többet tudnak, mint egy saját fejlesztés. A saját fejlesztés akkor éri meg, ha az adatgyűjtés menete egyedi, vagy ha egy meglévő rendszerbe kell illeszteni. A FieldMapper ennek a feladatnak a megvalósíthatóságát és felépítését mutatja be.

### 5.4 Továbbfejlesztési lehetőségek

A mintaalkalmazás első verziójához képest a legfontosabb továbbfejlesztések:

1. offline háttértérkép bevezetése MapLibre-re váltással, vagy egy offline csempeforrás ráhelyezésével;
2. külső, Bluetooth-os GNSS-vevő támogatása;
3. szerveroldali szinkronizálás több felhasználóhoz;
4. EOV-vetületű export a magyarországi szakmai gyakorlathoz.

---

## 6. Összefoglalás

A Google Maps SDK for Android segítségével elkészítettem egy terepi geoadatgyűjtő alkalmazást, amely teljesíti a feladatkiírás minden pontját:

- **térkép:** műholdas, normál és domborzati Google-térkép;
- **pontok, vonalak és felületek rajzolása:** koppintással vagy a telefon GPS-pozíciójával, utólag húzással pontosítható csúcspontokkal és élő hossz- és területméréssel;
- **fénykép az objektumhoz:** kamerával vagy galériából, a **fájlnév attribútumként** mentődik, az EXIF-adatokkal együtt;
- **kézi attribútumok:** rögzített mezők mellett szabad kulcs–érték párok, földtani gyorsgombokkal;
- **továbbfeldolgozás:** GeoJSON- és CSV-export, amely QGIS-ben közvetlenül megnyitható.

Az eszköz nagy előnye a jó minőségű háttértérkép és a kész rajzolási építőelemek, a legnagyobb hiányossága az offline térkép hiánya. Egyszerű, mobilnettel lefedett terepmunkára alkalmas, hivatásszerű használatra QField vagy egy offline képes térképkönyvtár (MapLibre) jobb választás lehet.

---

## Források

- Google: Maps SDK for Android – áttekintés. <https://developers.google.com/maps/documentation/android-sdk/overview>
- Google: Maps SDK for Android Usage and Billing. <https://developers.google.com/maps/documentation/android-sdk/usage-and-billing>
- Google: Maps SDK for Android Policies. <https://developers.google.com/maps/documentation/android-sdk/policies>
- Google: Pricing and Billing – Google Maps Platform. <https://developers.google.com/maps/billing-and-pricing/pricing-categories>
- react-native-maps. <https://github.com/react-native-maps/react-native-maps>
- Expo dokumentáció (SDK 57). <https://docs.expo.dev/versions/v57.0.0/>
- IETF RFC 7946: The GeoJSON Format. <https://datatracker.ietf.org/doc/html/rfc7946>
- QField. <https://qfield.org>
- Chamberlain, R. G., Duquette, W. H. (2007): Some Algorithms for Polygons on a Sphere. JPL Publication 07-03, NASA Jet Propulsion Laboratory.
