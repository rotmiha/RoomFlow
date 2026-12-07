export type AlternativeRoom = {
  id: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  equipment: string | null;
};

export type RoomCriteria = {
  building: string;
  capacity: number;
  equipment: string | null;
};

const normalize = (value: string) => value.trim().toLocaleLowerCase('sl');
const equipmentList = (value: string | null) =>
  (value ?? '').split(',').map(normalize).filter(Boolean);

export function rankAlternatives(rooms: AlternativeRoom[], criteria: RoomCriteria) {
  const requiredEquipment = equipmentList(criteria.equipment);
  const collator = new Intl.Collator('sl');

  return rooms.map(room => {
    const equipment = new Set(equipmentList(room.equipment));
    const matches = {
      building: normalize(room.building) === normalize(criteria.building),
      capacity: room.capacity >= criteria.capacity,
      equipment: requiredEquipment.every(item => equipment.has(item)),
    };
    return { ...room, matches, score: Object.values(matches).filter(Boolean).length };
  }).sort((a, b) => b.score - a.score
    || collator.compare(a.name, b.name) || collator.compare(a.id, b.id));
}

export function parseZonedDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const daysInMonth = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  if (Number(month) < 1 || Number(month) > 12 || Number(day) < 1
    || Number(day) > daysInMonth || Number(hour) > 23 || Number(minute) > 59
    || Number(second ?? 0) > 59) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
