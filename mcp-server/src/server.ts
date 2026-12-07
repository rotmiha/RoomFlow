import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { RoomFlowApi } from './api.js';
import type { Config } from './config.js';
import { modelContext } from './model.js';

const id = z.string().trim().min(1).max(200).describe('ID iz odgovora RoomFlow; ne ime sobe.');
const date = z.iso.datetime({ offset: true }).describe('ISO datum in čas s pasom, npr. 2026-12-15T10:00:00+01:00.');
const interval = { roomId: id, start: date, end: date };
const validInterval = (value: { start: string; end: string }) => Date.parse(value.end) > Date.parse(value.start);

export function createRoomFlowServer(config: Config, fetcher: typeof fetch = fetch) {
  const server = new McpServer({ name: 'roomflow', version: '1.0.0' });
  const api = new RoomFlowApi(config, fetcher);
  const result = async (operation: () => Promise<unknown>) => {
    try {
      const data = await operation();
      return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text' as const,
        text: error instanceof Error ? error.message : 'Operacija RoomFlow ni uspela.',
      }] };
    }
  };
  const read = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  server.registerTool('list_rooms', {
    description: 'Pridobi aktivne konferenčne sobe z ID, lokacijo, kapaciteto in opremo. Ne preveri njihove razpoložljivosti.',
    inputSchema: z.strictObject({}), annotations: read,
  }, () => result(() => api.listRooms()));

  server.registerTool('check_availability', {
    description: 'Preveri, ali je aktivna soba prosta v izbranem terminu. Upošteva potrjene rezervacije in blokade; ne ustvari rezervacije.',
    inputSchema: z.strictObject(interval).refine(validInterval, { message: 'Konec mora biti pozneje od začetka.', path: ['end'] }),
    annotations: read,
  }, ({ roomId, start, end }) => result(() => api.availability(roomId, start, end)));

  server.registerTool('create_reservation', {
    description: 'Ustvari rezervacijo izključno za agentov račun. Piše v aplikacijo; uporabi na uporabnikovo zahtevo. Vrne dejanski status backenda; PENDING pomeni prošnjo, ne potrditve.',
    inputSchema: z.strictObject({ ...interval, purpose: z.string().trim().max(500).optional().describe('Namen sestanka, največ 500 znakov.') })
      .refine(validInterval, { message: 'Konec mora biti pozneje od začetka.', path: ['end'] }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, input => result(() => api.createReservation(input)));

  server.registerTool('list_my_reservations', {
    description: 'Pridobi rezervacije agentovega računa in njihove dejanske statuse. Uporabi tudi po negotovem izidu pisanja, preden zahtevo ponoviš.',
    inputSchema: z.strictObject({}), annotations: read,
  }, () => result(() => api.listMyReservations()));

  server.registerTool('cancel_reservation', {
    description: 'Prekliči lastno CONFIRMED rezervacijo agentovega računa po uporabnikovem naročilu. Spremeni njen status v CANCELLED. PENDING rezervacij ta endpoint ne podpira.',
    inputSchema: z.strictObject({ reservationId: id }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  }, ({ reservationId }) => result(() => api.cancelReservation(reservationId)));

  server.registerResource('roomflow-model', 'roomflow://model', {
    title: 'RoomFlow podatkovni model', description: 'Polja, relacije, statusi in pravila uporabe API za agenta.', mimeType: 'text/markdown',
  }, async uri => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: modelContext }] }));
  return server;
}
