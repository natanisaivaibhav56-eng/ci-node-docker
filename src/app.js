'use strict';

const http = require('node:http');

const VERSION = process.env.APP_VERSION || 'dev';

// Pure function: easy to unit test.
function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok' });
    }
    if (req.method === 'GET' && url.pathname === '/version') {
      return sendJson(res, 200, { version: VERSION });
    }
    if (req.method === 'GET' && url.pathname === '/slugify') {
      const text = url.searchParams.get('text');
      if (!text) {
        return sendJson(res, 400, { error: "query param 'text' is required" });
      }
      return sendJson(res, 200, { slug: slugify(text) });
    }
    return sendJson(res, 404, { error: 'not found' });
  });
}

module.exports = { createServer, slugify };
