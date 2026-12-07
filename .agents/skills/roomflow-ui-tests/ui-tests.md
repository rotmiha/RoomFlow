# Vzorci testov React v RoomFlow

Primeri se vključijo v `frontend/src/App.test.tsx`, kjer že obstajajo `rooms`,
`fetchMock`, `showApp()` in ponastavitev nadomestkov. Za samostojno komponento
uporabi njene props in lokalni `render`, brez nalaganja celotnega `App`.

## Filtriranje z uporabniškim vnosom

Obstoječi fixture vsebuje sobo Atlas z opremo Projektor in sobo Borealis brez opreme.

```tsx
it('po vnosu opreme prikaže samo ustrezne sobe', async () => {
  const user = userEvent.setup();
  await showApp();

  await user.type(screen.getByLabelText('Oprema'), 'PROJEKTOR');

  expect(screen.getByRole('heading', { name: 'Atlas' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Borealis' })).not.toBeInTheDocument();
});
```

`findBy*` počaka, da se pričakovan element pojavi; `queryBy*` je primeren za
preverjanje odsotnosti. `getBy*` uporabi za element, ki mora že obstajati.

## HTTP napaka ob začetnem nalaganju

```tsx
it('prikaže napako, če API zavrne pridobivanje sob', async () => {
  fetchMock.mockImplementation(async (url: string) => ({
    ok: !url.endsWith('/rooms'),
    status: url.endsWith('/rooms') ? 500 : 200,
    json: async () => url.endsWith('/rooms')
      ? { error: 'Napaka pri pridobivanju sob' } : [],
  }));

  render(<App />);

  expect(await screen.findByText('Povezava s strežnikom ni uspela.'))
    .toBeInTheDocument();
});
```

Za omrežno napako ciljano uporabi `mockRejectedValueOnce(new Error('offline'))`
na zahtevi, ki jo preverjaš. Pri več začetnih zahtevah se ne zanašaj na njihov
vrstni red: odgovor izberi po URL in metodi. Način nadomeščanja naj sledi temu,
kako komponenta obravnava `ok`, `status` in `json()`.

## Preverjanje oddaje obrazca

Po izvedenih uporabnikovih korakih in vidni potrditvi preveri dejanski POST:

```ts
const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
expect(post).toBeDefined();
expect(post![0]).toMatch(/\/reservations$/);
expect(JSON.parse(post![1].body)).toMatchObject({
  userId: 'user-1', roomId: 'room-a',
});
```

Za `datetime-local` v obstoječem obrazcu:

```ts
fireEvent.change(screen.getByLabelText('Začetek rezervacije'), {
  target: { value: '2026-12-15T10:00' },
});
```

Če preverjaš pretvorbo v UTC, pričakovano vrednost izračunaj z
`new Date('2026-12-15T10:00').toISOString()`, da test upošteva lokalni časovni pas
izvajalca. Regresijski vzorec za zakasnelo zahtevo poišči v testih US-12 v
`App.test.tsx`; uporabi ga le za tok, pri katerem je zastarel odgovor mogoč.
