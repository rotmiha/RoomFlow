import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { readConfig } from './config.js';
import { createRoomFlowServer } from './server.js';

try {
  const server = createRoomFlowServer(readConfig());
  await server.connect(new StdioServerTransport());
  console.error('RoomFlow MCP je pripravljen (stdio).');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Zagon RoomFlow MCP ni uspel.');
  process.exitCode = 1;
}
