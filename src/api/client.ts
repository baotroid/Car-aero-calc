/**
 * Клиент защищённого API.
 *
 * В клиентском коде нет ни паролей, ни секретов, ни логики проверки прав:
 * только запросы к серверу. При недоступном API приложение продолжает работать
 * на локальном справочнике (см. api/presets.ts).
 */

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const API_BASE = (RAW_BASE ? RAW_BASE.replace(/\/$/, '') : '/api').replace(/\/api$/, '') + '/api';

export const apiConfig = {
  base: API_BASE,
  external: Boolean(RAW_BASE),
};

export interface ApiErrorShape {
  status: number;
  message: string;
}

export class ApiError extends Error implements ApiErrorShape {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface AdminSession {
  user: { username: string; role: 'admin' | 'viewer' };
  csrfToken: string;
  expiresAt: string;
}

export interface AdminArchitecture {
  title: string;
  intro: string;
  points: string[];
}

export interface ModelRecord {
  id: string;
  brand: string;
  model: string;
  year: number;
  bodyType: string;
  cd: number | null;
  cdSource: 'manufacturer' | 'estimate';
  frontalAreaM2: number | null;
  widthM: number;
  heightM: number;
  massKg: number;
  clearanceM: number;
  powertrain: 'ice' | 'ev' | 'hybrid';
  fuel: 'petrol' | 'diesel' | 'lpg';
  powerKw: number;
  drivetrainEff: number;
  engineEff: number;
  evEff: number;
  verified: boolean;
  imageUrl: string | null;
  updatedAt: string;
}

let csrfToken: string | null = null;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      method,
      headers,
      credentials: 'include',
      mode: 'cors',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Сервер API недоступен');
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : `Ошибка запроса (${response.status})`;
    throw new ApiError(response.status, message);
  }

  return payload as T;
}

export const api = {
  /**
   * Проверка живости API. На статическом хостинге с SPA-fallback (Cloudflare Pages
   * `_redirects`) запрос `/api/health` вернёт 200 с index.html вместо JSON — такой
   * ответ не считается живым API, иначе админка и «API доступен» были бы одинаково лживыми.
   */
  health: async () => {
    const payload = await request<{ status?: unknown; time?: unknown }>('/health');
    if (!payload || payload.status !== 'ok') throw new ApiError(503, 'Сервер API недоступен');
    return payload as { status: string; time: string };
  },

  login: async (username: string, password: string) => {
    const session = await request<AdminSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    csrfToken = session.csrfToken;
    return session;
  },

  logout: async () => {
    await request<void>('/auth/logout', { method: 'POST' });
    csrfToken = null;
  },

  me: async () => {
    const session = await request<AdminSession>('/auth/me');
    csrfToken = session.csrfToken;
    return session;
  },

  searchModels: (query: string, limit = 10) =>
    request<{ items: ModelRecord[] }>(`/models/search?q=${encodeURIComponent(query)}&limit=${limit}`),

  architecture: (language: string, signal: AbortSignal) =>
    request<AdminArchitecture>(`/admin/architecture?lang=${encodeURIComponent(language)}`, { signal }),

  listModels: () => request<{ items: ModelRecord[] }>('/admin/models'),

  createModel: (payload: Partial<ModelRecord>) =>
    request<ModelRecord>('/admin/models', { method: 'POST', body: JSON.stringify(payload) }),

  updateModel: (id: string, payload: Partial<ModelRecord>) =>
    request<ModelRecord>(`/admin/models/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteModel: (id: string) =>
    request<void>(`/admin/models/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  verifyModel: (id: string, verified: boolean) =>
    request<ModelRecord>(`/admin/models/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ verified }),
    }),

  exportModels: () => request<{ meta: unknown; cars: ModelRecord[] }>('/admin/export'),

  importModels: (payload: { cars: unknown[]; mode?: 'merge' | 'replace' }) =>
    request<{ imported: number; total: number }>('/admin/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
