import { useEffect, useRef, useState } from 'react';
import './RoomAlternatives.css';

type Alternative = {
  id: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  equipment: string | null;
  score: number;
  matches: { building: boolean; capacity: boolean; equipment: boolean };
};

type Props = {
  apiUrl: string;
  roomId: string;
  start: string;
  end: string;
  building: string;
  capacity: string;
  equipment: string;
  onSelect: (id: string) => void;
};

export function RoomAlternatives(props: Props) {
  const [rooms, setRooms] = useState<Alternative[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function loadAlternatives() {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    setError('');
    setRooms(null);
    try {
      const params = new URLSearchParams({
        start: new Date(props.start).toISOString(),
        end: new Date(props.end).toISOString(),
        building: props.building, capacity: props.capacity, equipment: props.equipment,
      });
      const response = await fetch(`${props.apiUrl}/rooms/${props.roomId}/alternatives?${params}`, {
        signal: request.signal,
      });
      if (!response.ok) throw new Error('Pridobivanje alternativ ni uspelo. Poskusi znova.');
      const data: Alternative[] = await response.json();
      if (!request.signal.aborted) setRooms(data);
    } catch {
      if (!request.signal.aborted) setError('Pridobivanje alternativ ni uspelo. Poskusi znova.');
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }

  return (
    <section className="alternatives" aria-label="Alternativne sobe">
      <h3>Alternativne sobe za isti termin</h3>
      <p>Prednost imajo sobe, ki ustrezajo stavbi, kapaciteti in opremi.
        Prikazane so tudi delno ustrezne možnosti. Prazni filtri uporabijo podatke izbrane sobe.</p>
      <button type="button" disabled={loading} onClick={loadAlternatives}>
        {loading ? 'Iskanje alternativ ...' : 'Poišči alternativne sobe'}
      </button>
      {loading && <p role="status">Iskanje razpoložljivih alternativ ...</p>}
      {error && <p role="alert">{error}</p>}
      {rooms?.length === 0 && <p role="status">Za izbrani termin ni razpoložljivih alternativ.</p>}
      {rooms && rooms.length > 0 && (
        <ol className="alternative-list" aria-label="Predlogi sob">
          {rooms.map(room => (
            <li className="room-card" key={room.id}>
              <h4>{room.name}</h4>
              <p>{room.building}, nadstropje {room.floor}; {room.capacity} oseb</p>
              <p>Oprema: {room.equipment || 'Brez opreme'}</p>
              <p>Ujemanje: {room.score}/3 — Stavba: {room.matches.building ? 'da' : 'ne'},
                {' '}kapaciteta: {room.matches.capacity ? 'da' : 'ne'},
                {' '}oprema: {room.matches.equipment ? 'da' : 'ne'}</p>
              <button type="button" onClick={() => props.onSelect(room.id)}>
                Izberi alternativo {room.name}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
