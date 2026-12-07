export type Config = { apiUrl: string; apiKey: string; userId: string };

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const apiKey = env.ROOMFLOW_API_KEY;
  const userId = env.ROOMFLOW_AGENT_USER_ID?.trim();
  if (!apiKey || apiKey.length < 32 || /\s/.test(apiKey)) {
    throw new Error('Nastavi ROOMFLOW_API_KEY (vsaj 32 znakov brez presledkov).');
  }
  if (!userId || userId.length > 200) throw new Error('Nastavi ROOMFLOW_AGENT_USER_ID.');
  let url: URL;
  try { url = new URL(env.ROOMFLOW_API_URL ?? ''); }
  catch { throw new Error('Nastavi veljaven ROOMFLOW_API_URL, vključno z /api/agent.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash
    || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))
    || !url.pathname.replace(/\/$/, '').endsWith('/api/agent')) {
    throw new Error('ROOMFLOW_API_URL mora biti HTTPS ali lokalni HTTP /api/agent brez poverilnic, query in fragmenta.');
  }
  return { apiUrl: url.href.replace(/\/$/, ''), apiKey, userId };
}
