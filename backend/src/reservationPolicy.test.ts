import { describe, expect, it } from 'vitest';
import { classifyReservation } from './reservationPolicy';

describe('US-09: delovni čas v Europe/Ljubljana', () => {
  it.each([
    ['zimski čas, obe meji', '2026-12-15T07:00:00Z', '2026-12-15T16:00:00Z'],
    ['poletni čas, obe meji', '2026-07-14T06:00:00Z', '2026-07-14T15:00:00Z'],
    ['ponedeljek po spomladanskem premiku', '2026-03-30T06:00:00Z', '2026-03-30T07:00:00Z'],
    ['ponedeljek po jesenskem premiku', '2026-10-26T07:00:00Z', '2026-10-26T08:00:00Z'],
    ['izrecni odmik', '2026-12-15T08:00:00+01:00', '2026-12-15T17:00:00+01:00'],
  ])('potrdi običajen termin: %s', (_label, start, end) => {
    expect(classifyReservation(new Date(start), new Date(end))).toEqual({ isSpecial: false, status: 'CONFIRMED' });
  });
  it.each([
    ['pred odprtjem', '2026-12-15T06:59:59.999Z', '2026-12-15T08:00:00Z'],
    ['za milisekundo po zaprtju', '2026-12-15T15:00:00Z', '2026-12-15T16:00:00.001Z'],
    ['večer', '2026-12-15T18:00:00Z', '2026-12-15T19:00:00Z'],
    ['sobota', '2026-12-12T09:00:00Z', '2026-12-12T10:00:00Z'],
    ['nedelja', '2026-12-13T09:00:00Z', '2026-12-13T10:00:00Z'],
    ['več dni', '2026-12-14T08:00:00Z', '2026-12-15T09:00:00Z'],
    ['prehod lokalnega dneva', '2026-12-14T22:30:00Z', '2026-12-14T23:30:00Z'],
  ])('zahteva odobritev: %s', (_label, start, end) => {
    expect(classifyReservation(new Date(start), new Date(end))).toEqual({ isSpecial: true, status: 'PENDING' });
  });
  it.each([
    ['invalid', '2026-12-15T10:00:00Z'],
    ['2026-12-15T10:00:00Z', '2026-12-15T10:00:00Z'],
    ['2026-12-15T11:00:00Z', '2026-12-15T10:00:00Z'],
  ])('ne pretvori neveljavnega intervala v posebno rezervacijo', (start, end) => {
    expect(() => classifyReservation(new Date(start), new Date(end))).toThrow('Neveljaven časovni interval');
  });
});
