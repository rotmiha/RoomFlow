# RoomFlow MCP

Lokalni MCP strežnik uporablja uradni TypeScript SDK v2 (`@modelcontextprotocol/server`
2.4.0) in stdio. Vsa poslovna opravila izvede prek obstoječega HTTP API RoomFlow.
Nima odjemalca Prisma ali povezave z bazo. Backendov `/api/agent` zahteva API ključ
in omeji operacije na ločen agentov račun.

## Namestitev in build

Uporabi Node.js 22 (>=22.12, <23). Naslednji ukazi so iz **korena RoomFlow**:

```powershell
npm ci --prefix backend
npm ci --prefix mcp-server
npm run build --prefix backend
npm run build --prefix mcp-server
```

PostgreSQL in backendov `DATABASE_URL` pripravi po glavnem README. Datoteke okolja
pripravi uporabnik; v repozitorij ne dodajaj ključev. Če si že v `mcp-server`,
uporabi `npm ci`, `npm run build` in `npm run demo` brez dodatnega `--prefix`.

## Agentov račun in poverilnice

V enem PowerShell oknu iz korena projekta nastavi okolje in ustvari naključen ključ:

```powershell
$env:ROOMFLOW_AGENT_USER_ID = '00000000-0000-4000-8000-000000000010'
$keyBytes = New-Object byte[] 32
$keyGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$keyGenerator.GetBytes($keyBytes)
$keyGenerator.Dispose()
$env:ROOMFLOW_AGENT_API_KEY = [BitConverter]::ToString($keyBytes).Replace('-', '')
$env:ROOMFLOW_API_KEY = $env:ROOMFLOW_AGENT_API_KEY
$env:PORT = '3100'
$env:ROOMFLOW_API_URL = 'http://127.0.0.1:3100/api/agent'
npm run seed:agent --prefix backend
```

Ukaz pripravi račun `agent@roomflow.local` z vlogo USER. Je ponovljiv in ne spreminja
obstoječega računa z drugačno identiteto ali vlogo. Ob konfliktu uporabi prikazano
napako za preverjanje ID-ja; ne prevzemaj osebnega računa za agenta.

| Spremenljivka | Kje se uporablja | Namen |
|---|---|---|
| `DATABASE_URL` | Backend in priprava računa | Obstoječa povezava PostgreSQL. MCP je ne potrebuje. |
| `ROOMFLOW_AGENT_API_KEY` | Backend | Naključen ključ, najmanj 32 znakov brez presledkov. |
| `ROOMFLOW_API_KEY` | MCP | Isti ključ za glavo Authorization. |
| `ROOMFLOW_AGENT_USER_ID` | Backend in MCP | ID ločenega agentovega računa. |
| `ROOMFLOW_API_URL` | MCP | Bazni naslov zaščitenega API, vključno z `/api/agent`. |

Ključa ne izpisuj ali pošiljaj v pogovor. Spremenljivke veljajo za to okno in
njegove podprocese; nov nepovezan terminal jih ne podeduje. Za oddaljeni backend
uporabi HTTPS. Lokalni HTTP je dovoljen samo na loopback naslovih. Odjemalec
zavrne preusmeritve, URL s poverilnicami in posredovanje skrivnosti v query.

## Lokalni zagon in demonstracija

V istem oknu zaženi backend kot ločen proces na vratih 3100, da ohrani zgornje okolje:

```powershell
$agentBackend = Start-Process node -ArgumentList 'build/server.js' `
  -WorkingDirectory (Join-Path $PWD 'backend') -WindowStyle Hidden -PassThru
```

Ko backend odgovarja na `http://127.0.0.1:3100/api/health`, zaženi:

```powershell
npm run demo --prefix mcp-server
```

Demonstracija prek uradnega MCP odjemalca zažene pravi strežnik, prebere resource,
pridobi sobe, preveri termin in ustvari **dejansko** testno rezervacijo agentovega
računa za naslednji delovni dan, 09:00–09:30 UTC. Nato jo prebere v svojem seznamu,
potrjeno rezervacijo prekliče in preveri status CANCELLED. Preklican zapis ostane
v zgodovini. Če ni proste sobe, se zapis ne izvede. PENDING se ne predstavlja kot
potrditev; če backend vrne ta status, demonstracija pojasni omejitev preklica.

