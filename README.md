# Sistem za rezervacijo sob (RoomFlow)

[![CI/CD](https://github.com/rotmiha/RoomFlow/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/rotmiha/RoomFlow/actions/workflows/ci-cd.yml)

**Nameščena aplikacija:** [RoomFlow na Renderju](https://roomflow-j5bf.onrender.com)

## CI/CD cevovod

Workflow [CI/CD](.github/workflows/ci-cd.yml) se sproži ob zahtevku za združitev (pull request) v vejo `main` in ob potisku sprememb (push) v to vejo. Faze `lint`, `build` in `test` se izvajajo vzporedno:

- **Lint:** preveri kakovost kode frontenda in backenda.
- **Build:** prevede oba dela aplikacije, shrani gradbene artefakte ter pripravi Docker sliko. S PostgreSQL preveri delovanje zapakirane aplikacije (API, uporabniški vmesnik in testni podatki) in shrani preverjeno sliko.
- **Test:** izvede teste frontenda in backenda ter shrani poročila o pokritosti kode.
- **Deploy:** po uspešnih predhodnih fazah in samo ob potisku v `main` objavi preverjeno Docker sliko v GitHub Container Registry (GHCR), jo namesti na Render ter preveri delovanje javne aplikacije.

## Opis projekta

Projekt predstavlja spletno aplikacijo za pregledovanje razpoložljivosti sob in upravljanje njihovih rezervacij. Namen sistema je poenostaviti postopek rezervacije ter omogočiti pregled nad uporabo prostorov.

## Glavne funkcionalnosti

Trenutno implementirane funkcionalnosti:
- Pregled aktivnih konferenčnih sob.
- Filtriranje sob po stavbi, kapaciteti in opremi.
- Preverjanje razpoložljivosti sob.
- Ustvarjanje rezervacij.
- Pregled lastnih rezervacij.
- Spreminjanje in preklic rezervacij.

Načrtovane funkcionalnosti vključujejo avtentikacijo uporabnikov, odobravanje posebnih rezervacij, koledarski prikaz rezervacij ter statistiko uporabe sob.

## Tehnološki sklad

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express, TypeScript
- **Podatkovna baza:** PostgreSQL
- **ORM:** Prisma
- **Kontejnerizacija:** Docker

Podrobnejši opis je v dokumentu [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md).

## Dokumentacija

- [Zasnova rešitve](docs/01-zasnova-resitve.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [Wireframes](docs/06-wireframes.md)
- [CI/CD in namestitev na Render](docs/08-ci-cd.md)
- [Arhitekturne odločitve](docs/adr/)

## Struktura projekta

- `frontend/` – uporabniški vmesnik v Reactu.
- `backend/` – strežniški del aplikacije in Prisma.
- `docs/` – projektna dokumentacija, wireframe-i in arhitekturne odločitve.
- `docker-compose.yml` – konfiguracija PostgreSQL podatkovne baze.

## Lokalni zagon projekta

### 1. Predpogoji

Za lokalni zagon morajo biti nameščeni:

- Node.js in npm
- Docker Desktop
- Git (za kloniranje repozitorija)

### 2. Prenos projekta

Projekt prenesemo z GitHuba:

```bash
git clone https://github.com/tsara890/RoomFlow.git
cd RoomFlow
```

Projekt lahko prenesemo tudi kot ZIP arhiv in ga razširimo v poljubno mapo. V nadaljevanju ukaze izvajamo v glavnem direktoriju `RoomFlow`, razen kjer je navedeno drugače.

### 3. Zagon PostgreSQL

Zaženemo Docker Desktop in v glavnem direktoriju projekta izvedemo:

```bash
docker compose up -d
```

Preverimo delovanje:

```bash
docker compose ps
```

Podatkovna baza PostgreSQL se izvaja na vratih `5432`.

### 4. Namestitev backend odvisnosti

Premaknemo se v mapo `backend`:

```bash
cd backend
npm install
```

V mapi `backend` ustvarimo datoteko `.env` z naslednjo vsebino:

```env
DATABASE_URL="postgresql://roomflow:roomflow@localhost:5432/roomflow?schema=public"
```

Podatki ustrezajo lokalni razvojni podatkovni bazi iz `docker-compose.yml`.

### 5. Inicializacija podatkovne baze

V mapi `backend` izvedemo:

```bash
npx prisma migrate deploy
npx prisma generate
```

Prvi ukaz ustvari potrebne tabele z uporabo obstoječih migracij, drugi pa generira Prisma Client.

### 6. Priprava testnih podatkov

Nova podatkovna baza je sprva prazna. Za preizkus aplikacije potrebujemo vsaj enega uporabnika in konferenčne sobe.

V glavnem direktoriju projekta zaženemo:

```bash
docker exec -it roomflow-db psql -U roomflow -d roomflow
```

Ustvarimo testnega uporabnika:

```sql
INSERT INTO "User" ("id", "name", "email", "role")
VALUES (
  gen_random_uuid()::text,
  'Testni uporabnik',
  'test@roomflow.local',
  'USER'
)
ON CONFLICT ("email") DO NOTHING;
```

Dodamo tri testne konferenčne sobe:

```sql
INSERT INTO "Room"
  ("id", "name", "building", "floor", "capacity", "equipment", "isActive")
VALUES
  (gen_random_uuid()::text, 'Soba A', 'Stavba A', 1, 6, 'Projektor, TV', true),
  (gen_random_uuid()::text, 'Soba B', 'Stavba A', 2, 12, 'TV', true),
  (gen_random_uuid()::text, 'Soba C', 'Stavba B', 1, 20, 'Projektor, Tabla', false);
```

*Opomba: Vnos sob izvedemo samo enkrat, saj ponovna izvedba ustvari dodatne zapise.*

ID testnega uporabnika pridobimo z:

```sql
SELECT id, email FROM "User";
```

ID si shranimo za naslednji korak in zapustimo PostgreSQL z ukazom `\q`.

### 7. Namestitev frontend odvisnosti

V glavnem direktoriju projekta izvedemo:

```bash
cd frontend
npm install
```

V mapi `frontend` ustvarimo datoteko `.env.local`:

```env
VITE_TEST_USER_ID=UUID_TESTNEGA_UPORABNIKA
```

Vrednost `UUID_TESTNEGA_UPORABNIKA` zamenjamo z ID-jem, pridobljenim v prejšnjem koraku.

### 8. Zagon aplikacije

Za delovanje aplikacije morajo biti zagnani PostgreSQL, backend in frontend.

**Terminal 1 – PostgreSQL:**

V glavnem direktoriju:

```bash
docker compose up -d
```

**Terminal 2 – Backend:**

```bash
cd backend
npm run dev
```

Backend je dostopen na:

`http://localhost:3000`

Preverjanje povezave s podatkovno bazo:

`http://localhost:3000/health`

**Terminal 3 – Frontend:**

```bash
cd frontend
npm run dev
```

Aplikacija je običajno dostopna na:

`http://localhost:5173`

Če Vite izpiše drugačen naslov, uporabimo naslov iz terminala.

### 9. Ustavitev aplikacije

Backend in frontend ustavimo s `Ctrl + C` v pripadajočih terminalih.

PostgreSQL ustavimo z ukazom v glavnem direktoriju:

```bash
docker compose down
```

## Status projekta

Projekt je v fazi implementacije MVP. Osnovne funkcionalnosti pregleda sob, rezervacij in njihovega upravljanja so implementirane. Razvojne naloge in napredek se spremljajo z GitHub Issues, Pull Requesti in GitHub Projects.

## Agentno programiranje

Projekt je pripravljen za **Codex CLI** in razširitev **Codex za VS Code**.
Za delo uporabimo Node.js 22 (>=22.12, <23). Po namestitvi Codexa in prijavi
zaženemo iz korena projekta:

V CLI odpremo `/hooks`, pregledamo oba hooka in ju omogočimo; spremenjeni hooki
potrebujejo ponoven pregled. Z `/mcp` preverimo povezavo s Playwrightom.
V VS Code odpremo koren projekta in ploščo Codex; veljavna sistemska ali
organizacijska politika ima prednost pred projektnimi nastavitvami.

| Datoteka ali mapa | Namen |
|---|---|
| [AGENTS.md](AGENTS.md) | Kontekst, ukazi, konvencije in zaščiteni deli projekta; manj kot 150 vrstic. |
| [.agents/skills/roomflow-api/](.agents/skills/roomflow-api/SKILL.md) | Postopek za API, validacijo, poizvedbe in teste Supertest. |
| [.agents/skills/roomflow-ui-tests/](.agents/skills/roomflow-ui-tests/SKILL.md) | Vedenjski testi React toka, napake in zastareli odgovori. |
| [.codex/config.toml](.codex/config.toml) | Dovoljenja, prepoved branja skrivnosti in MCP Playwright brez žetonov. |
| [.codex/hooks.json](.codex/hooks.json) | Varnostni hook pred ukazom in ESLint po urejanju izvorne kode. |
| [scripts/agent/](scripts/agent/) | Izvedba hookov, testi varovala in ponovljiv MCP preizkus. |
| [docs/specs/001-alternativne-sobe/](docs/specs/001-alternativne-sobe/) | US-12: specifikacija, pregledani načrt, naloge in dokazi preverjanj. |
Skilla lahko izrecno uporabimo z `$roomflow-api` in `$roomflow-ui-tests`.
Pri US-12 sta bila uporabljena za razvoj API-ja in preverjanje uporabniškega toka.
Pred implementacijo agent pripravi specifikacijo in načrt, uporabnik načrt
pregleda, nato agent izvede naloge in vsa preverjanja iz `AGENTS.md`.

**MCP Playwright:** konfiguracija pripne `@playwright/mcp@0.0.86` in uporablja
nameščeni Google Chrome v ločenem začasnem profilu. Prvi zagon `npx` potrebuje
prenos paketa; omrežni dostop odobrimo le za namestitev orodja. Dovoljeni izvorni
naslovi so lokalna vrata 5173 in 3000. MCP in brskalnik imata ločeno izvajalno
okolje; omejitev omrežja lupine zanju ni varnostna meja.

 (PowerShell):

```powershell
$env:VITE_TEST_USER_ID = 'mcp-demo-user'
$env:VITE_API_URL = 'http://localhost:3000'
npm run dev --prefix frontend -- --host 127.0.0.1 --port 5173 --strictPort
```

V terminalu 2 iz korena projekta:

```sh
node scripts/agent/check-mcp.mjs
```

Za preverjanje z dejansko bazo uporabimo običajni lokalni zagon iz zgornjih navodil
in orodja Playwright v seji Codex. Podrobni rezultati in omejitve preizkusa so v
[poročilu preverjanj](docs/specs/001-alternativne-sobe/verification.md).

Uradna navodila: [konfiguracija Codex](https://learn.chatgpt.com/docs/config-file/config-reference),
[hooki in zaupanje](https://learn.chatgpt.com/docs/hooks),
[dovoljenja](https://learn.chatgpt.com/docs/permissions),
[Playwright MCP](https://github.com/microsoft/playwright-mcp).

## Lastni MCP strežnik RoomFlow

Paket [`mcp-server/`](mcp-server/README.md) omogoča agentu uporabo dejanske aplikacije
prek HTTP API: pregled sob, preverjanje razpoložljivosti, ustvarjanje, pregled in
preklic lastnih rezervacij. Vključuje pet orodij z validacijo in vir
`roomflow://model`. Uporablja uradni TypeScript SDK v2 in lokalni stdio transport.

Backendov `/api/agent` zahteva API ključ iz okolja in operacije omeji na ločen
agentov račun. Konfiguracija v `.codex/config.toml` vsebuje samo imena potrebnih
spremenljivk. [Navodila za zagon, pripravo računa in uporabo](mcp-server/README.md)
vključujejo demonstracijo z dejanskim zapisom ter preklicem testne rezervacije.
To je ločen preizkus od starejšega Playwright skripta, ki nadomesti API odgovore.

Implementirana je tudi **US-09: Oddaja posebne rezervacije**: termini zunaj
pon–pet 08:00–17:00 v časovnem pasu Europe/Ljubljana dobijo `isSpecial: true`
in status `PENDING`. Obvestilo uporabniku pove, da rezervacija čaka na odobritev.
Postopek odobritve (US-10) ostaja ločena funkcionalnost.

Specifikacija, načrt, naloge in dokaz uporabe so v
[`docs/specs/002-posebne-rezervacije/`](docs/specs/002-posebne-rezervacije/).
