import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { crawlSite } from './src/crawler-core.js';
import { createSearchIndex } from './src/search-index.js';

const root = resolve(process.cwd());
const port = Number(process.env.PORT) || 4173;
await mkdir(join(root, 'data'), { recursive: true });
const searchIndex = createSearchIndex(join(root, 'data', 'seo-index.db'));
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function handleApi(request, response, url) {
  if (request.method === 'POST' && url.pathname === '/api/crawl') {
    const body = await readJson(request);
    const startUrl = String(body.startUrl || '').trim();
    const maxPages = Math.min(Math.max(Number(body.maxPages) || 10, 1), 100);
    const maxDepth = Math.min(Math.max(Number(body.maxDepth) || 1, 0), 5);

    if (!/^https?:\/\//i.test(startUrl)) {
      sendJson(response, 400, { error: 'Start URL must begin with http:// or https://.' });
      return;
    }

    const result = await crawlSite({
      startUrl,
      maxPages,
      maxDepth,
      onPage: (page) => searchIndex.savePage(page),
    });
    sendJson(response, 200, {
      origin: result.origin,
      pages: result.pages.map(({ text, ...page }) => page),
      errors: result.errors,
      count: result.pages.length,
    });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/pages') {
    sendJson(
      response,
      200,
      searchIndex.listPages(200).map(({ text, ...page }) => page),
    );
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/search') {
    const query = url.searchParams.get('q') || '';
    sendJson(
      response,
      200,
      searchIndex.search(query, 50).map(({ text, ...page }) => ({
        ...page,
        excerpt: text.slice(0, 260),
      })),
    );
    return;
  }

  sendJson(response, 404, { error: 'API route not found.' });
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url);
      return;
    }

    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = normalize(join(root, pathname));

    if (!filePath.startsWith(root)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    const body = await readFile(filePath);
    response.writeHead(200, { 'Content-Type': types[extname(filePath)] || 'text/plain; charset=utf-8' });
    response.end(body);
  } catch (error) {
    if (request.url?.startsWith('/api/')) {
      sendJson(response, 500, { error: error.message });
      return;
    }
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
});

server.listen(port, () => {
  console.log(`SEO dashboard running at http://localhost:${port}`);
});
