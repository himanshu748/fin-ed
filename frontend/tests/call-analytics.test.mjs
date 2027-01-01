import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
require.extensions['.ts'] = (module, filename) => {
  const source = readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  }).outputText;
  module._compile(output, filename);
};

const { decodeCallAnalyticsSummary } = require('../lib/call-analytics.ts');
const frontendRoot = join(import.meta.dirname, '..');

function validSummary(overrides = {}) {
  return {
    version: 2,
    success_definition: 'The learner completed one verified financial learning action.',
    totals: {
      total_calls: 2,
      successful_calls: 1,
      failed_calls: 1,
      success_rate_percent: 50,
      total_duration_seconds: 51,
      fined_talk_seconds: 20,
      taxed_talk_seconds: 12,
      handoff_count: 2,
    },
    recent_calls: [
      {
        call_id: 'CALL-A1B2-C3D4-E5F6-0123-4567-89AB',
        started_at: '2026-08-13T04:30:00+00:00',
        duration_seconds: 42,
        channel: 'browser',
        outcome: 'successful',
        detail: 'market_quote_delivered',
        fined_talk_seconds: 20,
        taxed_talk_seconds: 12,
        handoff_count: 2,
      },
    ],
    ...overrides,
  };
}

test('decodes real aggregate call data with strict count invariants', () => {
  const summary = decodeCallAnalyticsSummary(validSummary());

  assert.equal(summary.totals.total_calls, 2);
  assert.equal(summary.totals.successful_calls, 1);
  assert.equal(summary.totals.total_duration_seconds, 51);
  assert.equal(summary.totals.fined_talk_seconds, 20);
  assert.equal(summary.totals.taxed_talk_seconds, 12);
  assert.equal(summary.totals.handoff_count, 2);
  assert.equal(summary.recent_calls[0].channel, 'browser');
  assert.throws(() =>
    decodeCallAnalyticsSummary(
      validSummary({
        totals: {
          total_calls: 9,
          successful_calls: 1,
          failed_calls: 1,
          success_rate_percent: 50,
          total_duration_seconds: 51,
          fined_talk_seconds: 20,
          taxed_talk_seconds: 12,
          handoff_count: 2,
        },
      })
    )
  );
});

test('rejects caller identifiers, transcripts and arbitrary outcome details', () => {
  for (const unsafe of [
    { ...validSummary(), phone_number: '+919876543210' },
    { ...validSummary(), transcript: 'my OTP is 123456' },
    { ...validSummary(), audio: 'encoded-call-audio' },
    { ...validSummary(), identity: 'learner-secret' },
    { ...validSummary(), voice_provider: 'Murf' },
    {
      ...validSummary(),
      recent_calls: [{ ...validSummary().recent_calls[0], caller_id: 'learner-secret' }],
    },
    {
      ...validSummary(),
      recent_calls: [{ ...validSummary().recent_calls[0], detail: 'OTP 123456' }],
    },
    {
      ...validSummary(),
      recent_calls: [
        { ...validSummary().recent_calls[0], outcome: 'failed', detail: 'market_quote_delivered' },
      ],
    },
  ]) {
    assert.throws(() => decodeCallAnalyticsSummary(unsafe));
  }
});

test('rejects malformed or impossible speaking measurements', () => {
  const call = validSummary().recent_calls[0];
  const totals = validSummary().totals;
  for (const unsafe of [
    { ...validSummary(), version: 1 },
    { ...validSummary(), totals: { ...totals, fined_talk_seconds: -1 } },
    { ...validSummary(), totals: { ...totals, taxed_talk_seconds: 1.5 } },
    { ...validSummary(), totals: { ...totals, handoff_count: -1 } },
    {
      ...validSummary(),
      totals: { ...totals, fined_talk_seconds: 40, taxed_talk_seconds: 14 },
    },
    {
      ...validSummary(),
      recent_calls: [{ ...call, fined_talk_seconds: -1 }],
    },
    {
      ...validSummary(),
      recent_calls: [{ ...call, taxed_talk_seconds: 1.5 }],
    },
    {
      ...validSummary(),
      recent_calls: [{ ...call, handoff_count: -1 }],
    },
    {
      ...validSummary(),
      recent_calls: [{ ...call, fined_talk_seconds: 30, taxed_talk_seconds: 14 }],
    },
  ]) {
    assert.throws(() => decodeCallAnalyticsSummary(unsafe));
  }
});

