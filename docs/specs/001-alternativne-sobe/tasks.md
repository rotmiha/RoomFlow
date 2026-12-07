# Naloge — US-12

## Priprava

- [x] Izbrana obstoječa zgodba US-12 iz projektne dokumentacije.
- [x] Pregledana trenutna API/UI implementacija in podatkovna shema.
- [x] Pripravljena `spec.md` in tehnični `plan.md`.
- [x] Uporabnik pregleda načrt; potrditev je zabeležena v `plan.md`.

## Implementacija po pregledu načrta

- [x] Uporabiti skill `roomflow-api` in dodati funkcijo razvrščanja s testi.
- [x] Dodati API za razpoložljive alternative, validacijo in teste Supertest.
- [x] Dodati UI predlogov, obravnavo konfliktov in zaščito pred zastarelimi odgovori.
- [x] Uporabiti skill `roomflow-ui-tests` za sprejemne scenarije in regresije.
- [x] Posodobiti poročilo o pokritosti, če je nova izvorna datoteka izven `include`.
- [x] Posodobiti `docs/07-pregled.md` in README glede dejansko izvedene US-12.

## Preverjanje in oddaja

- [x] Agent izvede lint, teste s pokritostjo in build za frontend ter backend.
- [x] Agent izvede preverjanja hookov.
- [x] Agent uporabi MCP Playwright za tok US-12 in zabeleži klice ter izid.
- [ ] Pripraviti resničen opis PR z modelom, skilli in uporabnikovimi posegi.
- [x] Odpreti PR iz ločene veje in preveriti zelen CI/CD; povezavi sta v `verification.md`.
- [ ] Uporabnik potrdi točno oznako modela in morebitne ročne posege za dopolnitev opisa PR.
- [ ] Uporabnik ročno pregleda PR.
- [ ] Združiti pregledani PR v `main` in preveriti cevovod.
- [x] Pripraviti `.txt` za Moodle z dejanskima povezavama do repozitorija in PR (lokalna `oddaja-agentno-programiranje.txt`).
