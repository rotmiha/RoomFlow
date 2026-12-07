# US-09: Oddaja posebne rezervacije

Status: po uporabnikovem naročilu za nadaljevanje implementirano in lokalno preverjeno; čaka pregled PR.

Vir: [US-09 v obstoječih zgodbah](../../05-uporabniske-zgodbe.md#us-09-oddaja-posebne-rezervacije).

Kot uporabnik želim oddati rezervacijo, ki zahteva dodatno odobritev, da lahko
zaprosim za uporabo sobe zunaj običajnih pogojev rezerviranja.

## Predlagana pravila za pregled

Delovni čas je od ponedeljka do petka, 08:00–17:00, v časovnem pasu
`Europe/Ljubljana`. Prazniki v tej različici niso posebej obravnavani.
Termin je običajen samo, če je v celoti znotraj tega intervala istega lokalnega
delovnega dne. Začetek ob 08:00 in konec ob 17:00 sta dovoljena.
Vsak drug termin je posebna rezervacija. Veljavnost intervala se še vedno preveri
pred razvrščanjem; posebna rezervacija ni obvod preverjanja zasedenosti.

## Sprejemni kriteriji

1. Strežnik sam določi, ali je termin zunaj delovnega časa. Uporabnik ali MCP
   ne moreta zahtevati potrditve z vnosom `status` ali `isSpecial`.
2. Običajna rezervacija se shrani kot `isSpecial: false`, `status: CONFIRMED`.
3. Rezervacija zunaj delovnega časa se shrani kot `isSpecial: true`,
   `status: PENDING` in v odgovoru ni predstavljena kot potrjena.
4. Vmesnik pri posebni rezervaciji jasno pove, da čaka na odobritev. V seznamu
   lastnih rezervacij ostane prikazan njen dejanski status.
5. Upošteva se lokalni čas v Ljubljani in prehod med zimskim ter poletnim časom,
   ne pa časovni pas računalnika, na katerem teče backend.
6. Ob potrjeni rezervaciji ali blokadi v istem terminu strežnik vrne 409 tudi
   za posebno rezervacijo. Preverjanje in zapis ostaneta v transakciji Serializable.
7. PENDING ne blokira sobe, skladno z obstoječim preverjanjem razpoložljivosti.
   Dve čakajoči prošnji sta zato mogoči; odobritev bo morala ponovno preveriti
   konflikte, ko bo implementirana US-10.
8. Neveljavni podatki in manjkajoči viri ohranijo obstoječo obravnavo 400/404.

## Pogodba API

Uporabi se obstoječi `POST /reservations` oziroma `/api/reservations`.
Vhod ostane `{ userId, roomId, start, end, purpose? }`. Polji `status` in
`isSpecial` se določita na strežniku. Odgovor 201 vsebuje shranjeno rezervacijo,
vključno z obema poljema.

Primer rezultata za večerni termin:

```json
{
  "status": "PENDING",
  "isSpecial": true
}
```

To je prikaz spremenljivih polj; dejanski odgovor vsebuje tudi ID, sobo, uporabnika
in časovni interval, kot dosedanji odgovor API.

## Meje funkcionalnosti

Odobravanje in zavračanje sta ločena zgodba US-10. Ta sprememba ne vključuje
Keycloaka, skrbniškega vmesnika ali novih pravil urejanja in preklica PENDING
rezervacij. Shema že podpira obe potrebni polji, zato migracije niso predvidene.

Drugi del naloge, lastni MCP strežnik, je opisan v [mcp-spec.md](mcp-spec.md).
