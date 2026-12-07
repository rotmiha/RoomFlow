---
name: roomflow-api
description: Dodaj ali spremeni REST končno točko v backendu RoomFlow. Uporabi za pogodbo zahtevka, implementacijo Express/Prisma in teste Supertest; tudi pri odpravljanju napake obstoječega endpointa.
---

# Dodajanje končne točke API

Rezultat postopka je endpoint v `backend/src/app.ts`, njegovi testi v
`backend/src/app.test.ts` in usklajena pogodba v specifikaciji funkcionalnosti.
Pri popravku obstoječe poti dodaj regresijski test za prijavljeno napako.

## 1. Določi pogodbo

Iz uporabnikove zahteve in ustrezne zgodbe določi metodo, pot, vhod in odgovor.
Zapiši konkreten primer zahtevka in odgovora v pripadajoči `spec.md`, če obstaja.
Pri obstoječi poti preveri klice v `frontend/src/`, preden spremeniš obliko JSON.
Ne dodajaj nove zgodbe ali dodatnih endpointov samo zaradi uporabe tega skilla.

Za vsak vhod določi, ali je obvezen, dovoljene vrednosti in obnašanje pri prazni
vrednosti. Loči neveljaven vhod (400), manjkajoč vir (404), poslovni konflikt
(409, kadar je relevanten) in nepričakovano napako (500).

## 2. Implementiraj po obstoječem vzorcu

- Odpri najbližjo sorodno pot v `backend/src/app.ts` in dejanske modele v
  `backend/prisma/schema.prisma`. Pot dodaj znotraj `createApp(prisma)`;
  povezavo z bazo že zagotovi `server.ts`.
- Preveri `req.params`, `req.query` in `req.body` pred poizvedovanjem.
  `String(value)` ni validacija: ponovljeni query parametri so lahko tabela.
  Števila preveri tudi po pretvorbi, datume pa pred `toISOString()`.
- Pri branju uporabi `select` za javna polja. Pri pisanju sestavi `data` iz
  dovoljenih polj; ne podajaj celotnega `req.body` v Prismo.
- Poizvedbo oblikuj prek relacij iz sheme. Če seznam potrebuje povezane podatke,
  uporabi `select`/`include` ali relacijski filter namesto poizvedbe za vsak zapis.
- Daljše izračune ali razvrščanje izloči v funkcijo v `backend/src/`, ki ne
  potrebuje Expressa ali baze in jo lahko testiraš neposredno.

Pri posegu v rezervacije ohrani domenska pravila iz `AGENTS.md`: potrjene
rezervacije, blokade, stroge meje prekrivanja ter transakcijo pri pisanju.
Če pot potrebuje pravice, preveri trenutno implementacijo; testni `userId`
ne dokazuje identitete. Ne dodajaj navidezne avtentikacije za uspešen test.

## 3. Dodaj teste pogodbe

V `app.test.ts` razširi obstoječi `db` nadomestek samo z metodami, ki jih pot
dejansko uporablja. Uporabi obstoječi `app`, `beforeEach` in način ponastavitve.
Ne uvažaj `server.ts` in ne odpiraj prave baze za teste Supertest.

Pokrij uspešen odgovor, pomembne neveljavne vhode in napake, ki jih določa pogodba.
Pri neveljavnem vhodu preveri tudi, da pisanje ni bilo izvedeno. Pri lastništvu,
aktivnosti sobe ali zasedenosti preveri te pogoje poizvedbe; ni treba prepisati
celotnega objekta Prisma v vsak test. [Primeri testov](api-tests.md).

## 4. Preveri in predaj

Med razvojem zaženi `npm test --prefix backend -- src/app.test.ts` iz korena.
Pred oddajo izvedi zahtevana preverjanja iz `AGENTS.md`. Če dodaš izvorno
datoteko, preveri še `coverage.include` v `backend/vitest.config.ts`.
V poročilu navedi endpoint, pogodbo, pokrite scenarije in dejanske rezultate.
