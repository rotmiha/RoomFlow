import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const rooms = [
  {
    id: 'room-a',
    name: 'Atlas',
    building: 'A',
    floor: 1,
    capacity: 6,
    equipment: 'Projektor'
  },
  {
    id: 'room-b',
    name: 'Borealis',
    building: 'B',
    floor: 2,
    capacity: 12,
    equipment: null
  },
];

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('VITE_TEST_USER_ID', 'user-1');

  fetchMock.mockImplementation(async (url: string) => ({
    ok: true,
    json: async () => url.endsWith('/rooms') ? rooms : [],
  }));
});

describe('US-12: predlogi alternativnih sob', () => {
  const suggestions = [{
    ...rooms[1], score: 1,
    matches: { building: false, capacity: true, equipment: false },
  }];

  function mockFlow(options: { postConflict?: boolean; alternatives?: typeof suggestions } = {}) {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => ({
      ok: !(options.postConflict && init?.method === 'POST'),
      status: options.postConflict && init?.method === 'POST' ? 409 : 200,
      json: async () => url.endsWith('/rooms') ? rooms
        : url.includes('/alternatives?') ? (options.alternatives ?? suggestions)
        : url.includes('/availability?') ? { available: options.postConflict || url.includes('room-b') }
        : init?.method === 'POST' ? { id: 'alternative-booking', error: 'Termin je zaseden.' }
        : [],
    }));
  }

  async function showConflict() {
    await showApp();
    submitBooking();
    return screen.findByRole('button', { name: 'Poišči alternativne sobe' });
  }

  it('ponudi iskanje po ugotovljeni zasedenosti, ne ob prvem prikazu', async () => {
    mockFlow();
    await showApp();
    expect(screen.queryByRole('button', { name: 'Poišči alternativne sobe' })).not.toBeInTheDocument();
    submitBooking();
    await userEvent.click(await screen.findByRole('button', { name: 'Poišči alternativne sobe' }));
    const list = await screen.findByRole('list', { name: 'Predlogi sob' });
    expect(within(list).getByRole('heading', { name: 'Borealis' })).toBeInTheDocument();
    expect(within(list).getByText(/Ujemanje: 1\/3/)).toHaveTextContent('kapaciteta: da');
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('pošlje isti termin in trenutne kriterije ter ohrani urejen seznam API-ja', async () => {
    mockFlow({ alternatives: [suggestions[0], {
      ...rooms[0], id: 'room-c', name: 'Ceres', score: 0,
      matches: { building: false, capacity: false, equipment: false },
    }] });
    await showApp();
    fireEvent.change(screen.getByLabelText('Stavba'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Minimalna kapaciteta'), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText('Oprema'), { target: { value: 'Projektor, Tabla' } });
    submitBooking();
    await userEvent.click(await screen.findByRole('button', { name: 'Poišči alternativne sobe' }));
    const list = await screen.findByRole('list', { name: 'Predlogi sob' });
    expect(within(list).getAllByRole('heading').map(item => item.textContent)).toEqual(['Borealis', 'Ceres']);
    const [url] = fetchMock.mock.calls.find(([url]) => url.includes('/alternatives?'))!;
    const params = new URL(url).searchParams;
    expect(params.get('start')).toBe(new Date('2026-12-01T10:00').toISOString());
    expect(params.get('end')).toBe(new Date('2026-12-01T11:00').toISOString());
    expect(params.get('building')).toBe('A');
    expect(params.get('capacity')).toBe('8');
    expect(params.get('equipment')).toBe('Projektor, Tabla');
  });

  it('izbira ohrani termin in namen, rezervacijo pa ustvari šele ponovna oddaja', async () => {
    mockFlow();
    const button = await showConflict();
    fireEvent.change(screen.getByLabelText('Namen sestanka'), { target: { value: 'Pregled projekta' } });
    await userEvent.click(button);
    await userEvent.click(await screen.findByRole('button', { name: 'Izberi alternativo Borealis' }));
    expect(screen.getByLabelText('Konferenčna soba')).toHaveValue('room-b');
    expect(screen.getByLabelText('Začetek rezervacije')).toHaveValue('2026-12-01T10:00');
    expect(screen.getByLabelText('Konec rezervacije')).toHaveValue('2026-12-01T11:00');
    expect(screen.getByLabelText('Namen sestanka')).toHaveValue('Pregled projekta');
    expect(screen.queryByRole('region', { name: 'Alternativne sobe' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Rezerviraj sobo' }));
    await screen.findByText('Rezervacija uspešna! ID: alternative-booking');
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/rooms/room-b/availability?'))).toBe(true);
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(post[1].body)).toMatchObject({ roomId: 'room-b', purpose: 'Pregled projekta' });
  });

  it('ponudi alternative tudi pri konfliktu POST po uspešnem prvem preverjanju', async () => {
    mockFlow({ postConflict: true });
    await userEvent.click(await showConflict());
    expect(await screen.findByRole('button', { name: 'Izberi alternativo Borealis' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true);
  });

  it('loči prazen rezultat od napake', async () => {
    mockFlow({ alternatives: [] });
    await userEvent.click(await showConflict());
    expect(await screen.findByText('Za izbrani termin ni razpoložljivih alternativ.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each(['HTTP', 'omrežje'])('ob napaki %s omogoči ponovni poskus', async failure => {
    mockFlow();
    const button = await showConflict();
    if (failure === 'HTTP') fetchMock.mockResolvedValueOnce({ ok: false });
    else fetchMock.mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Pridobivanje alternativ ni uspelo.');
    expect(screen.queryByText('Za izbrani termin ni razpoložljivih alternativ.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Poišči alternativne sobe' }));
    expect(await screen.findByRole('button', { name: 'Izberi alternativo Borealis' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['Konferenčna soba', 'room-b'], ['Začetek rezervacije', '2026-12-01T09:00'],
    ['Konec rezervacije', '2026-12-01T12:00'], ['Stavba', 'B'],
    ['Minimalna kapaciteta', '10'], ['Oprema', 'TV'],
  ])('skrije predloge in prezre zapozneli odgovor po spremembi: %s', async (label, value) => {
    mockFlow();
    const button = await showConflict();
    let resolve!: (value: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    await userEvent.click(button);
    expect(screen.getByText('Iskanje razpoložljivih alternativ ...')).toBeInTheDocument();
    const [, init] = fetchMock.mock.calls.find(([url]) => url.includes('/alternatives?'))!;
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    expect(init.signal.aborted).toBe(true);
    await act(async () => { resolve({ ok: true, json: async () => suggestions }); });
    expect(screen.queryByRole('region', { name: 'Alternativne sobe' })).not.toBeInTheDocument();
  });

  it('ob spremembi in povrnitvi termina ne obnovi prejšnjih rezultatov', async () => {
    mockFlow();
    await userEvent.click(await showConflict());
    await screen.findByRole('list', { name: 'Predlogi sob' });
    fireEvent.change(screen.getByLabelText('Začetek rezervacije'), { target: { value: '2026-12-01T09:00' } });
    fireEvent.change(screen.getByLabelText('Začetek rezervacije'), { target: { value: '2026-12-01T10:00' } });
    expect(screen.queryByRole('region', { name: 'Alternativne sobe' })).not.toBeInTheDocument();
  });

  it('ne prikaže konflikta za prejšnji termin po počasnem preverjanju razpoložljivosti', async () => {
    mockFlow();
    await showApp();
    let resolve!: (value: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    submitBooking();
    fireEvent.change(screen.getByLabelText('Konec rezervacije'), { target: { value: '2026-12-01T12:00' } });
    await act(async () => { resolve({ ok: true, json: async () => ({ available: false }) }); });
    expect(screen.queryByRole('region', { name: 'Alternativne sobe' })).not.toBeInTheDocument();
    expect(screen.queryByText('Soba je v izbranem terminu zasedena.')).not.toBeInTheDocument();
  });

  it('osveži dejansko shranjeno rezervacijo, če uporabnik med POST spremeni obrazec', async () => {
    mockFlow({ postConflict: true });
    const normalFetch = fetchMock.getMockImplementation()!;
    let resolve!: (value: unknown) => void;
    fetchMock.mockImplementation((url: string, init?: RequestInit) => init?.method === 'POST'
      ? new Promise(done => { resolve = done; }) : normalFetch(url, init));
    await showApp();
    submitBooking();
    await waitFor(() => expect(resolve).toBeDefined());
    const previousLoads = fetchMock.mock.calls.filter(([url]) => url.includes('/users/')).length;
    fireEvent.change(screen.getByLabelText('Konec rezervacije'), { target: { value: '2026-12-01T12:00' } });
    await act(async () => { resolve({ ok: true, json: async () => ({ id: 'saved' }) }); });
    expect(fetchMock.mock.calls.filter(([url]) => url.includes('/users/')).length).toBe(previousLoads + 1);
    expect(screen.getByLabelText('Konec rezervacije')).toHaveValue('2026-12-01T12:00');
    expect(screen.queryByRole('region', { name: 'Alternativne sobe' })).not.toBeInTheDocument();
  });
});

describe('US-09: obvestilo o posebni rezervaciji', () => {
  it('pove, da rezervacija čaka na odobritev, in jo prikaže kot PENDING', async () => {
    let created = false;
    const reservation = {
      id: 'special-1', roomId: 'room-a',
      startTime: '2026-12-15T18:00:00Z', endTime: '2026-12-15T19:00:00Z',
      purpose: 'Večerni sestanek', status: 'PENDING', isSpecial: true,
      room: { name: 'Večerna soba', building: 'A' },
    };
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') created = true;
      return {
        ok: true,
        json: async () => url.endsWith('/rooms') ? rooms
          : url.includes('/availability?') ? { available: true }
          : init?.method === 'POST' ? reservation : created ? [reservation] : [],
      };
    });
    await showApp();
    fireEvent.change(screen.getByLabelText('Konferenčna soba'), { target: { value: 'room-a' } });
    fireEvent.change(screen.getByLabelText('Začetek rezervacije'), { target: { value: '2026-12-15T19:00' } });
    fireEvent.change(screen.getByLabelText('Konec rezervacije'), { target: { value: '2026-12-15T20:00' } });
    await userEvent.type(screen.getByLabelText('Namen sestanka'), 'Večerni sestanek');
    await userEvent.click(screen.getByRole('button', { name: 'Rezerviraj sobo' }));
    expect(await screen.findByText('Rezervacija čaka na odobritev. ID: special-1')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Večerna soba' })).toBeInTheDocument();
    expect(screen.getByText(/PENDING/)).toBeInTheDocument();
    expect(screen.queryByText(/Rezervacija uspešna!/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Uredi' })).not.toBeInTheDocument();
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

async function showApp() {
  render(<App />);
  await screen.findByRole('heading', { name: 'Atlas' });
}

function submitBooking() {
  fireEvent.change(screen.getByLabelText('Konferenčna soba'), {
    target: { value: 'room-a' }
  });

  fireEvent.change(screen.getByLabelText('Začetek rezervacije'), {
    target: { value: '2026-12-01T10:00' }
  });

  fireEvent.change(screen.getByLabelText('Konec rezervacije'), {
    target: { value: '2026-12-01T11:00' }
  });

  fireEvent.submit(
    screen.getByRole('button', { name: 'Rezerviraj sobo' }).closest('form')!
  );
}

describe('Pregled in rezervacija konferenčnih sob', () => {

  it('prikaže sporočilo o nalaganju pred prejemom podatkov o sobah', () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));

    render(<App />);

    expect(
      screen.getByText('Nalaganje sob ...')
    ).toBeInTheDocument();
  });

  it('prikaže konferenčne sobe, ki jih vrne API', async () => {
    await showApp();

    expect(
      screen.getByRole('heading', { name: 'Borealis' })
    ).toBeInTheDocument();

    expect(
      screen.getByText('Konferenčne sobe (2)')
    ).toBeInTheDocument();
  });

  it('filtrira konferenčne sobe po stavbi', async () => {
    await showApp();

    await userEvent.selectOptions(
      screen.getByLabelText('Stavba'), 'A'
    );

    expect(
      screen.queryByRole('heading', { name: 'Borealis' })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Atlas' })
    ).toBeInTheDocument();
  });

  it('filtrira konferenčne sobe po minimalni kapaciteti', async () => {
    await showApp();

    fireEvent.change(screen.getByLabelText('Minimalna kapaciteta'), {
      target: { value: '10' }
    });

    expect(
      screen.queryByRole('heading', { name: 'Atlas' })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Borealis' })
    ).toBeInTheDocument();
  });

  it('filtrira sobe po opremi ne glede na velikost črk', async () => {
    await showApp();

    await userEvent.type(
      screen.getByLabelText('Oprema'), 'PROJEKTOR'
    );

    expect(
      screen.getByRole('heading', { name: 'Atlas' })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: 'Borealis' })
    ).not.toBeInTheDocument();
  });

  it('prikaže obvestilo, kadar nobena soba ne ustreza filtrom', async () => {
    await showApp();

    fireEvent.change(screen.getByLabelText('Minimalna kapaciteta'), {
      target: { value: '100' }
    });

    expect(
      screen.getByText('Nobena soba ne ustreza izbranim filtrom.')
    ).toBeInTheDocument();
  });

  it('ponastavi izbrane filtre', async () => {
    await showApp();

    await userEvent.selectOptions(
      screen.getByLabelText('Stavba'), 'A'
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Ponastavi filtre' })
    );

    expect(
      screen.getByRole('heading', { name: 'Borealis' })
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Stavba')
    ).toHaveValue('');
  });

  it('nastavi izbrano konferenčno sobo v obrazcu za rezervacijo', async () => {
    await showApp();

    await userEvent.click(
      screen.getAllByRole('button', { name: 'Izberi sobo' })[0]
    );

    expect(
      screen.getByLabelText('Konferenčna soba')
    ).toHaveValue('room-a');
  });

  it('prikaže napako strežnika ob neuspešnem nalaganju sob', async () => {
    fetchMock.mockResolvedValue({ ok: false });

    render(<App />);

    expect(
      await screen.findByText('Povezava s strežnikom ni uspela.')
    ).toBeInTheDocument();
  });

  it('zavrne neveljaven časovni interval brez pošiljanja zahteve za rezervacijo', async () => {
    await showApp();

    fireEvent.change(screen.getByLabelText('Konferenčna soba'), {
      target: { value: 'room-a' }
    });

    fireEvent.change(screen.getByLabelText('Začetek rezervacije'), {
      target: { value: '2026-12-01T11:00' }
    });

    fireEvent.change(screen.getByLabelText('Konec rezervacije'), {
      target: { value: '2026-12-01T10:00' }
    });

    fireEvent.submit(
      screen.getByRole('button', { name: 'Rezerviraj sobo' }).closest('form')!
    );

    expect(
      await screen.findByText('Končni čas mora biti poznejši od začetnega.')
    ).toBeInTheDocument();

    expect(
      fetchMock.mock.calls.every(([, options]) => !options?.method)
    ).toBe(true);
  });

  it('prikaže rezervacije trenutnega uporabnika', async () => {
    fetchMock.mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/rooms') ? rooms : [{
        id: 'booking-1',
        roomId: 'room-a',
        room: {
          name: 'Reserved room',
          building: 'A'
        },
        startTime: '2026-12-01T10:00:00Z',
        endTime: '2026-12-01T11:00:00Z',
        purpose: 'Workshop',
        status: 'CONFIRMED',
      }]
    }));

    await showApp();

    expect(
      await screen.findByRole('heading', { name: 'Reserved room' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Uredi' })
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/users/user-1/reservations')
      )
    );
  });

  it('preveri razpoložljivost sobe pred ustvarjanjem rezervacije', async () => {
    fetchMock.mockImplementation(async (url: string, options?: RequestInit) => ({
      ok: true,
      json: async () => url.endsWith('/rooms') ? rooms
        : url.includes('/availability?') ? { available: true }
        : options?.method === 'POST' ? { id: 'new-booking' }
        : [],
    }));

    await showApp();

    submitBooking();

    expect(
      await screen.findByText('Rezervacija uspešna! ID: new-booking')
    ).toBeInTheDocument();

    const post = fetchMock.mock.calls.find(
      ([, options]) => options?.method === 'POST'
    );

    expect(post).toBeDefined();

    expect(JSON.parse(post![1].body)).toMatchObject({
      userId: 'user-1',
      roomId: 'room-a'
    });

    expect(
      screen.getByLabelText('Začetek rezervacije')
    ).toHaveValue('');
  });

  it('prepreči ustvarjanje rezervacije za zasedeno sobo', async () => {
    fetchMock.mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => url.endsWith('/rooms') ? rooms
        : url.includes('/availability?') ? { available: false }
        : [],
    }));

    await showApp();

    submitBooking();

    expect(
      await screen.findByText('Soba je v izbranem terminu zasedena.')
    ).toBeInTheDocument();

    expect(
      fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')
    ).toBe(false);
  });

  it('prikaže napako pri preverjanju razpoložljivosti in omogoči ponovni poskus', async () => {
    fetchMock.mockImplementation(async (url: string) => ({
      ok: !url.includes('/availability?'),
      json: async () => url.endsWith('/rooms') ? rooms
        : url.includes('/availability?') ? { error: 'Unavailable service' }
        : [],
    }));

    await showApp();

    submitBooking();

    expect(
      await screen.findByText('Unavailable service')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Rezerviraj sobo' })
    ).toBeEnabled();
  });

});
