import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { healthSchema } from '../shared/health.ts';
import { createApp } from './app.ts';

let webRoot: string;

beforeAll(() => {
  webRoot = mkdtempSync(join(tmpdir(), 'todo-web-'));
  writeFileSync(join(webRoot, 'index.html'), '<title>To-dos</title>');
  mkdirSync(join(webRoot, 'assets'));
  writeFileSync(join(webRoot, 'assets', 'app-1a2b.js'), '');
});

afterAll(() => rmSync(webRoot, { recursive: true }));

const build = (logError = vi.fn()) => createApp({ webRoot, logError });

const cacheControl = async (path: string) =>
  (await build().request(path)).headers.get('cache-control');

describe('app', () => {
  it('reports health and forbids caching', async () => {
    const response = await build().request('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(healthSchema.parse(await response.json())).toEqual({ status: 'ok' });
  });

  it('answers unknown API paths with JSON instead of the web page', async () => {
    const response = await build().request('/api/unknown');
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
  });

  it('hides the push probe unless it is switched on', async () => {
    expect((await build().request('/api/probe/push')).status).toBe(404);
  });

  it('serves the web page for client routes but not for missing files', async () => {
    const page = await build().request('/heute');
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('To-dos');
    expect((await build().request('/assets/missing.js')).status).toBe(404);
  });

  it('lets browsers keep hashed files only', async () => {
    expect(await cacheControl('/assets/app-1a2b.js')).toContain('immutable');
    expect(await cacheControl('/assets/missing.js')).toBe('no-cache');
    expect(await cacheControl('/')).toBe('no-cache');
    expect(await cacheControl('/heute')).toBe('no-cache');
  });

  it('does not serve files outside the web root', async () => {
    const response = await build().request('/..%2f..%2fpackage.json');
    expect(await response.text()).not.toContain('dependencies');
  });

  it('sets security headers', async () => {
    const { headers } = await build().request('/');
    expect(headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('hides error details from the client and logs them with an id', async () => {
    const logError = vi.fn();
    const app = build(logError);
    // Registered before the first request; the catch-all page route only handles GET.
    app.post('/boom', () => {
      throw new Error('secret detail');
    });
    const response = await app.request('/boom', { method: 'POST' });
    const body = await response.text();
    expect(response.status).toBe(500);
    expect(body).not.toContain('secret detail');
    expect(body).toContain(logError.mock.calls[0]?.[0]);
  });
});
