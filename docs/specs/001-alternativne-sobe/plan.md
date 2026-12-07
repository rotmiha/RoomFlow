# Tehnični načrt — US-12

Status: uporabnik je 7. 12. 2026 pregledal in potrdil načrt z odgovorom
»Potrjujem načrt, nadaljuj z implementacijo.«

## Izhodišče

`backend/src/app.ts` že preverja zasedenost s `CONFIRMED` rezervacijami in
`blockedSlot`. Prisma `Room` že ima relaciji `reservations` in `blockedSlots`.
`frontend/src/App.tsx` izvaja preverjanje pred POST in prikaže napako, nima pa
predlogov. Obstoječi testi uporabljajo nadomestek Prisme oziroma `fetchMock`.
Sprememba ne potrebuje nove odvisnosti, podatkovnega modela ali migracije.

## Backend

1. Po postopku `.agents/skills/roomflow-api/SKILL.md` dodamo
   `GET /rooms/:id/alternatives` v `createApp(prisma)`.
2. Validiramo tipe query parametrov, interval z izrecnim časovnim pasom in pozitivno
   celo kapaciteto. Pred neveljavnim zahtevkom ne izvajamo poizvedb.
3. Pridobimo aktivno izvorno sobo. Manjkajoče kriterije dopolnimo iz njenih podatkov.
4. Z eno poizvedbo pridobimo druge aktivne sobe z relacijskima pogojema `none`:
   - potrjena rezervacija: `startTime < end && endTime > start`;
   - blokada: isti intervalni pogoj.
   Meja, kjer se termin ene rezervacije konča in drugi začne, ni konflikt.
5. Čisto funkcijo za normalizacijo opreme in razvrščanje umestimo v
   `backend/src/roomAlternatives.ts`. Primerja vse tri kriterije, vrne ujemanja
   in točke ter deterministično razvrsti rezultate. Tako se izognemo N+1 poizvedbam.
6. Vrnjena polja eksplicitno omejimo na javne podatke sobe, točke in ujemanja.
   Predlogi ne spreminjajo baze; obstoječi POST ostane končna kontrola zasedenosti.

## Frontend

1. Dodamo tip odgovora in komponento `RoomAlternatives.tsx` s pripadajočim CSS
   za gumb, nalaganje, napako, prazen rezultat in urejene kartice predlogov.
2. V `App.tsx` uvedemo stanje ugotovljenega konflikta, ločeno od besedila sporočila.
   Sprožita ga `available: false` in HTTP 409 iz POST; druge napake ne ponujajo
   alternativ. Uspešna rezervacija konflikt ponastavi.
3. Ključ komponente je sestavljen iz sobe, začetka, konca in vseh treh filtrov.
   Ob spremembi vhoda se stanje ponastavi. Zahtevek uporablja `AbortController`
   in zaščito pri čiščenju učinka, da zakasneli odgovor ne obnovi starih rezultatov.
4. Gumb je `type="button"`, rezultat ima jasne podatke o sobi in ujemanjih,
   sporočila o nalaganju/napaki so dostopna tudi bralniku zaslona.
5. Izbira alternative nastavi `roomId`, ohrani termin in namen ter počisti predloge
   in konflikt. Uporabnik nato uporabi obstoječi gumb »Rezerviraj sobo«.
6. Kriteriji so trenutni filtri; neizpolnjene vrednosti dopolni backend iz prvotne
   sobe. Vmesnik jasno pove, da so prikazane tudi delno ustrezne možnosti.

## Preverjanje

- Čisti testi razvrščanja: 3/2/1/0 točk, izenačenja, kapaciteta na meji, presledki,
  različno velike črke, več kosov opreme in `null` oprema.
- API testi: uspeh, privzeti/izrecni kriteriji, validacija datumov/kapacitete/tipov,
  izvorna soba 404, prazen rezultat, napaka baze; preverimo tudi pogoje Prisma za
  aktivnost, izločitev sobe, status in stroge meje intervala.
- UI testi po `.agents/skills/roomflow-ui-tests/SKILL.md`: konflikt pred POST in ob
  POST, klik za predloge, vrstni red, prazni rezultati, napake, izbira predloga,
  ohranitev termina/namena ter sprememba vhodov med čakajočim zahtevkom.
- Lint, testi s pokritostjo in oba builda z ukazi v `AGENTS.md`.
- MCP Playwright: pregled lokalnega toka od zasedene sobe do izbire alternative;
  zabeležimo dejanske klice in rezultat. Nadomestek podatkov jasno označimo, če ga
  uporabimo; tak preizkus ni dokaz delovanja z resnično bazo.
- Po PR preverimo vse obstoječe CI faze. Uporabnik sam pregleda diff in PR.

## Oddaja in sledljivost

V `tasks.md` sproti označujemo dejansko opravljeno delo. V opisu PR navedemo
orodje, dejanski model, uporabo obeh skillov, rezultate preverjanj ter število
uporabnikovih popravkov in ročnih posegov. Že podan popravek izbire zgodbe
zabeležimo; dodatna poseganja potrdi uporabnik. Njegovega pregleda ne označimo sami.

Obstoječe neoddane spremembe `.github/workflows/ci-cd.yml` ohranimo in jih ne
vključimo v naš commit brez izrecnega naročila.
