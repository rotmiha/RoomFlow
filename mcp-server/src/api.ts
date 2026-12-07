import type { Config } from './config.js';

export class BackendError extends Error {
  constructor(public readonly status: number) {
    const reason: Record<number, string> = {
      400: 'Preveri vhodne podatke.', 401: 'Preveri API ključ v okolju.',
      403: 'Dovoljene so samo agentove rezervacije.', 404: 'Vir ali aktivna rezervacija ne obstaja.',
      409: 'Termin je zaseden ali je prišlo do sočasne spremembe.', 503: 'Agentov API ni omogočen.',
    };
    super(`RoomFlow HTTP ${status}: ${reason[status] ?? 'Backend zahtevka ni mogel izvesti.'}`);
  }
}

export class RoomFlowApi {
  constructor(private readonly config: Config, private readonly fetcher: typeof fetch = fetch) {}

  async request(route: string, method = 'GET', body?: unknown): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(`${this.config.apiUrl}${route}`, {
        method, redirect: 'error', signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      // Do not echo arbitrary transport errors, URLs, response bodies or credentials.
      throw new Error('Povezava z RoomFlow ni uspela ali je potekla. Pisanje ni bilo samodejno ponovljeno; preveri svoj seznam rezervacij.');
    }
    if (!response.ok) throw new BackendError(response.status);
    try { return await response.json(); }
    catch { throw new Error('RoomFlow je vrnil neveljaven JSON odgovor.'); }
  }

  listRooms() { return this.request('/rooms'); }
  availability(roomId: string, start: string, end: string) {
    const params = new URLSearchParams({ start, end });
    return this.request(`/rooms/${encodeURIComponent(roomId)}/availability?${params}`);
  }
  createReservation(input: { roomId: string; start: string; end: string; purpose?: string }) {
    return this.request('/reservations', 'POST', { ...input, userId: this.config.userId });
  }
  listMyReservations() {
    return this.request(`/users/${encodeURIComponent(this.config.userId)}/reservations`);
  }
  cancelReservation(id: string) {
    return this.request(`/reservations/${encodeURIComponent(id)}/cancel`, 'PATCH', { userId: this.config.userId });
  }
}
