# Tehnični načrt — US-09 in lastni MCP strežnik

Status: uporabnik je po pripravi načrta naročil »nadaluj« in ponovno poudaril
zahteve MCP. Nadaljevanje implementacije je bilo odobreno 7. 12. 2026;
posebno dovoljenje za poseg v CI ni bilo potrjeno, zato workflow ostaja nespremenjen.

## 1. US-09

Uporabimo projektna skilla `roomflow-api` in `roomflow-ui-tests`.

1. Dodamo čisto funkcijo v `backend/src/reservationPolicy.ts`, ki iz dveh datumov
   določi običajen oziroma poseben termin. Za pretvorbo uporabimo
   `Intl.DateTimeFormat` z izrecnim `Europe/Ljubljana`; za preverjanje potrebujemo
   lokalni datum, dan v tednu in uro z minutami ter sekundami.
2. V obstoječem POST ohranimo validacijo, preverjanje aktivne sobe, konfliktov,
   blokad in transakcijo Serializable. Ob zapisu izračunamo `isSpecial` in status.
   Obeh polj ne kopiramo iz uporabnikovega zahtevka.
3. Običajni termini ostanejo CONFIRMED. Posebni se ustvarijo kot PENDING.
4. Frontend tip odgovora dopolnimo in sporočilo po POST prilagodimo statusu.
   Pri PENDING jasno povemo »Rezervacija čaka na odobritev«.
5. Testi pokrijejo začetek/konec delovnega časa, vikend, prehod dneva,
   zimski/poletni čas, neveljaven interval, konflikte in neupoštevanje uporabnikovega
   poskusa vsiljevanja statusa. UI test preveri obvestilo in prikaz statusa PENDING.

## 2. Zaščiten dostop do obstoječega API

1. Agentov vhod sestavimo kot Express router v `backend/src/agentApi.ts`.
   Ponovno uporabi `createApp(prisma)` oziroma isti API, ki ga montira `server.ts`.
   Dovoljene metode in poti so omejene na pet MCP operacij; ni splošnega proxyja.
2. `/api/agent` se v `server.ts` montira pred splošnim `/api`. Middleware preveri
   API ključ iz okolja, nato identiteto agentovega uporabnika pri branju in pisanju
   rezervacij. Za primerjavo ključa uporabimo časovno varno primerjavo.
3. Prazna konfiguracija ne onemogoči dosedanjega demo API-ja, onemogoči pa agentov
   vhod. Napake in dnevniki ne izpisujejo ključa ali glave Authorization.
4. Dodamo ponovljiv način priprave ločenega agentovega uporabnika. Uporabi obstoječo
   tabelo User; migracije niso potrebne. Dejanska nastavitev ključa ostane v okolju.
5. Testi preverijo 401/403/503, pravilen ključ, dovoljene poti in zavrnitev dostopa
   do drugega uporabnika. Nepooblaščena zahteva ne sme doseči poslovnega API-ja.

## 3. Paket mcp-server

1. Ustvarimo ločen Node/TypeScript paket z zaklenjenimi odvisnostmi, ukazi za
   namestitev, build, zagon, lint in teste. Uporabimo uradni SDK in sheme Zod.
2. Aktualno stabilno različico in izvoze preverimo v uradni dokumentaciji ter
   registru ob namestitvi. SDK je prešel na ločena paketa server/client v v2;
   primerov za starejši v1 ne mešamo z uvozi v2.
3. Koda se razdeli na konfiguracijo okolja, HTTP odjemalca in registracijo orodij
   ter vira. Transport stdio se zažene v ločeni vstopni datoteki.
4. HTTP odjemalec uporablja nastavljen bazni URL, ključ v glavi, časovno omejitev
   in zavrnitev preusmeritev. Ne dovoljuje poljubnega ciljnega URL-ja kot argumenta
   orodja in ne ponavlja POST ali PATCH samodejno.
5. Resource izpostavi dokumentirano vsebino o modelu in časovnih pravilih.
6. Enotni testi preverijo vhodne sheme, HTTP metodo/pot/telo, prenos identitete,
   obravnavo odgovorov in napak ter odsotnost ključa v vrnjenih napakah.
   Preizkus MCP prek uradnega odjemalca preveri tools/list, resources/read in
   zaporedje vsaj dveh tools/call. Označimo, kje uporabljamo nadomestke.

Uradni viri: [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk),
[dokumentacija v2](https://ts.sdk.modelcontextprotocol.io/v2/).

## 4. Konfiguracija agenta in dokaz

V `.codex/config.toml` dodamo `mcp_servers.roomflow`, ki zažene zgrajeno vstopno
datoteko z `node`. `env_vars` navede samo imena treh potrebnih spremenljivk.
Ključa ne vključimo v TOML. `mcp-server/README.md` opiše oba terminala, pripravo
agentovega računa in okolja, orodja, resource, primer naloge in pričakovani izid.

Pripravimo ponovljiv demonstracijski odjemalec SDK. Na dejanskem lokalnem backendu
in razvojni bazi izvedemo seznam sob, preverjanje, zapis, ponovni pregled in po
možnosti preklic potrjenega testnega zapisa. Uporabljamo samo agentov račun in
testne termine. Če potrebni sistemi niso dostopni, to zabeležimo kot omejitev;
uspeha z dejansko bazo ne sklepamo iz testov z nadomestki.

## 5. Dokumentacija, preverjanja in PR

- AGENTS.md dopolnimo s strukturo in ukazi MCP, varovanjem stdout za protokol,
  prenosom skrivnosti prek okolja in zahtevo, da MCP piše prek API-ja. Ostane pod 150 vrsticami.
- Skill dopolnimo le ob dejansko opaženi vrzeli; splošna navodila ostanejo v AGENTS.md.
- Posodobimo README in `docs/07-pregled.md` glede dejanske implementacije.
- Izvedemo vsa obstoječa preverjanja iz AGENTS.md in ločene preverbe novega paketa.
- Če dodamo preverjanja MCP v obstoječi CI, gre za spremembo workflow datoteke;
  to vključimo samo ob uporabnikovem izrecnem naročilu. Obstoječe faze ohranimo.
- PR odpremo v `rotmiha/RoomFlow:main`, nikoli v izvorni repozitorij drugega lastnika.
  V opis navedemo uporabljena skilla, navodila, dejanske teste in dokaz MCP uporabe.
- Uporabnik načrt in pozneje PR pregleda sam; pregledov ne označimo za opravljene brez odziva.
