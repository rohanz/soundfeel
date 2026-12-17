// The demo and test server: a malformed URL is answered 400 and the server keeps serving.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';

const PORT = 4191; // not the demo's 4173, which may be in use
let server: ReturnType<typeof spawn>;

beforeAll(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url))], { env: { ...process.env, PORT: String(PORT) } });
  await new Promise<void>((ok) => server.stdout!.once('data', () => ok()));
});
afterAll(() => server.kill());

it('answers a malformed URL with 400 and keeps serving', async () => {
  expect((await fetch(`http://localhost:${PORT}/%`)).status).toBe(400);
  expect((await fetch(`http://localhost:${PORT}/package.json`)).status).toBe(200);
  expect(server.exitCode).toBe(null);
});
