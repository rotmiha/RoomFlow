# Lastni MCP strežnik za RoomFlow

Status: implementirano; izvedena demonstracija z dejanskim API in lokalnim PostgreSQL.

## Zahteve

- Izvorna koda in lastna navodila za zagon so v `mcp-server/`.
- Uporabi se uradni TypeScript SDK za MCP in lokalni transport stdio.
- Poslovne operacije kličejo HTTP API backenda. MCP nima povezave Prisma ali
  neposrednega dostopa do PostgreSQL.
- Vsako orodje ima opis, shemo argumentov in validacijo pred klicem backenda.
- Na voljo je vsaj en resource z uporabnim kontekstom.
- Ključ in druge vrednosti okolja niso zapisani v repozitorij ali dokazne izpise.

## Orodja

| Orodje | Argumenti | Uporabljeni obstoječi endpoint | Vrsta |
|---|---|---|---|
| `list_rooms` | Brez argumentov | `GET /rooms` | Branje |
| `check_availability` | `roomId`, `start`, `end` | `GET /rooms/:id/availability` | Branje |
| `create_reservation` | `roomId`, `start`, `end`, neobvezen `purpose` | `POST /reservations` | Pisanje |
| `list_my_reservations` | Brez argumentov | `GET /users/:userId/reservations` | Branje |
| `cancel_reservation` | `reservationId` | `PATCH /reservations/:id/cancel` | Pisanje |

`userId` se prebere iz nastavitev agentovega računa in ni argument orodij.
ID-ji so neprazni nizi, varno kodirani v URL. Datumi morajo biti veljavni ISO
zapisi s časovnim pasom; konec mora biti pozneje od začetka. Namen ima dokumentirano
omejitev dolžine. Neznana polja se zavrnejo. Opis preklica pojasni, da obstoječi
endpoint podpira le potrjene rezervacije.

Povratni podatki ohranijo dejanski status API-ja: `PENDING` se nikoli ne predstavi
kot uspešna potrditev termina. HTTP napake se vrnejo kot MCP napake s sporočilom,
ki omogoča popravek zahtevka. Zapisi se ob napaki povezave ne ponovijo samodejno.

## Resource

`roomflow://model` vsebuje opis javnih polj Room, Reservation in BlockedSlot,
povezav med njimi, statusov rezervacij in časovnih pravil. Pojasni omejitev na
agentove rezervacije ter razliko med prosto sobo in že ustvarjeno rezervacijo.
Vsebina je statična projektna dokumentacija; ne vsebuje osebnih podatkov ali ključev.

## Dostop in poverilnice

Ker uporabniška prijava še ni implementirana, uporabimo možnost API ključa iz
navodil naloge. Backend iz okolja prebere `ROOMFLOW_AGENT_API_KEY` in
`ROOMFLOW_AGENT_USER_ID`. Agent ima ločen uporabniški zapis z vlogo USER.

Avtenticirani vhod `/api/agent/` ponovno uporabi obstoječe API handlerje.
Vsak zahtevek potrebuje `Authorization: Bearer <ključ>`. Napačen ali manjkajoč
ključ vrne 401; neomogočen agentov dostop 503. Dovoljene so samo operacije,
potrebne za navedena orodja. Pri rezervacijah se preveri, da gre za nastavljenega
agenta; poskus uporabe drugega `userId` se zavrne s 403.

MCP iz okolja prebere `ROOMFLOW_API_URL` (npr. lokalni `/api/agent`),
`ROOMFLOW_API_KEY` in `ROOMFLOW_AGENT_USER_ID`. Ključ se pošlje samo konfiguriranemu
backendu, ne v URL. Oddaljena povezava zahteva HTTPS; lokalni razvoj lahko uporablja
HTTP na loopback naslovu. Preusmeritvam se ne sledi, da se ključ ne posreduje drugam.

Obstoječi demonstracijski API za frontend ne postane prijavni sistem. Dokumentacija
mora jasno razlikovati zaščiten agentov vhod in dosedanji demonstracijski dostop.

## Dokaz uporabe

Agent prek dejanskega MCP strežnika najprej pridobi sobe, za izbrano sobo preveri
termin in ustvari rezervacijo. Nato jo prebere v svojem seznamu; potrjeno testno
rezervacijo po demonstraciji prekliče. S tem je zahteva vsaj dveh klicev presežena.
Dokaz vsebuje imena orodij, neskrivne argumente in rezultate. Navede, ali je bil
uporabljen dejanski backend s PostgreSQL ali nadomestek. Test z nadomestki se ne
predstavi kot dokaz dela z dejansko aplikacijo.