test('rejects recent rows that exceed aggregate counts or measurements', () => {
  const totals = validSummary().totals;
  for (const contradictoryTotals of [
    {
      ...totals,
      total_calls: 0,
      successful_calls: 0,
      failed_calls: 0,
      success_rate_percent: 0,
    },
    { ...totals, total_duration_seconds: 41 },
    { ...totals, fined_talk_seconds: 19 },
    { ...totals, taxed_talk_seconds: 11 },
    { ...totals, handoff_count: 1 },
  ]) {
    assert.throws(() => decodeCallAnalyticsSummary(validSummary({ totals: contradictoryTotals })));
  }
});

test('rejects a recent verified tax success when aggregate successful calls is zero', () => {
  const call = validSummary().recent_calls[0];
  assert.throws(() =>
    decodeCallAnalyticsSummary(
      validSummary({
        totals: {
          ...validSummary().totals,
          total_calls: 1,
          successful_calls: 0,
          failed_calls: 1,
          success_rate_percent: 0,
        },
        recent_calls: [{ ...call, detail: 'tax_rule_delivered' }],
      })
    )
  );
});

test('rejects a recent failed row when aggregate failed calls is zero', () => {
  const call = validSummary().recent_calls[0];
  assert.throws(() =>
    decodeCallAnalyticsSummary(
      validSummary({
        totals: {
          ...validSummary().totals,
          total_calls: 1,
          successful_calls: 1,
          failed_calls: 0,
          success_rate_percent: 100,
        },
        recent_calls: [{ ...call, outcome: 'failed', detail: 'incomplete' }],
      })
    )
  );
});

test('accepts twenty recent rows when aggregate measurements include older calls', () => {
  const recentCalls = Array.from({ length: 20 }, (_, index) => ({
    ...validSummary().recent_calls[0],
    call_id: `CALL-A1B2-C3D4-E5F6-0123-4567-${index.toString(16).toUpperCase().padStart(4, '0')}`,
  }));
  const summary = decodeCallAnalyticsSummary(
    validSummary({
      totals: {
        total_calls: 25,
        successful_calls: 21,
        failed_calls: 4,
        success_rate_percent: 84,
        total_duration_seconds: 900,
        fined_talk_seconds: 500,
        taxed_talk_seconds: 300,
        handoff_count: 50,
      },
      recent_calls: recentCalls,
    })
  );

  assert.equal(summary.recent_calls.length, 20);
  assert.equal(summary.totals.total_calls, 25);
});

