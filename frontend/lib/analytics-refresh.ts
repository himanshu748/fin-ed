import { type CallAnalyticsSummary, decodeCallAnalyticsSummary } from './call-analytics';

export function createAnalyticsRefresh(
  setSummary: (summary: CallAnalyticsSummary) => void,
  setStatus: (status: 'live' | 'unavailable') => void
) {
  let current: AbortController | undefined;

  async function refresh() {
    current?.abort();
    current = new AbortController();
    const { signal } = current;
    try {
      const response = await fetch('/api/analytics', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Analytics request failed');
      const data = await response.json();
      if (signal.aborted) return;
      setSummary(decodeCallAnalyticsSummary(data));
      setStatus('live');
    } catch {
      if (!signal.aborted) setStatus('unavailable');
    }
  }

  return { refresh, cancel: () => current?.abort() };
}
