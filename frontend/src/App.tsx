
import { useEffect, useRef, useState, type FormEvent } from "react";
import "./App.css";
import { RoomAlternatives } from "./RoomAlternatives";

type Room = {
  id: string;
  name: string;
  building: string;
  floor: number;
  capacity: number;
  equipment: string | null;
};

type Reservation = {
  id: string;
  roomId: string;
  startTime: string;
  endTime: string;
  purpose: string | null;
  status: string;
  room: {
    name: string;
    building: string;
  };
};

type CreateReservationResponse = { id: string; status: string; isSpecial: boolean; error?: string };

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");

function App() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [building, setBuilding] = useState("");
  const [capacity, setCapacity] = useState("");
  const [equipment, setEquipment] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Podatki rezervacije
  const [roomId, setRoomId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [purpose, setPurpose] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflictKey, setConflictKey] = useState<string | null>(null);
  const bookingKey = JSON.stringify([roomId, start, end, building, capacity, equipment]);
  const currentBookingKey = useRef(bookingKey);
  useEffect(() => { currentBookingKey.current = bookingKey; }, [bookingKey]);

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationsError, setReservationsError] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [manageMessage, setManageMessage] = useState("");
  const [managing, setManaging] = useState(false);

  const userId = import.meta.env.VITE_TEST_USER_ID;

  async function loadReservations() {
    if (!userId) return;

    try {
      const response = await fetch(
        `${API_URL}/users/${userId}/reservations`
      );

      if (!response.ok) {
        throw new Error("Pridobivanje rezervacij ni uspelo.");
      }

      const data: Reservation[] = await response.json();
      setReservations(data);
      setReservationsError("");
    } catch {
      setReservationsError("Napaka pri nalaganju rezervacij.");
    }
  }

  useEffect(() => {
    if (!userId) return;

    fetch(`${API_URL}/users/${userId}/reservations`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: Reservation[]) => setReservations(data))
      .catch(() =>
        setReservationsError("Napaka pri nalaganju rezervacij.")
      );
  }, [userId]);

  useEffect(() => {
    fetch(`${API_URL}/rooms`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Napaka pri pridobivanju sob");
        }
        return response.json();
      })
      .then((data: Room[]) => setRooms(data))
      .catch(() => setError("Povezava s strežnikom ni uspela."))
      .finally(() => setLoading(false));
  }, []);

  const buildings = [...new Set(rooms.map((room) => room.building))];

  const filteredRooms = rooms.filter((room) =>
    (building === "" || room.building === building) &&
    (capacity === "" || room.capacity >= Number(capacity)) &&
    (equipment === "" ||
      (room.equipment ?? "")
        .toLowerCase()
        .includes(equipment.toLowerCase()))
  );

  async function handleReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setConflictKey(null);

    if (!roomId || !start || !end) {
      setMessage("Izpolni vsa obvezna polja.");
      return;
    }

    if (!userId) {
      setMessage("Testni uporabnik ni nastavljen.");
      return;
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isNaN(startDate.getTime()) ||
        isNaN(endDate.getTime()) ||
        startDate >= endDate) {
      setMessage("Končni čas mora biti poznejši od začetnega.");
      return;
    }

    setSaving(true);

    try {
      const startISO = startDate.toISOString();
      const endISO = endDate.toISOString();

      // Preverjanje razpoložljivosti
      const params = new URLSearchParams({
        start: startISO,
        end: endISO,
      });

      const availabilityResponse = await fetch(
        `${API_URL}/rooms/${roomId}/availability?${params}`
      );

      const availability = await availabilityResponse.json();

      if (!availabilityResponse.ok) {
        throw new Error(
          availability.error || "Preverjanje razpoložljivosti ni uspelo."
        );
      }

      if (!availability.available) {
        if (currentBookingKey.current === bookingKey) {
          setMessage("Soba je v izbranem terminu zasedena.");
          setConflictKey(bookingKey);
        }
        return;
      }

      if (currentBookingKey.current !== bookingKey) return;

      // Ustvarjanje rezervacije
      const response = await fetch(`${API_URL}/reservations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          roomId,
          start: startISO,
          end: endISO,
          purpose,
        }),
      });

      const data: CreateReservationResponse = await response.json();

      if (currentBookingKey.current !== bookingKey) {
        if (response.ok) await loadReservations();
        return;
      }

      if (!response.ok) {
        if (response.status === 409 && currentBookingKey.current === bookingKey) {
          setConflictKey(bookingKey);
        }
        throw new Error(data.error || "Rezervacija ni uspela.");
      }

      setMessage(data.status === "PENDING"
        ? `Rezervacija čaka na odobritev. ID: ${data.id}`
        : `Rezervacija uspešna! ID: ${data.id}`);
      setStart("");
      setEnd("");
      setPurpose("");
      await loadReservations();

    } catch (err) {
      if (currentBookingKey.current === bookingKey) {
        setMessage(err instanceof Error ? err.message : "Prišlo je do napake.");
      }
    } finally {
      setSaving(false);
    }
  }


function startEditing(reservation: Reservation) {
  setEditingId(reservation.id);

  // Pretvorba datuma v obliko za datetime-local
  const toLocalInput = (value: string) => {
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  };

  setEditStart(toLocalInput(reservation.startTime));
  setEditEnd(toLocalInput(reservation.endTime));
  setEditPurpose(reservation.purpose ?? "");
  setManageMessage("");
}

async function saveChanges(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (!editingId || !userId) return;

  if (new Date(editStart) >= new Date(editEnd)) {
    setManageMessage("Končni čas mora biti poznejši od začetnega.");
    return;
  }

  setManaging(true);
  setManageMessage("");

  try {
    const response = await fetch(
      `${API_URL}/reservations/${editingId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          start: new Date(editStart).toISOString(),
          end: new Date(editEnd).toISOString(),
          purpose: editPurpose,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Urejanje ni uspelo.");
    }

    setEditingId(null);
    setManageMessage("Rezervacija je uspešno posodobljena.");
    await loadReservations();
  } catch (error) {
    setManageMessage(
      error instanceof Error ? error.message : "Prišlo je do napake."
    );
  } finally {
    setManaging(false);
  }
}

  async function cancelReservation(id: string) {
    if (!userId || managing) return;

    if (!window.confirm("Ali res želiš preklicati rezervacijo?")) {
      return;
    }

    setManaging(true);
    setManageMessage("");

    try {
      const response = await fetch(
        `${API_URL}/reservations/${id}/cancel`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Preklic ni uspel.");
      }

      setEditingId(null);
      setManageMessage("Rezervacija je uspešno preklicana.");
      await loadReservations();
    } catch (error) {
      setManageMessage(
        error instanceof Error ? error.message : "Prišlo je do napake."
      );
    } finally {
      setManaging(false);
    }
  }

  return (
    <div className="container">
      <header>
        <h1>RoomFlow</h1>
        <p>Rezervacija konferenčnih sob</p>
      </header>

      <section className="filters">
        <h2>Filtriranje sob</h2>

        <div className="filter-row">
          <label>
            Stavba
            <select
              value={building}
              onChange={(e) => { setBuilding(e.target.value); setConflictKey(null); }}
            >
              <option value="">Vse stavbe</option>
              {buildings.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </label>

          <label>
            Minimalna kapaciteta
            <input
              type="number"
              min="1"
              placeholder="Število oseb"
              value={capacity}
              onChange={(e) => { setCapacity(e.target.value); setConflictKey(null); }}
            />
          </label>

          <label>
            Oprema
            <input
              type="text"
              placeholder="Npr. projektor"
              value={equipment}
              onChange={(e) => { setEquipment(e.target.value); setConflictKey(null); }}
            />
          </label>
        </div>

        <button onClick={() => {
          setBuilding("");
          setCapacity("");
          setEquipment("");
          setConflictKey(null);
        }}>
          Ponastavi filtre
        </button>
      </section>

      <section>
        <h2>Konferenčne sobe ({filteredRooms.length})</h2>

        {loading && <p>Nalaganje sob ...</p>}
        {error && <p className="error">{error}</p>}

        {!loading && !error && filteredRooms.length === 0 && (
          <p>Nobena soba ne ustreza izbranim filtrom.</p>
        )}

        <div className="room-grid">
          {!loading && !error && filteredRooms.map((room) => (
            <article className="room-card" key={room.id}>
              <h3>{room.name}</h3>
              <p><strong>Stavba:</strong> {room.building}</p>
              <p><strong>Nadstropje:</strong> {room.floor}</p>
              <p><strong>Kapaciteta:</strong> {room.capacity} oseb</p>
              <p><strong>Oprema:</strong> {room.equipment || "Brez opreme"}</p>
              <button onClick={() => {
                setRoomId(room.id);
                setConflictKey(null);
                setMessage("");
              }}>
                Izberi sobo
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="reservation-section">
        <h2>Nova rezervacija</h2>

        <form onSubmit={handleReservation} className="reservation-form">
          <label>
            Konferenčna soba
            <select
              value={roomId}
              onChange={(e) => {
                setRoomId(e.target.value);
                setConflictKey(null);
                setMessage("");
              }}
              required
            >
              <option value="">Izberi sobo</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} ({room.building})
                </option>
              ))}
            </select>
          </label>

          <label>
            Začetek rezervacije
            <input
              type="datetime-local"
              value={start}
              onChange={(e) => { setStart(e.target.value); setConflictKey(null); }}
              required
            />
          </label>

          <label>
            Konec rezervacije
            <input
              type="datetime-local"
              value={end}
              onChange={(e) => { setEnd(e.target.value); setConflictKey(null); }}
              required
            />
          </label>

          <label>
            Namen sestanka
            <input
              type="text"
              placeholder="Npr. projektni sestanek"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
          </label>

          <button type="submit" disabled={saving}>
            {saving ? "Shranjevanje ..." : "Rezerviraj sobo"}
          </button>

          {message && <p role="status">{message}</p>}
        </form>
        {conflictKey === bookingKey && (
          <RoomAlternatives
            key={bookingKey}
            apiUrl={API_URL}
            roomId={roomId}
            start={start}
            end={end}
            building={building}
            capacity={capacity}
            equipment={equipment}
            onSelect={(id) => {
              setRoomId(id);
              setConflictKey(null);
              setMessage("Alternativna soba je izbrana. Za rezervacijo ponovno oddaj obrazec.");
            }}
          />
        )}
      </section>
      <section className="reservation-section">
        <h2>Moje rezervacije</h2>

        {reservationsError && (
          <p className="error">{reservationsError}</p>
        )}

        {manageMessage && (
          <p role="status">{manageMessage}</p>
        )}

        {reservations.length === 0 && !reservationsError && (
          <p>Trenutno nimaš rezervacij.</p>
        )}

        <div className="room-grid">
          {reservations.map((reservation) => (
            <article className="room-card" key={reservation.id}>
              <h3>{reservation.room.name}</h3>

              <p><strong>Stavba:</strong> {reservation.room.building}</p>
              <p>
                <strong>Začetek:</strong>{" "}
                {new Date(reservation.startTime).toLocaleString("sl-SI")}
              </p>
              <p>
                <strong>Konec:</strong>{" "}
                {new Date(reservation.endTime).toLocaleString("sl-SI")}
              </p>
              <p>
                <strong>Namen:</strong> {reservation.purpose || "Ni naveden"}
              </p>
              <p><strong>Status:</strong> {reservation.status}</p>

              {reservation.status === "CONFIRMED" && (
                <div className="reservation-actions">
                  <button
                    onClick={() => startEditing(reservation)}
                    disabled={managing}
                  >
                    Uredi
                  </button>

                  <button
                    className="cancel-button"
                    onClick={() => cancelReservation(reservation.id)}
                    disabled={managing}
                  >
                    Prekliči
                  </button>
                </div>
              )}

              {editingId === reservation.id && (
                <form onSubmit={saveChanges} className="edit-form">
                  <label>
                    Začetek
                    <input
                      type="datetime-local"
                      value={editStart}
                      onChange={(e) => setEditStart(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Konec
                    <input
                      type="datetime-local"
                      value={editEnd}
                      onChange={(e) => setEditEnd(e.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Namen
                    <input
                      type="text"
                      value={editPurpose}
                      onChange={(e) => setEditPurpose(e.target.value)}
                    />
                  </label>

                  <button type="submit" disabled={managing}>
                    {managing ? "Shranjevanje ..." : "Shrani spremembe"}
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setEditingId(null)}
                    disabled={managing}
                  >
                    Zapri
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      </section>

    </div>
  );
}

export default App;