test('analytics route and responsive dashboard expose the Day 8 contract', () => {
  const route = readFileSync(join(frontendRoot, 'app/api/analytics/route.ts'), 'utf8');
  const page = readFileSync(join(frontendRoot, 'app/analytics/page.tsx'), 'utf8');
  const dashboard = readFileSync(
    join(frontendRoot, 'components/analytics/call-analytics-dashboard.tsx'),
    'utf8'
  );
  const nav = readFileSync(join(frontendRoot, 'components/app/site-nav.tsx'), 'utf8');

  assert.match(route, /public-summary\.json/);
  assert.match(route, /no-store/);
  for (const label of [
    'Total calls',
    'Total duration',
    'FinEd speaking',
    'TaxEd speaking',
    'Handoffs',
    'Successful calls',
    'Failed calls',
    'Success rate',
  ]) {
    assert.ok(dashboard.includes(label), `missing metric: ${label}`);
  }
  assert.match(dashboard, /setInterval/);
  assert.match(dashboard, /Recent calls/);
  assert.match(dashboard, /No phone numbers, participant identities or transcripts/);
  assert.match(dashboard, /import Link from ['"]next\/link['"]/);
  assert.match(dashboard, /<Link\s+href="\/"[^>]*>[\s\S]*?Back to FinEd Saathi\s*<\/Link>/);
  assert.match(page, /CallAnalyticsDashboard/);
  assert.match(nav, /href:\s*['"]\/analytics['"]/);
});

const { createAnalyticsRefresh } = require('../lib/analytics-refresh.ts');

function controlledRefresh(t) {
  const requests = [];
  const updates = [];
  t.mock.method(globalThis, 'fetch', (_url, { signal }) => {
    const request = Promise.withResolvers();
    requests.push({ ...request, signal });
    return request.promise;
  });
  const controls = createAnalyticsRefresh(
    (summary) => updates.push(summary.success_definition),
    (status) => updates.push(status)
  );
  return { ...controls, requests, updates };
}

test('a late response body and an older failure cannot overwrite the latest snapshot', async (t) => {
  const { refresh, requests, updates } = controlledRefresh(t);
  const first = refresh();
  const body = Promise.withResolvers();
  const reading = Promise.withResolvers();
  requests[0].resolve({
    ok: true,
    json: () => {
      reading.resolve();
      return body.promise;
    },
  });
  await reading.promise;
  const second = refresh();
  const latest = refresh();
  requests[2].resolve(Response.json(validSummary({ success_definition: 'Newer snapshot' })));
  await latest;
  assert.deepEqual(updates, ['Newer snapshot', 'live']);

  body.resolve(validSummary({ success_definition: 'Older snapshot' }));
  requests[1].reject(new Error('Old request failed'));
  await Promise.all([first, second]);
  assert.deepEqual(updates, ['Newer snapshot', 'live']);
});

test('current failure preserves the previous summary and a later refresh recovers', async (t) => {
  const { refresh, requests, updates } = controlledRefresh(t);
  const initial = refresh();
  requests[0].resolve(Response.json(validSummary({ success_definition: 'Initial snapshot' })));
  await initial;
  const failed = refresh();
  requests[1].resolve(new Response(null, { status: 503 }));
  await failed;
  assert.deepEqual(updates, ['Initial snapshot', 'live', 'unavailable']);

  const recovered = refresh();
  requests[2].resolve(Response.json(validSummary({ success_definition: 'Recovered snapshot' })));
  await recovered;
  assert.deepEqual(updates.slice(3), ['Recovered snapshot', 'live']);
});

test('cleanup cancels pending work without publishing updates and allows effect restart', async (t) => {
  const { refresh, cancel, requests, updates } = controlledRefresh(t);
  const pending = refresh();
  cancel();
  assert.equal(requests[0].signal.aborted, true);
  requests[0].resolve(Response.json(validSummary()));
  await pending;
  assert.deepEqual(updates, []);

  const restarted = refresh();
  requests[1].resolve(Response.json(validSummary()));
  await restarted;
  assert.equal(updates.at(-1), 'live');
});

test('automatic polls wait for a slow request and resume after it completes', async (t) => {
  const { refresh, poll, requests, updates } = controlledRefresh(t);
  const first = refresh();
  const body = Promise.withResolvers();
  const reading = Promise.withResolvers();
  requests[0].resolve({
    ok: true,
    json: () => {
      reading.resolve();
      return body.promise;
    },
  });
  await reading.promise;

  await poll();
  await poll();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].signal.aborted, false);

  body.resolve(validSummary({ success_definition: 'Slow snapshot' }));
  await first;
  assert.deepEqual(updates, ['Slow snapshot', 'live']);

  const next = poll();
  assert.equal(requests.length, 2);
  requests[1].resolve(Response.json(validSummary({ success_definition: 'Next snapshot' })));
  await next;
  assert.deepEqual(updates.slice(2), ['Next snapshot', 'live']);
});

test('manual refresh supersedes a poll without letting an old completion clear the active request', async (t) => {
  const { refresh, poll, requests, updates } = controlledRefresh(t);
  const oldPoll = poll();
  const manual = refresh();
  assert.equal(requests[0].signal.aborted, true);
  requests[0].resolve(Response.json(validSummary()));
  await oldPoll;
  await poll();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].signal.aborted, false);
  requests[1].resolve(Response.json(validSummary({ success_definition: 'Manual snapshot' })));
  await manual;
  assert.deepEqual(updates, ['Manual snapshot', 'live']);
});
