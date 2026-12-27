import { todayIso } from "./format";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public issues?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onAuthLost: (() => void) | null = null;

export const setAccessToken = (t: string | null): void => {
  accessToken = t;
};
export const getAccessToken = (): string | null => accessToken;
export const setAuthLostHandler = (fn: (() => void) | null): void => {
  onAuthLost = fn;
};

const parseError = async (res: Response): Promise<ApiError> => {
  try {
    const body = await res.json();
    return new ApiError(res.status, body?.error?.message ?? res.statusText, body?.error?.code, body?.error?.issues);
  } catch {
    return new ApiError(res.status, res.statusText || "Request failed");
  }
};

export const refreshSession = async (): Promise<{ ok: boolean; data?: { accessToken: string; user: unknown } }> => {
  const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
  if (!res.ok) return { ok: false };
  const data = await res.json();
  accessToken = data.accessToken;
  return { ok: true, data };
};

const refreshOnce = (): Promise<boolean> => {
  if (!refreshing) {
    refreshing = refreshSession()
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

interface Options {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null | string[]>;
  signal?: AbortSignal;
}

const buildUrl = (path: string, query?: Options["query"]): string => {
  if (!query) return `/api${path}`;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    p.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const qs = p.toString();
  return `/api${path}${qs ? `?${qs}` : ""}`;
};

export const api = async <T>(path: string, opts: Options = {}): Promise<T> => {
  const run = async (): Promise<Response> =>
    fetch(buildUrl(path, opts.query), {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      credentials: "include",
      signal: opts.signal,
      headers: {
        "X-Local-Date": todayIso(),
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  let res: Response;
  try {
    res = await run();
  } catch {
    throw new ApiError(0, "Network error", "network");
  }
  if (res.status === 401 && accessToken) {
    const ok = await refreshOnce();
    if (ok) res = await run();
    else {
      accessToken = null;
      onAuthLost?.();
    }
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
};
