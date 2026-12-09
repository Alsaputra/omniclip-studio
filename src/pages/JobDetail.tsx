import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  ChevronDown,
  Clipboard,
  Clock,
  Film,
  Radio,
  ScrollText,
  Trash2,
  WifiOff,
} from "lucide-react";
import * as api from "../lib/api";
import { useConnection } from "../lib/connection";
import { useI18n } from "../lib/i18n";
import { errorText } from "../lib/errors";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";
import { ProgressPanel } from "../components/ProgressPanel";
import { ClipCard } from "../components/ClipCard";
import { useJobStream } from "../hooks/useJobStream";
import { formatDuration, hostOf, isActive } from "../lib/utils";

export function JobDetail() {
  const { id = "" } = useParams<{ id: string }>();
  const { t, formatDate } = useI18n();
  const { isConfigured } = useConnection();
  const { push } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [logOpen, setLogOpen] = useState(false);

  const jobQuery = useQuery({
    queryKey: ["job", id],
    queryFn: () => api.getJob(id),
    enabled: isConfigured && Boolean(id),
    refetchInterval: (query) => {
      const job = query.state.data;
      if (!job) return false;
      return isActive(job.status) ? 8000 : false;
    },
    retry: 1,
  });

  const job = jobQuery.data;
  const stream = useJobStream(job);

  const cancelMutation = useMutation({
    mutationFn: () => api.deleteJob(id),
    onSuccess: (result) => {
      push(result.cancel_requested ? t("job.cancelRequested") : t("dash.cancelRequested"), "success");
      void queryClient.invalidateQueries({ queryKey: ["job", id] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (error) => push(errorText(error, t), "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteJob(id),
    onSuccess: () => {
      push(t("dash.deleted"), "success");
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      navigate("/");
    },
    onError: (error) => push(errorText(error, t), "error"),
  });

  function copyId() {
    void navigator.clipboard.writeText(id).then(
      () => push(t("common.copied"), "info"),
      () => undefined,
    );
  }

  if (!isConfigured) {
    return (
      <>
        <div className="page-head">
          <div>
            <p className="page-eyebrow">
              <Film size={12} aria-hidden /> {t("job.eyebrow")}
            </p>
            <h1 className="page-title">{t("dash.connectionRequired")}</h1>
          </div>
        </div>
        <Link to="/" className="btn btn-ghost w-fit">
          <ArrowLeft size={16} aria-hidden />
          {t("common.back")}
        </Link>
      </>
    );
  }

  if (jobQuery.isLoading) {
    return (
      <>
        <div className="skeleton h-24" />
        <div className="skeleton h-44" />
        <div className="skeleton h-64" />
      </>
    );
  }

  if (jobQuery.isError || !job) {
    return (
      <>
        <div className="page-head">
          <div>
            <p className="page-eyebrow">
              <AlertTriangle size={12} aria-hidden /> {t("job.eyebrow")}
            </p>
            <h1 className="page-title">{t("job.notFound")}</h1>
            <p className="page-sub">{t("job.notFoundHint")}</p>
          </div>
        </div>
        <Link to="/" className="btn btn-primary w-fit">
          <ArrowLeft size={16} aria-hidden />
          {t("common.back")}
        </Link>
      </>
    );
  }

  const running = isActive(job.status);
  const terminal = job.status === "completed" || job.status === "failed" || job.status === "cancelled";
  const sourceLabel = job.url
    ? `${hostOf(job.url)}${(() => {
        try {
          const path = new URL(job.url).pathname;
          return path.length > 1 ? path : "";
        } catch {
          return "";
        }
      })()}`
    : job.upload_filename || t("common.unknown");

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/" className="btn btn-ghost btn-sm">
          <ArrowLeft size={14} aria-hidden />
          {t("common.back")}
        </Link>
        <span className="mono text-[11px] uppercase tracking-[0.18em] text-[var(--muted)]">
          {t("job.eyebrow")}
        </span>
        {running ? (
          <span className={`badge ${stream.connected ? "badge-completed" : "badge-queued"} badge-live`}>
            <span className="dot" aria-hidden />
            {t("job.live")}
          </span>
        ) : null}
      </div>

      <div className="page-head">
        <div className="min-w-0">
          <h1 className="page-title break-all">{job.id}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-[var(--muted)]">
            <StatusBadge status={job.status} />
            <span className="mono text-[11px]">{t(`source.${job.source}`)}</span>
            <span className="mono text-[11px]">{formatDate(job.created_at)}</span>
            {job.clips.length > 0 ? (
              <span className="mono text-[11px]">{t("job.clipsCount", { count: job.clips.length })}</span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={copyId}>
            <Clipboard size={14} aria-hidden />
            {t("job.copyId")}
          </button>
          {running ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending || job.cancel_requested}
            >
              <Ban size={14} aria-hidden />
              {job.cancel_requested
                ? t("job.cancelling")
                : cancelMutation.isPending
                  ? t("job.cancelling")
                  : t("job.cancel")}
            </button>
          ) : terminal ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm(t("dash.deleteConfirm"))) deleteMutation.mutate();
              }}
              disabled={deleteMutation.isPending}
            >
              <Trash2 size={14} aria-hidden />
              {t("job.delete")}
            </button>
          ) : null}
        </div>
      </div>

      {stream.degraded && running ? (
        <div className="alert alert-info">
          <WifiOff size={18} className="flex-none" aria-hidden />
          <span>{t("job.liveUnavailable")}</span>
        </div>
      ) : null}

      {job.error ? (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={18} className="flex-none" aria-hidden />
          <div>
            <p className="font-semibold">{t("job.error")}</p>
            <p className="mt-1 whitespace-pre-wrap break-words">{job.error}</p>
          </div>
        </div>
      ) : null}

      <ProgressPanel job={job} />

      <section className="panel tick">
        <div className="panel-head">
          <div className="flex items-center gap-2">
            <Film size={15} className="text-[var(--accent)]" aria-hidden />
            <h2 className="panel-title">{t("job.clips")}</h2>
            <span className="badge badge-queued">{job.clips.length}</span>
          </div>
        </div>
        <div className="p-4">
          {job.clips.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">
                <Film size={24} aria-hidden />
              </div>
              <p>{t("job.noClips")}</p>
            </div>
          ) : (
            <div className="clip-grid">
              {job.clips.map((clip, index) => (
                <ClipCard key={clip.filename || index} clip={clip} index={index} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="panel">
        <button
          type="button"
          className="panel-head w-full text-left"
          onClick={() => setLogOpen((prev) => !prev)}
          aria-expanded={logOpen}
        >
          <div className="flex items-center gap-2">
            <ScrollText size={15} className="text-[var(--accent)]" aria-hidden />
            <span className="panel-title">{t("job.log")}</span>
            <span className="badge badge-queued">{job.log.length}</span>
          </div>
          <ChevronDown
            size={16}
            className={`text-[var(--muted)] transition-transform ${logOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
        {logOpen ? (
          <div className="log-viewer">
            {job.log.length === 0 ? t("job.logEmpty") : job.log.join("\n")}
          </div>
        ) : null}
      </section>

      <section className="panel panel-pad">
        <div className="grid gap-x-8 gap-y-0 md:grid-cols-2">
          <div className="kv">
            <span className="kv-key">{t("job.source")}</span>
            <span className="kv-val" title={sourceLabel}>
              {sourceLabel}
            </span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("job.status")}</span>
            <span className="kv-val">{t(`status.${job.status}`)}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("job.created")}</span>
            <span className="kv-val">{formatDate(job.created_at)}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("job.updated")}</span>
            <span className="kv-val">{formatDate(job.updated_at)}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("job.step")}</span>
            <span className="kv-val">
              {job.progress?.step ? t(`step.${job.progress.step}`) : "—"}
            </span>
          </div>
          <div className="kv">
            <span className="kv-key">
              <Clock size={12} className="mr-1 inline" aria-hidden />
              {t("job.progress")}
            </span>
            <span className="kv-val">{Math.round(job.progress?.percent ?? 0)}%</span>
          </div>
        </div>
        {job.clips.length > 0 ? (
          <p className="mono mt-3 flex items-center gap-2 text-[11px] text-[var(--muted)]">
            <Radio size={11} aria-hidden />
            {t("job.clipsCount", { count: job.clips.length })} ·{" "}
            {formatDuration(
              job.clips.reduce((sum, clip) => sum + (clip.duration ?? 0), 0),
            )}
          </p>
        ) : null}
      </section>
    </>
  );
}
