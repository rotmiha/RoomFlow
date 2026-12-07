---
name: roomflow-ui-tests
description: Napiši ali popravi teste React komponent in uporabniških tokov RoomFlow z Vitest ter React Testing Library. Uporabi pri obrazcih, filtrih, nalaganju podatkov, napakah in regresijah vmesnika.
---

# Pisanje testov uporabniškega vmesnika

Rezultat je test ob spremenjeni komponenti (`ImeKomponente.test.tsx`) oziroma
dopolnjen `frontend/src/App.test.tsx`, če preverjaš povezavo celotnega toka.
Pri odpravljanju napake naj test najprej reproducira uporabnikove korake.

## 1. Izberi opazno vedenje

Preberi spremenjeno komponento, njen najbližji test in sprejemne kriterije.
Scenarij opiši kot: začetni podatki → uporabnikovo dejanje → viden rezultat.
Primer: dve sobi → vnos opreme »Projektor« → prikazana ostane ustrezna soba.

Test komponente uporabi za njene kontrole in sporočila. Test `App` uporabi,
kadar moraš preveriti skupno stanje obrazca, klice API ali povezavo komponent.
Ne ustvarjaj novega testnega ogrodja: Vitest že uporablja `jsdom` in
`frontend/src/test/setup.ts` z matcherji jest-dom ter samodejnim `cleanup`.

## 2. Pripravi podatke in nadomestke

- Fixture naj vsebujejo samo polja, ki jih tok potrebuje, ter razlike, ki jih
  mora test zaznati: npr. dve stavbi ali sobo brez opreme (`equipment: null`).
- Pri testih `App` nastavi `VITE_TEST_USER_ID` z `vi.stubEnv`, kadar tok potrebuje
  uporabnika. Po testu obnovi okolje z `vi.unstubAllEnvs()`.
- `fetch` nadomesti z `vi.stubGlobal`. Odgovore loči po poti in metodi, posebej
  za začetno nalaganje sob, rezervacij in kasnejše zahteve. Tudi odgovor ob
  HTTP napaki naj ima obliko, ki jo koda pričakuje.
- Za zamaknjen odgovor uporabi ročno razrešljivo obljubo. Ne dodajaj časovnih
  premorov za simulacijo počasnega omrežja. Nadomestke med testi ponastavi in
  globalne vrednosti obnovi z `vi.unstubAllGlobals()`.

Uporabi [primere](ui-tests.md) za izbiro elementov, nadomestke HTTP
napak in preverjanje poslanega zahtevka. Prilagodi jih dejanskemu scenariju.

## 3. Izvedi uporabnikove korake

Uporabi `userEvent.setup()` ter `await user.click/type/selectOptions`.
Kontrole išči z `getByRole` ali `getByLabelText`; rezultate nalaganja z `findBy*`.
Za `datetime-local` uporabi obstoječi vzorec `fireEvent.change`.
Če se isto ime pojavi v seznamu sob in rezervacij, poizvedbo omeji z `within`.

Preveri rezultat v DOM. Pri oddaji obrazca preveri še metodo in relevantna polja
poslanega JSON. Ne preverjaj React stanja, imen setterjev ali števila renderjev.
Če uporabljaš `waitFor`, naj vsebuje preverjanje; klike izvedi pred njim.

## 4. Izberi smiselne robne primere

Pri nalaganju seznama preveri prazen rezultat in napako. Pri obrazcu preveri
neveljaven vhod, uspešno oddajo in zavrnitev strežnika. HTTP napaka in zavrnjena
obljuba `fetch` sta različni poti. Pri podatkih, odvisnih od izbire ali termina,
preveri še spremembo vhoda med čakajočo zahtevo, če lahko povzroči zastarel prikaz.
Izberi primere glede na spremembo; vsak test ne potrebuje vseh teh scenarijev.

## 5. Preveri in predaj

Za posamezno datoteko uporabi npr. `npm test --prefix frontend -- src/App.test.tsx`.
Pred oddajo izvedi zahtevana preverjanja iz `AGENTS.md`. Nova komponenta morda
potrebuje dodatek v `coverage.include` v `frontend/vitest.config.ts`.
Navedi pokrite uporabniške scenarije in dejanske rezultate. Če uporabiš MCP
Playwright, jasno zapiši, ali API odgovori izvirajo iz baze ali nadomestkov.
