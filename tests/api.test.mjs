import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError, apiRequest, buildApiUrl } from '../src/services/api.ts';

test('buildApiUrl normalizes trailing and leading slashes', () => {
  assert.equal(
    buildApiUrl('/health', 'http://localhost:8080/api/'),
    'http://localhost:8080/api/health',
  );
  assert.equal(
    buildApiUrl('belts?category=ADULT', 'http://localhost:8080/api'),
    'http://localhost:8080/api/belts?category=ADULT',
  );
});

test('apiRequest attaches Authorization and X-Academy-Id headers and parses JSON', async () => {
  let capturedUrl = '';
  let capturedHeaders = {};

  const mockFetch = async (input, init) => {
    capturedUrl = String(input);
    capturedHeaders = init?.headers ?? {};
    return new Response(JSON.stringify({ status: 'UP' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const result = await apiRequest(
    '/health',
    { accessToken: 'jwt-token', academyId: 42 },
    mockFetch,
    'http://localhost:8080/api',
  );

  assert.equal(result.status, 'UP');
  assert.equal(capturedUrl, 'http://localhost:8080/api/health');
  assert.equal(capturedHeaders.Authorization, 'Bearer jwt-token');
  assert.equal(capturedHeaders['X-Academy-Id'], '42');
});

test('apiRequest parses RFC 7807 ProblemDetail into ApiError', async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        title: 'Regra de negócio violada',
        status: 422,
        detail: 'Convite expirado.',
      }),
      { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
    );

  await assert.rejects(
    () =>
      apiRequest(
        '/invites/join',
        { method: 'POST', body: { code: 'EXPIRED' } },
        mockFetch,
        'http://localhost:8080/api',
      ),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 422);
      assert.equal(error.message, 'Convite expirado.');
      assert.equal(error.problem?.title, 'Regra de negócio violada');
      return true;
    },
  );
});

test('apiRequest handles network failures gracefully as ApiError(0)', async () => {
  const mockFetch = async () => {
    throw new TypeError('fetch failed');
  };

  await assert.rejects(
    () => apiRequest('/health', {}, mockFetch, 'http://localhost:8080/api'),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 0);
      return true;
    },
  );
});
