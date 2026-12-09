/**
 * OmniClip Studio — API client
 *
 * Satu-satunya modul yang berbicara dengan backend FastAPI
 * (OpenSource Clipping). Kontrak endpoint mengikuti `docs/studio/api.js`
 * versi upstream; jangan ubah bentuk request/response tanpa menyesuaikan
 * backend.
 */

import type {
  ClipDetail,
  CreateJobPayload,
  Job,
  JobList,
  Settings,
  StreamEvent,
  UpdateSettingsPayload,
} from "./types";

const BACKEND_KEY = "omniclip.backend_url";
const TUNNEL_HEADERS: Record<string, string> = {
  "ngrok-skip-browser-warning": "true",
};

/* ------------------------------------------------------------------ */
/* Backend URL storage                                                */
/* ------------------------------------------------------------------ */

export function getBackendUrl(): string {
  try {
    return (localStorage.getItem(BACKEND_KEY) ?? "").replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function setBackendUrl(value: string): string {
  const normalized = normalizeBackendUrl(value);
  localStorage.setItem(BACKEND_KEY, normalized);
  return normalized;
}

export function clearBackendUrl(): void {
  localStorage.removeItem(BACKEND_KEY);
}

export function isConfigured(): boolean {
  return getBackendUrl().length > 0;
}

export function normalizeBackendUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new ApiError("URL backend tidak valid.", 0, "invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError("URL backend harus memakai http:// atau https://.", 0, "invalid_url");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new ApiError(
      "URL backend tidak boleh memuat kredensial, query, atau hash.",
      0,
      "invalid_url",
    );
  }
  // Keep pathname (mount points are possible), strip trailing slashes.
  return url.toString().replace(/\/+$/, "");
}

/* ------------------------------------------------------------------ */
/* Errors                                                             */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 0, code = "api_error") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readDetail(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") return data.detail;
    if (Array.isArray(data?.detail)) {
      return data.detail
        .map((item: { msg?: string }) => item?.msg ?? "")
        .filter(Boolean)
        .join("; ");
    }
    if (typeof data?.message === "string") return data.message;
  } catch {
    /* ignore */
  }
  return `Permintaan gagal (HTTP ${response.status}).`;
}

/* ------------------------------------------------------------------ */
/* Core request                                                       */
/* ------------------------------------------------------------------ */

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  raw?: BodyInit;
}

async function requestAt<T>(
  base: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, headers = {}, timeoutMs = 30_000, raw } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...TUNNEL_HEADERS,
    ...headers,
  };

  let payload: BodyInit | undefined;
  if (raw !== undefined) {
    payload = raw;
  } else if (body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: finalHeaders,
      body: payload,
      signal: controller.signal,
      redirect: "error",
    });

    if (!response.ok) {
      const detail = await readDetail(response);
      throw new ApiError(detail, response.status, statusCode(response.status));
    }

    if (response.status === 204) return undefined as T;

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return (await response.json()) as T;
    }
    return (await response.text()) as unknown as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error)?.name === "AbortError") {
      throw new ApiError("Permintaan melewati batas waktu.", 0, "timeout");
    }
    if ((error as Error)?.name === "TypeError") {
      throw new ApiError(
        "Tidak bisa menghubungi backend. Periksa URL tunnel dan koneksi.",
        0,
        "network",
      );
    }
    throw new ApiError((error as Error)?.message ?? "Kesalahan tidak dikenal.", 0, "unknown");
  } finally {
    clearTimeout(timer);
  }
}

function statusCode(code: number): string {
  if (code === 400) return "bad_request";
  if (code === 401 || code === 403) return "unauthorized";
  if (code === 404) return "not_found";
  if (code === 409) return "conflict";
  if (code === 503) return "not_ready";
  return "http_" + code;
}

function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const base = getBackendUrl();
  if (!base) {
    return Promise.reject(
      new ApiError("Backend belum dikonfigurasi.", 0, "not_configured"),
    );
  }
  return requestAt<T>(base, path, options);
}

/* ------------------------------------------------------------------ */
/* Health & readiness                                                 */
/* ------------------------------------------------------------------ */

export interface ProbeResult {
  online: boolean;
  ready: boolean | null;
  legacy: boolean;
}