Pričakovani zaključek:

```text
tools/call list_rooms: OK
tools/call check_availability: OK
tools/call create_reservation: OK
tools/call list_my_reservations: OK
tools/call cancel_reservation: OK
tools/call list_my_reservations: OK
RoomFlow MCP demo: PASS (HTTP backend; stanje podatkov preverjeno prek API)
```

Po koncu svoj backend proces ustaviš z `Stop-Process -Id $agentBackend.Id`.
MCP proces med demonstracijo zapre odjemalec sam. `npm start --prefix mcp-server`
zažene samo stdio strežnik, ki čaka na protokol; ni spletna stran in ne odpre vrat.

## Uporaba v Codexu

Projektna `.codex/config.toml` vsebuje `mcp_servers.roomflow`. Zažene
`node mcp-server/build/index.js` in navede samo imena treh okoljskih spremenljivk
MCP. Iz istega PowerShell okna lahko ob zagnanem backendu zaženeš `codex`.
Codex mora podedovati te vrednosti; ob spremembi konfiguracije odpri novo sejo in
preveri `/mcp`. Zaupaj projektni konfiguraciji po pregledu njene vsebine.

Primer naročila agentu, ki zahteva več klicev orodij:

> Preberi roomflow://model. Poišči aktivne sobe in preveri razpoložljivost ene sobe
> za 15. 12. 2026 od 10:00 do 10:30 po slovenskem času. Če je prosta, za svoj
> agentov račun ustvari rezervacijo z namenom »MCP preizkus«, jo poišči v svojem
> seznamu, nato jo prekliči in preveri končni status.

Agent uporabi `list_rooms`, `check_availability`, `create_reservation`,
`list_my_reservations` in `cancel_reservation`. Za datum v preteklosti izberi nov
prihodnji termin. Agent ne izbira poljubnega uporabnika in ne pošilja statusa.

## Orodja in resource

| Orodje | Argumenti | Učinek |
|---|---|---|
| `list_rooms` | `{}` | Seznam aktivnih sob z javnimi podatki. |
| `check_availability` | `roomId`, `start`, `end` | Preverjanje potrjenih rezervacij in blokad. |
| `create_reservation` | `roomId`, `start`, `end`, `purpose?` | Zapis rezervacije agentovega računa. |
| `list_my_reservations` | `{}` | Samo rezervacije agentovega računa. |
| `cancel_reservation` | `reservationId` | Preklic lastne CONFIRMED rezervacije. |

ID je neprazen niz do 200 znakov, čas veljaven ISO zapis s pasom (`Z` ali odmik),
konec mora biti pozneje od začetka, namen največ 500 znakov. Sheme zavrnejo neznana
polja. Backend dodatno preveri sobo, uporabnika, konflikte in lastništvo.
`roomflow://model` je besedilni resource z opisom polj, relacij, statusov in pravil.

Napake API so MCP rezultati z `isError: true`, npr. 401 za napačen ključ ali 409 za
konflikt. Odjemalec ne vrne surovega telesa napake ali ključev. POST in PATCH se
ne ponovita samodejno: po negotovem izidu najprej preveri seznam svojih rezervacij.

Obstoječi demo API za frontend še nima uporabniške prijave. API ključ ščiti
agentov vhod; ne pomeni, da je bil celotni javni demo API pretvorjen v prijavni sistem.

## Preverjanje

```powershell
npm run lint --prefix mcp-server
npm run test:coverage --prefix mcp-server
npm run build --prefix mcp-server
```

Testi uporabljajo uradni pomnilniški transport za pogodbe in pokritost ter ločen
preizkus dejanskega zagona prek stdio, z nadomeščenim HTTP backendom. Demonstracija
zgoraj uporablja dejanski backend in njegovo podatkovno bazo. Dnevniki MCP gredo
na stderr; stdout je rezerviran za protokol.

Viri: [uradni SDK](https://github.com/modelcontextprotocol/typescript-sdk),
[strežnik v2](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server.html),
[odjemalec v2](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-client.html).
