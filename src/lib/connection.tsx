import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as api from "./api";
import type { ConnectionStatus } from "./types";

interface ConnectionValue {
  baseUrl: string;
  status: ConnectionStatus;
  ready: boolean | null;
  legacy: boolean;
  error: string | null;
  connect: (url: string) => Promise<void>;
  disconnect: () => void;
  recheck: () => Promise<void>;
  isConfigured: boolean;
}

const ConnectionContext = createContext<ConnectionValue | null>(null);

export function ConnectionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [baseUrl, setBaseUrl] = useState<string>(() => api.getBackendUrl());
  const [status, setStatus] = useState<ConnectionStatus>(() =>
    api.getBackendUrl() ? "checking" : "offline",
  );
  const [ready, setReady] = useState<boolean | null>(null);
  const [legacy, setLegacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const recheck = useCallback(async () => {
    const current = api.getBackendUrl();
    setBaseUrl(current);
    if (!current) {
      setStatus("offline");
      setReady(null);
      setError(null);
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus("checking");
    setError(null);
    try {
      const result = await api.probe(current);
      setStatus("online");
      setReady(result.ready);
      setLegacy(result.legacy);
      setError(null);
      void queryClient.invalidateQueries();
    } catch (err) {
      const apiError = err as api.ApiError;
      setReady(null);
      if (apiError.code === "not_ready") {
        setStatus("not_ready");
        setError(apiError.message);
      } else {
        setStatus("offline");
        setError(apiError.message);
      }
    } finally {
      inFlight.current = false;
    }
  }, [queryClient]);

  const connect = useCallback(
    async (url: string) => {
      // Probe dulu baru simpan: kalau gagal, koneksi lama tidak ikut rusak.
      const normalized = api.normalizeBackendUrl(url);
      try {
        const result = await api.probe(normalized);
        api.setBackendUrl(normalized);
        setBaseUrl(normalized);
        setStatus("online");
        setReady(result.ready);
        setLegacy(result.legacy);
        setError(null);
        void queryClient.invalidateQueries();
      } catch (err) {
        throw err;
      }
    },
    [queryClient],
  );

  const disconnect = useCallback(() => {
    api.clearBackendUrl();
    setBaseUrl("");
    setStatus("offline");
    setReady(null);
    setLegacy(false);
    setError(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    void recheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<ConnectionValue>(
    () => ({
      baseUrl,
      status,
      ready,
      legacy,
      error,
      connect,
      disconnect,
      recheck,
      isConfigured: Boolean(baseUrl),
    }),
    [baseUrl, status, ready, legacy, error, connect, disconnect, recheck],
  );

  return (
    <ConnectionContext.Provider value={value}>{children}</ConnectionContext.Provider>
  );
}

export function useConnection(): ConnectionValue {
  const ctx = useContext(ConnectionContext);
  if (!ctx) throw new Error("useConnection must be used inside ConnectionProvider");
  return ctx;
}
