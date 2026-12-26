# Mit nézzünk?

Magyar nyelvű véletlen filmajánló. A látogató beállítja, milyen filmhez van kedve (évtized vagy évszámok, műfaj, IMDb-értékelések száma, pontszám, hossz, ország), és az oldal sorsol egyet több mint 780 000 film közül, leírással, plakáttal és a legfontosabb adatokkal.

## Technológia

- TanStack Start (React 19, Vite), Tailwind CSS 4, Netlify
- Filmkatalógus: tömörített, csak olvasható pillanatkép a `data/` mappában
- Leírások: Wikipédia, magyar összefoglaló a Netlify AI Gateway-en keresztül (Claude Haiku), Netlify Blobs gyorsítótárral
- A saját listák és a szűrők a böngészőben (localStorage) maradnak meg

## Futtatás

```bash
pnpm install
netlify dev
```

A `netlify dev` adja a Blobs- és AI-hozzáférést. Nélküle a sorsolás működik, a leírás helyett pedig a szócikk eredeti bevezetője jelenik meg.

## A filmadatok frissítése

```bash
pnpm catalog
```

Letölti az IMDb napi adatfájljait (kb. 2 GB) és a Wikidata adatait, majd újraírja a `data/` két fájlját. A letöltések a rendszer ideiglenes mappájába kerülnek (`CATALOG_CACHE` írja felül), és újra felhasználja őket: friss adathoz előbb töröld azt a mappát. Kell hozzá `curl`, `zcat`, `awk` és kb. 8 GB memória.

## Adatforrások és feltételek

- Az IMDb adatfájljai csak személyes, nem kereskedelmi célra használhatók, és a láblécben lévő forrásmegjelölés kötelező.
- A Wikipédia szövegei CC BY-SA licencűek; a leírás alatti hivatkozás ezért nem hagyható el.
- A plakátok a Wikipédiáról töltődnek be, jogaik a tulajdonosaiké.
