const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Ljubljana', year: 'numeric', month: '2-digit', day: '2-digit',
  weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function classifyReservation(start: Date, end: Date) {
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) {
    throw new Error('Neveljaven časovni interval.');
  }
  const parts = (date: Date) => Object.fromEntries(localTime.formatToParts(date).map(part => [part.type, part.value]));
  const first = parts(start);
  const last = parts(end);
  const sameDay = ['year', 'month', 'day'].every(key => first[key] === last[key]);
  const milliseconds = (value: Record<string, string>, date: Date) =>
    ((Number(value.hour) * 60 + Number(value.minute)) * 60 + Number(value.second)) * 1000 + date.getUTCMilliseconds();
  const ordinary = sameDay && !['Sat', 'Sun'].includes(first.weekday)
    && milliseconds(first, start) >= 8 * 60 * 60 * 1000
    && milliseconds(last, end) <= 17 * 60 * 60 * 1000;
  return ordinary
    ? { isSpecial: false, status: 'CONFIRMED' as const }
    : { isSpecial: true, status: 'PENDING' as const };
}
