import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { makeApp } from '../src/app.mjs';

const store = new URL('../local-data/', import.meta.url);
await mkdir(store, { recursive: true });
const data = new DatabaseSync(process.env.FOREST_DB || new URL('forest.sqlite', store));
data.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
data.exec(await readFile(new URL('../drizzle/0000_schema.sql', import.meta.url), 'utf8'));
const bind = (query, params) => {
  const statement = data.prepare(query);
  return {
    first: () => statement.get(...params) ?? null,
    all: () => ({ results: statement.all(...params) }),
    run: () => ({ meta: statement.run(...params) }),
  };
};
const DB = {
  prepare: query => ({ bind: (...params) => bind(query, params) }),
  batch(statements) {
    data.exec('BEGIN IMMEDIATE');
    try {
      const result = statements.map(statement => statement.run());
      data.exec('COMMIT');
      return result;
    } catch (error) {
      data.exec('ROLLBACK');
      throw error;
    }
  },
};
const files = {
  '/assets/site.css': 'text/css; charset=utf-8',
  '/assets/site.js': 'application/javascript; charset=utf-8',
  '/assets/forest.webp': 'image/webp',
};
const fetchApp = makeApp(async path => Object.hasOwn(files,path)
  ? { body: await readFile(new URL('../public' + path, import.meta.url)), type: files[path] }
  : null);
const port = Number(process.env.FOREST_PORT || 8787);
const host = process.env.FOREST_HOST || '127.0.0.1';
createServer(async (req, res) => {
  try {
    const origin = process.env.FOREST_ORIGIN || 'http://' + req.headers.host;
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) {
      res.writeHead(400).end();
      return;
    }
    const reqOptions = { method: req.method, headers: req.headers };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (Number(req.headers['content-length']) > 20000) {
        res.writeHead(413).end();
        return;
      }
      reqOptions.body = Readable.toWeb(req);
      reqOptions.duplex = 'half';
    }
    const response = await fetchApp(new Request(origin + req.url, reqOptions), { DB });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (req.method === 'HEAD' || !response.body) res.end();
    else Readable.fromWeb(response.body).pipe(res);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) res.writeHead(500, {'Content-Type':'text/plain; charset=utf-8'});
    res.end('Временная ошибка сервера.');
  }
}).listen(port, host, () => console.log('Лесной портал: http://' + host + ':' + port));
