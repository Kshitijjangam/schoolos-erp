const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('schoolos_access_token');
}

export function setStoredSession(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('schoolos_access_token', accessToken);
  if (refreshToken) localStorage.setItem('schoolos_refresh_token', refreshToken);
}

export function clearStoredSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('schoolos_access_token');
  localStorage.removeItem('schoolos_refresh_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (res.status === 204) return null as T;

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const errBody = await res.json().catch(() => ({}));
      msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message || msg;
    } else {
      msg = (await res.text().catch(() => '')) || msg;
    }
    throw new ApiError(msg, res.status);
  }

  if (contentType.includes('text/csv')) {
    return (await res.text()) as unknown as T;
  }
  return res.json();
}
