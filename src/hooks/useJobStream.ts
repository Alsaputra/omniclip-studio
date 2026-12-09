import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as api from "../lib/api";
import { isTerminal } from "../lib/utils";
import type { Job } from "../lib/types";

export interface JobStreamState {
  connected: boolean;
  degraded: boolean;
}

/**
 * Subscribes to `/api/jobs/{id}/status` for a live job and keeps the
 * corresponding React Query cache entry fresh. Falls back to polling
 * when the stream cannot be established.
 */
export function useJobStream(job: Job | undefined): JobStreamState {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const streamRef = useRef<api.JobStream | null>(null);

  const jobId = job?.id;
  const shouldStream = Boolean(jobId) && Boolean(job) && !isTerminal(job!.status);

  useEffect(() => {
    if (!jobId || !shouldStream) {
      setConnected(false);
      return undefined;
    }

    let active = true;

    const stream = api.streamJob(
      jobId,
      (event) => {
        if (!active) return;
        if (event.type === "deleted") {
          queryClient.invalidateQueries({ queryKey: ["jobs"] });
          return;
        }
        setConnected(true);
        setDegraded(false);
        queryClient.setQueryData<Job>(["job", jobId], (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: event.status ?? prev.status,
            progress: event.progress ?? prev.progress,
            error: event.error ?? prev.error,
            cancel_requested: event.cancel_requested ?? prev.cancel_requested,
            clips: event.clips ?? prev.clips,
            updated_at: new Date().toISOString(),
          };
        });
        if (event.type === "completed" || event.type === "failed" || event.type === "cancelled") {
          void queryClient.invalidateQueries({ queryKey: ["job", jobId] });
          void queryClient.invalidateQueries({ queryKey: ["jobs"] });
        }
      },
      () => {
        if (active) {
          setConnected(false);
          setDegraded(true);
        }
      },
    );

    streamRef.current = stream;
    setConnected(true);

    return () => {
      active = false;
      stream.close();
      streamRef.current = null;
    };
  }, [jobId, shouldStream, queryClient]);

  // Polling fallback while degraded or when the stream is not active.
  useEffect(() => {
    if (!jobId || !shouldStream) return undefined;
    const interval = window.setInterval(
      () => {
        void queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      },
      degraded || !connected ? 4000 : 15000,
    );
    return () => window.clearInterval(interval);
  }, [jobId, shouldStream, degraded, connected, queryClient]);

  return { connected, degraded };
}
