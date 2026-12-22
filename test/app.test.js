'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, slugify } = require('../src/app');

describe('slugify', () => {
  test('lowercases and joins words with dashes', () => {
    assert.equal(slugify('Hello DevOps World'), 'hello-devops-world');
  });

  test('strips symbols and edge dashes', () => {
    assert.equal(slugify('  CI/CD rocks!  '), 'ci-cd-rocks');
  });
});

describe('HTTP API', () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createServer();
    await new Promise((resolve) => server.listen(0, resolve)); // port 0 = any free port
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => server.close());

  test('GET /health returns ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  test('GET /slugify converts text', async () => {
    const res = await fetch(`${baseUrl}/slugify?text=Build%20Test%20Ship`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { slug: 'build-test-ship' });
  });

  test('GET /slugify without text returns 400', async () => {
    const res = await fetch(`${baseUrl}/slugify`);
    assert.equal(res.status, 400);
  });

  test('unknown route returns 404', async () => {
    const res = await fetch(`${baseUrl}/nope`);
    assert.equal(res.status, 404);
  });
});
