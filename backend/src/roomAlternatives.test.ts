import { describe, expect, it } from 'vitest';
import { parseZonedDate, rankAlternatives, type AlternativeRoom } from './roomAlternatives';

const room = (id: string, values: Partial<AlternativeRoom> = {}): AlternativeRoom => ({
  id, name: id, building: 'A', floor: 1, capacity: 8, equipment: 'Projektor, Tabla', ...values,
});

describe('Razvrščanje alternativnih sob', () => {
  it('razvrsti po vseh treh kriterijih, tudi kadar ni popolnega ujemanja', () => {
    const result = rankAlternatives([
      room('D', { building: 'B', capacity: 2, equipment: null }),
      room('C', { capacity: 2, equipment: 'TV' }),
      room('B', { building: 'B' }), room('A'),
    ], { building: 'A', capacity: 8, equipment: 'Projektor, Tabla' });
    expect(result.map(item => [item.id, item.score])).toEqual([
      ['A', 3], ['B', 2], ['C', 1], ['D', 0],
    ]);
    expect(result[1].matches).toEqual({ building: false, capacity: true, equipment: true });
  });

  it('pri izenačenju uporabi ime in nato ID, ne vhodnega vrstnega reda', () => {
    const result = rankAlternatives([
      room('2', { name: 'Živa' }), room('b', { name: 'Atlas' }),
      room('a', { name: 'Atlas' }), room('1', { name: 'Šola' }),
    ], { building: 'A', capacity: 8, equipment: null });
    expect(result.map(item => item.id)).toEqual(['a', 'b', '1', '2']);
  });

  it('normalizira presledke in črke ter zahteva vsak element opreme v celoti', () => {
    const result = rankAlternatives([
      room('A', { building: ' a ', equipment: ' tabla, PROJEKTOR, TV ' }),
      room('B', { equipment: 'Projektor' }),
      room('C', { equipment: 'Mali projektor, Tabla' }),
      room('D', { equipment: null }),
    ], { building: 'A', capacity: 8, equipment: ' PROJEKTOR, tabla, ' });
    expect(result.map(item => item.matches.equipment)).toEqual([true, false, false, false]);
    expect(result[0].matches.building).toBe(true);
  });

  it('prazna zahteva po opremi ustreza tudi sobi brez opreme', () => {
    expect(rankAlternatives([room('A', { equipment: null })], {
      building: 'A', capacity: 9, equipment: '',
    })[0].matches).toEqual({ building: true, capacity: false, equipment: true });
    expect(rankAlternatives([], { building: 'A', capacity: 8, equipment: null })).toEqual([]);
  });
});

describe('Časovni pas in veljavnost datuma', () => {
  it.each(['2026-12-01T10:00:00Z', '2026-12-01T11:00:00+01:00'])('sprejme %s', value => {
    expect(parseZonedDate(value)?.toISOString()).toBe('2026-12-01T10:00:00.000Z');
  });
  it.each([
    'invalid', '2026-12-01', '2026-12-01T10:00', '2026-02-30T10:00:00Z',
    '2026-13-01T10:00:00Z', '2026-12-01T24:00:00Z', '2026-12-01T10:60:00Z',
    '2026-12-01T10:00:60Z', '2026-12-01T10:00:00+99:00',
  ])('zavrne %s', value => expect(parseZonedDate(value)).toBeNull());
});
