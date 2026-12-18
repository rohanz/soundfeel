// A tiny static file server for the demo page and the browser tests (no dependencies).
// Serves the repository root: open http://localhost:4173/demo/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const port = Number(process.env.PORT ?? 4173);
const types = new Map([['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'], ['.json', 'application/json'], ['.txt', 'text/plain'], ['.md', 'text/plain'],
  ['.svg', 'image/svg+xml'], ['.ico', 'image/x-icon']]); // a browser ignores an SVG favicon served as anything else

createServer(async (req, res) => {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  } catch {
    return res.writeHead(400).end('bad request'); // a malformed URL (say "/%") must not stop the server
  }
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': `${types.get(extname(path)) ?? 'application/octet-stream'}; charset=utf-8` });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}/demo/`));
