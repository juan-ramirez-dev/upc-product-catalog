import { Client } from 'pg';

/**
 * Creates an empty database next to the one in `baseUrl` (same server, name + "_e2e"), so the
 * end-to-end tests never touch the development data. It is dropped and recreated on every run.
 */
export async function createE2eDatabase(baseUrl: string): Promise<string> {
  const target = new URL(baseUrl);
  const name = `${target.pathname.slice(1)}_e2e`;
  if (!/^[a-z0-9_]+$/i.test(name)) {
    throw new Error(`Unexpected database name: ${name}`);
  }

  const admin = new URL(baseUrl);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  target.pathname = `/${name}`;
  return target.toString();
}
