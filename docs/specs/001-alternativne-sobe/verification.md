# Preverjanje priprave agenta in US-12

Datum: 7. 12. 2026. Veja: `feat/agent-ready`.

## Okolje in pregled načrta

- Orodje: Codex v VS Code; preverjena lokalna CLI različica `0.174.0-alpha.17`.
- Natančno oznako modela za zapis v PR potrdi uporabnik; v trenutnem orodnem
  kontekstu ni zanesljivo izpostavljena.
- Uporabnik je načrt izrecno potrdil pred implementacijo; odziv je v `plan.md`.
- V pogovoru je bil en vsebinski popravek izbire zgodbe: uporabnik je zahteval
  obstoječo zgodbo, zato je bila izbrana US-12. Popravek je vključen v `AGENTS.md`:
  najprej preberi uporabniške zgodbe in pregled, nove zgodbe ne izmišljaj samovoljno.
- Ročnih sprememb agentove kode uporabnik v pogovoru ni navedel. Njegova predhodna
  sprememba `.github/workflows/ci-cd.yml` ni del implementacije US-12 ali commita.
- Lokalni Node 20 ni ustrezal `engines`; preverjanja so bila izvedena z Node
  `22.16.0`, nameščenim v prezrti `.tools/runtime/`, brez spremembe sistemskega Node.

## Uporabljena skilla

- `roomflow-api`: pred implementacijo prebrana pogodba in shema; dodana pot v
  `createApp(prisma)`, validacija pred poizvedbami, relacijska filtra `none`, javni
  podatki sobe in testi Supertest z obstoječim nadomestkom Prisme.
- `roomflow-ui-tests`: uporabniški tok testiran prek dostopnih oznak kontrol,
  nadomeščeni zahtevki ločeni po poteh, preverjene napake, izbira in zakasneli odgovori.

## Lokalni rezultati

| Preverjanje iz AGENTS.md | Rezultat |
|---|---|
| `npm run lint --prefix frontend` | Uspešno, brez opozoril. |
| `npm run lint --prefix backend` | Uspešno, brez opozoril. |
| `npm run test:coverage --prefix frontend` | 30 uspešnih testov; pokritost vrstic 72,25 %. |
| `npm run test:coverage --prefix backend` | 64 uspešnih testov; pokritost vrstic 89,18 %. |
| `npm run build --prefix frontend` | Uspešno. |
| `npm run build --prefix backend` | Uspešno, vključno s Prisma generate in TypeScript. |
| `node --test scripts/agent/safety.test.mjs` | 3 uspešni testi skupin nevarnih/dovoljenih ukazov. |
| `node scripts/agent/lint-changed.mjs` | ESLint uspešno preveril spremenjene izvorne datoteke. |

Izvedena sta bila tudi hooka iz dejanske `.codex/hooks.json`: varnostni hook iz
korena in podmape je zavrnil predloženi niz nevarnega ukaza brez njegove izvedbe.
Lint hook je v podmapi zaznal namensko dodano izvorno datoteko z neuporabljeno
spremenljivko in vrnil kodo 2. Po odstranitvi testne datoteke je preverjanje uspelo.
Preverjena sta bila obvezni frontmatter obeh skillov in omejitev dolžine `AGENTS.md`.

Ob ponovitvi linta po testih je obstoječa frontend konfiguracija zajela tudi
generirani `coverage/` in odpovedala zaradi opozoril v poročilu. Mapa je zdaj
izključena, kot že velja za backend; pravila za izvorno kodo ostajajo enaka.

Testi API uporabljajo nadomestek Prisme, zato lokalni uspeh ni dokaz izvajanja
relacijskih filtrov v dejanskem PostgreSQL. Build preveri skladnost tipov s shemo.
Obstoječi CI preverja tudi zapakirano aplikacijo s PostgreSQL.

## MCP — dejanska povezava in uporaba

Konfiguracija: `.codex/config.toml`, `@playwright/mcp@0.0.86`, Chrome, `--headless`,
`--isolated`, dovoljeni lokalni izvori. Brez žetonov ali prijavnih sej.
Različica strežnika v odgovoru `initialize`: `Playwright 1.66.0-alpha-2026-11-18`.

Izvedeno z `scripts/agent/check-mcp.mjs` prek dejanskega MCP stdio protokola:

1. `initialize` in `notifications/initialized`: uspešna vzpostavitev povezave.
2. `tools/list`: strežnik je vrnil 25 orodij.
3. `browser_run_code_unsafe`: z vnaprej pregledano testno kodo je strežnik odprl
   lokalni RoomFlow, nadomestil API z demonstracijskimi podatki, preveril zasedenost,
   poiskal alternativo in jo izbral. Termin in namen sta se ohranila. Pred ponovno
   oddajo ni bilo nobenega POST, po oddaji pa natanko eden in potrditev uspeha.
4. `browser_snapshot`: preverjena vidna potrditev »Rezervacija uspešna«.
5. `browser_close`: brskalnik zaprt.

Rezultat: `US-12 browser flow: PASS (mocked API, real React app and browser)`.
Brskalnik je potreboval dovoljenje za delovanje izven omejenega lupinskega okolja.
To je preizkus pravega React vmesnika prek MCP z nadomeščenim API, ne integracijski
preizkus z dejansko bazo. Ponovitev je opisana v README.

Naknadno preverjanje na Windows: uporabnik je pri običajnem zagonu brez
`PLAYWRIGHT_MCP_CLI` prijavil `EINVALIDTAGNAME` za `"--yes"`. Prvotni preizkus z
lokalno potjo do MCP ni zajel lupinskega zagona `npx`. Popravek uporablja npm-ov
`npx-cli.js` neposredno prek Node.js, zato argumenti ne prehajajo skozi `cmd.exe`.
Regresijski test `node --test scripts/agent/mcp-process.test.mjs` izvede pravi
`npx --version` brez lokalnega obvoda. Po popravku je bil tudi celotni ukaz
`node scripts/agent/check-mcp.mjs` na Windows uspešen brez `PLAYWRIGHT_MCP_CLI`.
Ponovljeni lint, oba builda, vseh 94 aplikacijskih testov ter štirje testi
varovala in zagona so uspešni.

CLI je uspešno razčlenil isto konfiguracijo in prikazal omogočen strežnik
`playwright` z `codex mcp get playwright --json` v ločenem začasnem `CODEX_HOME`.
Začasni imenik ne spreminja uporabnikovih globalnih nastavitev. V običajni seji je
treba zaupati projektu in pregledati hooke prek `/hooks`; te potrditve agent ne
zapisuje v uporabnikovo konfiguracijo.

## PR in uporabnikov pregled

[PR #6](https://github.com/rotmiha/RoomFlow/pull/6) je odprt v `main`.
[CI za implementacijski commit 9e83f17](https://github.com/rotmiha/RoomFlow/actions/runs/47883076803)
je uspešen: lint, test in build, vključno s preverjanjem Docker slike s PostgreSQL.
Deploy je ob PR pričakovano preskočen; sproži se ob potisku v `main`.
Trenutno stanje najnovejšega commita je vidno v PR.

Datoteka `oddaja-agentno-programiranje.txt` je lokalno pripravljena za Moodle
z dejanskima povezavama do repozitorija in PR; zaradi obstoječega pravila za `.txt`
ni vključena v Git. Uporabnik mora PR sam ročno pregledati pred združitvijo v
`main`. Pregled in združitev se ne označita kot opravljena, dokler se dejansko ne zgodita.
