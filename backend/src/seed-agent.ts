import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

const id = process.env.ROOMFLOW_AGENT_USER_ID;
if (!id?.trim()) throw new Error('Nastavi ROOMFLOW_AGENT_USER_ID.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
try {
  const email = 'agent@roomflow.local';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && (existing.id !== id || existing.role !== 'USER')) {
    throw new Error('Agentov račun že obstaja z drugim ID ali vlogo. Obstoječega računa ne spreminjam.');
  }
  const user = await prisma.user.upsert({
    where: { id }, update: {},
    create: { id, email, name: 'RoomFlow agent', role: 'USER' },
  });
  if (user.email !== email || user.role !== 'USER') {
    throw new Error('Izbrani ID pripada drugemu računu. Izberi nov ROOMFLOW_AGENT_USER_ID.');
  }
  console.log(`Agentov račun je pripravljen: ${user.id}`);
} finally {
  await prisma.$disconnect();
}
