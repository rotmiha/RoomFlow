---
name: roomflow-api
description: Dodaj ali spremeni končno točko Express API-ja RoomFlow z validacijo, poizvedbami Prisma in testi Supertest. Uporabi pri spremembah backend API-ja za sobe ali rezervacije.
---

# API RoomFlow

Preberi `AGENTS.md`, izbrano zgodbo v `docs/05-uporabniske-zgodbe.md` in
specifikacijo z načrtom v `docs/specs/`. Pred implementacijo preveri pregled načrta.

1. Preveri `backend/src/app.ts`, `app.test.ts` in `backend/prisma/schema.prisma`.
   Ohrani `createApp(prisma)`; nova pot ne sme odpirati lastne povezave z bazo.
2. Najprej zapiši pogodbo zahtevka, odgovora in napak v `spec.md`. Query parametri
   so lahko ponovljeni ali objekti, zato jih preveri pred pretvorbo. Pri datumih
   zavrni neveljavne in obrnjene intervale pred poizvedovanjem v bazo.
3. Uporabi relacije iz dejanske sheme. Za razpoložljivost preveri `CONFIRMED`
   rezervacije in `blockedSlots`; prekrivanje uporablja strogi meji `<` in `>`.
   Za seznam sob uporabi relacijski `none`, če s tem preprečiš poizvedbo za vsako sobo.
4. Vrni samo potrebna polja sobe; predlogi sob ne smejo razkriti uporabnikov ali
   namenov drugih rezervacij. Obstoječi testni `userId` ni avtentikacija.
5. Teste dodaj v `app.test.ts` z obstoječim `db` nadomestkom. Preveri javni odgovor,
   neveljaven vhod, manjkajoče vire, napako baze ter pomembne filtre poizvedbe.
   Za čisto razvrščanje dodaj ločene teste z realnimi primeri podatkov.
6. Poženi backend lint, teste in build z ukazi iz `AGENTS.md`, nato tudi frontend
   preverjanja, če se spremeni pogodba. V `tasks.md` označi le dejansko opravljene naloge.

Pri rezervacijah ohrani ponovno preverjanje in transakcije tudi, če je bil prikazan
predlog proste sobe. Migracije ali sprememba sheme zahtevajo izrecno naročilo.
