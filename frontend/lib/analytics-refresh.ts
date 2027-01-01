import { type CallAnalyticsSummary, decodeCallAnalyticsSummary } from './call-analytics';

export function createAnalyticsRefresh(
  setSummary: (summary: CallAnalyticsSummary) => void,
  setStatus: (status: 'live' | 'unavailable') => void
) {
  let current: AbortController | undefined;

  async function refresh() {
    current?.abort();
    current = new AbortController();
    const request = current;
    const { signal } = request;
    try {
      const response = await fetch('/api/analytics', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Analytics request failed');
      const data = await response.json();
      if (signal.aborted) return;
      setSummary(decodeCallAnalyticsSummary(data));
      setStatus('live');
    } catch {
      if (!signal.aborted) setStatus('unavailable');
    } finally {
      if (current === request) current = undefined;
    }
  }

  async function poll() {
    if (!current) await refresh();
  }

  function cancel() {
    current?.abort();
    current = undefined;
  }

  return { refresh, poll, cancel };
}
