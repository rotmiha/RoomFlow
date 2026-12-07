---
name: roomflow-ui-tests
description: Dodaj vedenjske teste React vmesnika RoomFlow z Vitest in React Testing Library. Uporabi pri novem uporabniškem toku ali spremembi obrazcev, zahtevkov in sporočil.
---

# Testiranje uporabniškega toka RoomFlow

Preberi `AGENTS.md`, sprejemne kriterije zgodbe in `frontend/src/App.test.tsx`.
Uporabi obstoječo nastavitev iz `frontend/src/test/setup.ts`.

1. Za vsak spremenjen kriterij izberi opazno vedenje: prikazan rezultat, vrstni red,
   sporočilo, izbrana soba ali poslan zahtevek. Ne testiraj notranjega React stanja.
2. Razširi obstoječi `fetchMock`; loči poti in metode, da predlogi alternativ ne
   dobijo pomotoma odgovora za seznam vseh sob. Ponastavi nadomestke med testi.
3. Poišči kontrole z `getByRole` ali `getByLabelText`, uporabljaj `userEvent`.
   Za `datetime-local` sledi obstoječim testom z `fireEvent.change`.
4. Preveri uspeh, prazne rezultate, zavrnjen HTTP odgovor in omrežno napako.
   Pri asinhronem toku uporabi `findBy*` ali `waitFor`, brez časovnih premorov.
5. Za rezultate, odvisne od sobe, termina ali filtrov, dodaj test, ki spremeni
   vhod med čakajočim zahtevkom in preveri, da zastarel rezultat ni prikazan.
6. Preveri, da izbira predloga ohrani termin in namen, rezervacijo pa ustvari
   šele uporabnikova oddaja obrazca z običajnim preverjanjem razpoložljivosti.
7. Poženi frontend lint, teste s pokritostjo in build iz `AGENTS.md`. Ob API
   spremembi preveri tudi backend. Zapiši dejanske rezultate in omejitve.

Za pregled v brskalniku uporabi konfigurirani MCP Playwright na lokalni aplikaciji.
Zabeleži uporabljeno orodje, opazno vedenje in rezultat; uspešne povezave z MCP
ne enači z uspešnim uporabniškim tokom.
