# US-12: Predlaganje alternativnih konferenčnih sob

Status: načrt je uporabnik potrdil 7. 12. 2026; implementirano in lokalno preverjeno,
čaka uporabnikov pregled PR.

Vir: [US-12](../../05-uporabniske-zgodbe.md#us-12-predlaganje-alternativnih-sob).

Kot uporabnik želim prejeti predloge alternativnih konferenčnih sob, kadar želena
soba ni na voljo, da lahko hitreje najdem ustrezen nadomestni prostor.

## Obseg in uporabniški tok

Po neuspešnem preverjanju razpoložljivosti izbrane sobe ali konfliktu HTTP 409 pri
ustvarjanju rezervacije se prikaže gumb »Poišči alternativne sobe«. Ob kliku se za
isti termin pridobijo razpoložljive alternative. Uporabnik lahko izbere predlog,
kar spremeni sobo v obrazcu, ohrani termin in namen ter omogoči običajno rezervacijo.

## Sprejemni kriteriji

1. Ob zasedeni sobi sistem omogoči iskanje alternativ za popolnoma isti termin.
2. Vrne samo druge aktivne sobe brez prekrivajočih se potrjenih rezervacij in
   blokiranih terminov. Preklicane, zavrnjene in čakajoče rezervacije ne blokirajo
   sobe, skladno z obstoječim preverjanjem razpoložljivosti.
3. Upošteva želeno stavbo, najmanjšo kapaciteto in zahtevano opremo. Prednost imajo
   sobe, ki ustrezajo vsem kriterijem; sledijo sobe z manj ujemanji.
4. Vsak od treh kriterijev prinese eno točko. Pri enakem številu točk je vrstni red
   po imenu (`sl`), nato po ID-ju. Prikaz pove, katerim kriterijem soba ustreza.
5. Če uporabnik filtra ni izpolnil, se uporabi stavba, kapaciteta oziroma oprema
   prvotno izbrane sobe. Kapaciteta pomeni vsaj zahtevano število oseb.
6. Oprema je seznam, ločen z vejicami. Primerjava prezre velikost črk in robne
   presledke; kriterij je izpolnjen, če soba vsebuje vse zahtevane elemente.
   Prazna zahteva po opremi ustreza vsaki sobi; `null` pomeni prazno opremo.
7. Ob praznem seznamu se prikaže »Za izbrani termin ni razpoložljivih alternativ.«
   Napaka zahtevka ima ločeno sporočilo in omogoča ponovni poskus.
8. Izbira alternative ohrani datum, čas in namen; ne ustvari rezervacije samodejno.
   Ob oddaji se razpoložljivost ponovno preveri, tudi znotraj obstoječe transakcije.
9. Sprememba sobe, termina ali filtrov skrije prejšnje predloge in onemogoči prikaz
   zastarelega odgovora. Po novi ugotovitvi zasedenosti je iskanje spet omogočeno.
10. Nov API ne vrne podatkov rezervacij ali njihovih lastnikov. Neveljavni parametri
    vrnejo 400, neobstoječa ali neaktivna izvorna soba 404, napaka baze 500.

## Pogodba API

`GET /rooms/:id/alternatives?start=<ISO>&end=<ISO>&building=<stavba>&capacity=<n>&equipment=<seznam>`

- `start`, `end`: obvezna veljavna datuma z izrecnim časovnim pasom (`Z` ali odmik),
  začetni čas mora biti pred končnim; ponovljeni ali strukturirani parametri so neveljavni.
- `building`, `equipment`: neobvezna niza; prazna vrednost uporabi podatke izvorne sobe.
- `capacity`: neobvezno pozitivno celo število; prazna vrednost uporabi kapaciteto izvorne sobe.
- Izvorna soba se izloči ne glede na trenutno razpoložljivost; API lahko uporabnik
  pokliče tudi neposredno, vmesnik pa ponudi gumb po ugotovljeni zasedenosti.

Odgovor 200 je urejena tabela objektov z javnimi podatki sobe
(`id`, `name`, `building`, `floor`, `capacity`, `equipment`) ter
`score` (0–3) in `matches: { building, capacity, equipment }`.
Prazni rezultati so `[]`. Napake imajo obstoječo obliko `{ "error": "..." }`.

## Primer razvrstitve

Zahteva: stavba A, najmanj 8 oseb, Projektor in Tabla.

| Soba | Stavba | Kapaciteta | Oprema | Točke |
|---|---|---:|---|---:|
| Atlas | A | 10 | Projektor, Tabla | 3 |
| Borealis | B | 12 | Projektor, Tabla | 2 |
| Ceres | A | 6 | TV | 1 |

Zasedene in neaktivne sobe se izločijo pred razvrščanjem.

## Meje

Zgodba ne vključuje prijave, novih vlog, migracij, spremembe stanj rezervacij ali
zagotavljanja, da bo predlog prost tudi ob poznejši oddaji rezervacije. Obstoječe
filtriranje glavnega seznama ostane samostojen tok. Predlogi so lahko tudi izven
izbranih kriterijev, kar mora biti jasno razvidno iz prikazanih ujemanj.
