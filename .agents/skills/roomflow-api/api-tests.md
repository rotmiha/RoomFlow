# Vzorci Supertest za RoomFlow

Primeri uporabljajo obstoječe `app`, `db` in `interval` iz
`backend/src/app.test.ts`. Vstavi jih v ustrezen `describe`; ne ustvarjaj drugega
odjemalca Prisma ali dodatnega strežnika. Za novo pot spremeni vhod in pričakovani
odgovor skladno s pogodbo, ne pa samo imena testa.

## Uspešen zahtevek in javna oblika odgovora

```ts
it('vrne seznam aktivnih sob', async () => {
  const room = {
    id: 'room-1', name: 'Atlas', building: 'A', floor: 1,
    capacity: 8, equipment: 'Projektor',
  };
  db.room.findMany.mockResolvedValue([room]);

  const response = await request(app).get('/rooms');

  expect(response.status).toBe(200);
  expect(response.body).toEqual([room]);
  expect(db.room.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { isActive: true },
  }));
});
```

Nadomestek Prisme ne filtrira podatkov. Tak test preveri odgovor in zahtevani
filter; ne dokazuje izvajanja filtra v PostgreSQL. Za dokaz nad dejansko bazo
potrebuješ ločen integracijski preizkus.

## Zavrnitev pred dostopom do baze

```ts
it('zavrne obrnjen interval pred preverjanjem sobe', async () => {
  const response = await request(app)
    .get('/rooms/room-1/availability')
    .query({ start: interval.end, end: interval.start });

  expect(response.status).toBe(400);
  expect(response.body).toEqual({ error: 'Neveljaven časovni interval.' });
  expect(db.room.findFirst).not.toHaveBeenCalled();
});
```

Pri pisanju podatkov analogno preveri, da `create`, `update` ali `updateMany`
ni bil izveden. Če se validacija izvaja pred transakcijo, preveri tudi to mejo.

## Napaka odvisnosti

```ts
it('vrne 500, ko pridobivanje sob odpove', async () => {
  db.room.findMany.mockRejectedValue(new Error('database unavailable'));

  const response = await request(app).get('/rooms');

  expect(response.status).toBe(500);
  expect(response.body).toEqual({ error: 'Napaka pri pridobivanju sob' });
});
```

Za konflikt rezervacije uporabi obstoječe teste transakcij v `app.test.ts`.
Za novo metodo na `db` dodaj tudi ustrezen `mockResolvedValue` v nastavitev testa,
da uspešen scenarij ne temelji na implicitnem `undefined`.
