# Preverjanje US-09 in lastnega MCP

Datum: 7. 12. 2026. Veja: `feat/special-reservations-mcp`.

## Funkcionalnost in omejitve

US-09 je implementirana v obstoječem POST rezervacij. Backend določi običajen
termin glede na pon–pet 08:00–17:00 v Europe/Ljubljana. Izven tega časa vrne
`isSpecial: true`, `status: PENDING`. Vhodna status in isSpecial se ne uporabita.
Frontend prikaže čakanje na odobritev. US-10 (odobravanje) ni del te spremembe.
Shema in migracije niso spremenjene.

## Lokalna preverjanja

Izvedeni so lint, testi s pokritostjo in build za frontend, backend ter MCP.
Ponovljiva namestitev MCP je bila preverjena z `npm ci --prefix mcp-server`.

| Del | Rezultat |
|---|---|
| Frontend | 31 uspešnih testov; lint in build uspešna. |
| Backend | 97 uspešnih testov; lint in build uspešna. |
| MCP | 26 uspešnih testov; lint in build uspešna. Pokritost vrstic api.ts, config.ts in server.ts je 100 %. |
| Skripti varovala in zagona | 4 uspešni testi. |
| Hook | ESLint uspešno preveri spremenjene datoteke tudi v novem mcp-server/src. |
| Konfiguracija Codex | CLI razčleni konfiguracijo in prikaže omogočen strežnik roomflow z imeni treh spremenljivk okolja. |

Backend testi uporabljajo nadomestek Prisme, MCP pogodbeni testi pa nadomeščen
HTTP backend. Ločen preizkus stdio zažene dejansko vstopno datoteko MCP. Njihovi
rezultati se ne predstavljajo kot delo z živo bazo.

## Dejanski MCP preizkus z aplikacijo

Uporabljeni so lokalni PostgreSQL `roomflow-db`, zgrajeni backend na lokalnih vratih
3107 in zgrajeni MCP prek uradnega `StdioClientTransport`. Ključ je ustvarjen
naključno v pomnilniku, podan podprocesom prek okolja in ni shranjen ali izpisan.
MCP nima dostopa do povezave DATABASE_URL; ta je podana samo backendu in pripravi računa.

Ločen račun: `agent@roomflow.local`, vloga USER, ID
`00000000-0000-4000-8000-000000000010`. Ponovljiva priprava računa je uspela.
Pred demonstracijo je backend vrnil 401 pri branju brez ključa ter 403 pri
poskusu branja rezervacij drugega uporabnika z veljavnim ključem.

Dejansko zaporedje uradnega MCP odjemalca:

```text
tools/list: 5 orodij
resources/read roomflow://model: OK
tools/call list_rooms: OK
tools/call check_availability: OK
tools/call create_reservation: OK
tools/call list_my_reservations: OK
tools/call cancel_reservation: OK
tools/call list_my_reservations: OK
RoomFlow MCP demo: PASS (HTTP backend; stanje podatkov preverjeno prek API)
```

Po dodani časovni politiki je bila ustvarjena rezervacija
`f917da42-eff2-4983-980d-3ef82f0be746` za 8. 12. 2026, 09:00–09:30 UTC
(10:00–10:30 v Ljubljani). Backend je vrnil CONFIRMED. Isti zapis je bil nato
preklican in prek API ponovno preverjen kot CANCELLED. Preklican zapis ostane v
agentovi zgodovini. Postopek ni spreminjal rezervacij drugih uporabnikov.

## Agentova uporaba orodij v tej seji

Poleg avtomatske demonstracije je agent v tej seji prek žive povezave uradnega
SDK odjemalca podajal posamezne MCP klice in bral odgovore pred naslednjim korakom.
Most je samo prenašal ukaze `tools/call`; izbira sobe in naslednjih klicev ni bila
vnaprej izvedena v demonstracijskem skriptu. Uporabljen je isti dejanski backend
in PostgreSQL, ključ pa je tudi tu ostal samo v okolju podprocesov.

| Korak | Orodje in argumenti | Opazen rezultat |
|---|---|---|
| 1 | `list_rooms({})` | Vrnil aktivne sobe; agent je iz odgovora izbral TEST Idealna. |
| 2 | `check_availability` za sobo `90000000-0000-4000-8000-000000000102`, 9. 12. 2026 10:00–10:30 `+01:00` | `available: true`. |
| 3 | `create_reservation` za isto sobo in termin, namen »Agentov MCP preizkus iz pogovora« | ID `1a9f24e0-92a9-425c-8e55-db05debcf384`, CONFIRMED, isSpecial=false. |
| 4 | `list_my_reservations({})` | Novi ID je v seznamu agentovega računa. |
| 5 | `cancel_reservation` z vrnjenim ID | »Rezervacija je preklicana.« |
| 6 | `list_my_reservations({})` | Isti zapis ima status CANCELLED. |

To preseže zahtevo vsaj dveh klicev in vključuje branje ter pisanje. Za običajno
uporabo brez mostu je MCP registriran v Codexu; primer naročila je v
`mcp-server/README.md`. Nova seja potrebuje pripravljeno okolje s ključem in
zagnan zaščiten backend.

## Navodila in CI

Uporabljen je skill roomflow-api za pogodbo zaščitenega vhoda, validacijo in
teste ter roomflow-ui-tests za prikaz posebne rezervacije. AGENTS.md ima dodane
ukaze novega paketa, pravilo API dostopa, varovanje ključev, stdout za protokol
in obravnavo negotovega izida pisanja. Ostaja pod 150 vrsticami.

Obstoječi CI/CD workflow ni spremenjen, ker posebno dovoljenje za poseg ni bilo
potrjeno. Preveri frontend in backend, vključno z Docker/PostgreSQL preverjanjem;
MCP lint/test/build so bili izvedeni lokalno. Stanje oddaljenih preverjanj je v PR.
Uporabnikov ročni pregled in združitev se ne označita za opravljena vnaprej.