export async function probe(base?: string): Promise<ProbeResult> {
  const target = base ? normalizeBackendUrl(base) : getBackendUrl();
  if (!target) throw new ApiError("Backend belum dikonfigurasi.", 0, "not_configured");

  const health = await requestAt<{ status?: string }>(target, "/api/health", {
    timeoutMs: 15_000,
  });
  if (health?.status && health.status !== "ok") {
    throw new ApiError("Backend merespons tetapi tidak sehat.", 0, "unhealthy");
  }

  try {
    const readiness = await requestAt<{ ready?: boolean }>(target, "/api/ready", {
      timeoutMs: 25_000,
    });
    if (readiness?.ready !== true) {
      throw new ApiError("Renderer backend belum siap dipakai.", 503, "not_ready");
    }
    return { online: true, ready: true, legacy: false };
  } catch (error) {
    if (error instanceof ApiError) {
      // Backend lama tidak punya /api/ready.
      if (error.status === 404) return { online: true, ready: null, legacy: true };
      if (error.status === 503) throw error;
    }
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Jobs                                                               */
/* ------------------------------------------------------------------ */

export function listJobs(): Promise<JobList> {
  return request<JobList>("/api/jobs");
}

export function getJob(id: string): Promise<Job> {
  return request<Job>(`/api/jobs/${encodeURIComponent(id)}`);
}

export function createJob(payload: CreateJobPayload): Promise<Job> {
  return request<Job>("/api/jobs", { method: "POST", body: payload });
}

export interface DeleteJobResult {
  message: string;
  id: string;
  cancel_requested?: boolean;
}

export function deleteJob(id: string): Promise<DeleteJobResult> {
  return request<DeleteJobResult>(`/api/jobs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function cancelJob(id: string): Promise<DeleteJobResult> {
  return deleteJob(id);
}

/** Resolve a clip download URL against the configured backend. */
export function resolveClipUrl(downloadUrl: string): string {
  if (!downloadUrl) return "";
  if (/^https?:\/\//i.test(downloadUrl)) return downloadUrl;
  if (downloadUrl.startsWith("/api/")) return `${getBackendUrl()}${downloadUrl}`;
  return downloadUrl;
}

/* ------------------------------------------------------------------ */
/* SSE stream                                                         */
/* ------------------------------------------------------------------ */

export interface JobStream {
  close: () => void;
}

export function streamJob(
  id: string,
  onEvent: (event: StreamEvent) => void,
  onError?: (error: Error) => void,
): JobStream {
  const base = getBackendUrl();
  let closed = false;
  let controller: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const TERMINAL = new Set(["completed", "failed", "cancelled", "deleted"]);

  async function connect(): Promise<void> {
    if (closed || !base) return;
    controller = new AbortController();

    try {
      const response = await fetch(
        `${base}/api/jobs/${encodeURIComponent(id)}/status`,
        {
          headers: { Accept: "text/event-stream", ...TUNNEL_HEADERS },
          signal: controller.signal,
        },
      );

      if (!response.ok || !response.body) {
        throw new ApiError(`SSE gagal (HTTP ${response.status}).`, response.status, "sse");
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        throw new ApiError("Respons bukan event stream.", 0, "sse");
      }

      attempt = 0;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let split: RegExpExecArray | null;
        const separator = /\r?\n\r?\n/;
        while ((split = separator.exec(buffer))) {
          const frame = buffer.slice(0, split.index);
          buffer = buffer.slice(split.index + split[0].length);

          const data = frame
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).replace(/^ /, ""))
            .join("\n");

          if (!data) continue;

          try {
            const event = JSON.parse(data) as StreamEvent;
            onEvent(event);
            if (TERMINAL.has(event.type)) {
              close();
              return;
            }
          } catch {
            /* skip malformed frame */
          }
        }
      }

      if (!closed) scheduleRetry();
    } catch (error) {
      if (closed || (error as Error)?.name === "AbortError") return;
      onError?.(error as Error);
      scheduleRetry();
    }
  }

  function scheduleRetry(): void {
    if (closed) return;
    attempt += 1;
    if (attempt > 6) {
      onError?.(new Error("Koneksi realtime berhenti. Memakai polling."));
      return;
    }
    const delay = Math.min(1000 * 2 ** (attempt - 1), 15_000);
    retryTimer = setTimeout(() => void connect(), delay);
  }

  function close(): void {
    closed = true;
    controller?.abort();
    controller = null;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  }

  void connect();
  return { close };
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

export function getSettings(): Promise<Settings> {
  return request<Settings>("/api/settings");
}

export function updateSettings(payload: UpdateSettingsPayload): Promise<Settings> {
  return request<Settings>("/api/settings", { method: "PUT", body: payload });
}

export function uploadYoutubeCookies(file: File): Promise<unknown> {
  return request("/api/settings/youtube-cookies", {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream" },
    raw: file,
    timeoutMs: 60_000,
  });
}

export function removeYoutubeCookies(): Promise<unknown> {
  return request("/api/settings/youtube-cookies", { method: "DELETE" });
}

/* ------------------------------------------------------------------ */
/* Server control                                                     */
/* ------------------------------------------------------------------ */

export function shutdownServer(): Promise<{ status: string; message: string }> {
  return request("/api/shutdown", { method: "POST", timeoutMs: 10_000 });
}

/* ------------------------------------------------------------------ */
/* Clip helpers                                                       */
/* ------------------------------------------------------------------ */

export function clipTitle(clip: ClipDetail, fallbackRank: number): string {
  return clip.title || clip.title_en || `Klip #${clip.rank ?? fallbackRank}`;
}
