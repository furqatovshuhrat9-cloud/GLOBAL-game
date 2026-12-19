// Lightweight API client using in-memory Bearer token (no localStorage token leakage)
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export async function apiRequest<T = unknown>(
  url: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Server xatosi (${res.status})`);
  }
  return data;
}

export async function openRealtimeStream(
  handlers: Record<string, (payload: unknown) => void>
): Promise<() => void> {
  let ticket = '';
  if (sessionToken) {
    try {
      const resp = await apiRequest<{ ticket: string }>('/api/stream-ticket', {
        method: 'POST',
      });
      ticket = resp.ticket;
    } catch {
      ticket = '';
    }
  }
  const url = ticket ? `/api/stream?ticket=${encodeURIComponent(ticket)}` : '/api/stream';
  const source = new EventSource(url);
  for (const [event, fn] of Object.entries(handlers)) {
    source.addEventListener(event, (e) => {
      try {
        const parsed = JSON.parse((e as MessageEvent).data);
        fn(parsed);
      } catch {
        fn({});
      }
    });
  }
  return () => {
    source.close();
  };
}
