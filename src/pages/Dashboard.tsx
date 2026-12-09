import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Cpu, Film, Inbox, Plus, Trash2, Wifi, WifiOff } from "lucide-react";
import * as api from "../lib/api";
import { useConnection } from "../lib/connection";
import { useI18n } from "../lib/i18n";
import { errorText } from "../lib/errors";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";
import { isActive } from "../lib/utils";
import type { Job } from "../lib/types";
import { useState } from "react";

type Filter = "all" | "active" | "done" | "failed";

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      <p className={accent ? "stat-value accent" : "stat-value"}>{value}</p>
      {sub ? <p className="stat-sub">{sub}</p> : null}
    </div>
  );
}

function JobCard({ job, onDelete }: { job: Job; onDelete: (job: Job) => void }) {
  const { t, formatDate } = useI18n();
  const percent = Math.round(job.progress?.percent ?? 0);
  const source = job.url || job.upload_filename || t("common.unknown");

  return (
    <article className="job-card">
      <div className="job-card-top">
        <span className="job-id">#{job.id.slice(0, 8)}</span>
        <StatusBadge status={job.status} />
      </div>
      <p className="job-source" title={source}>
        {source}
      </p>
      <div className="job-meta">
        <span>{formatDate(job.created_at)}</span>
        {job.clips.length > 0 ? <span>{t("job.clipsCount", { count: job.clips.length })}</span> : null}
        {isActive(job.status) ? <span>{percent}%</span> : null}
      </div>
      {isActive(job.status) && percent > 0 ? (
        <div className="progress-track" aria-hidden>
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      <div className="job-actions">
        <Link to={`/job/${job.id}`} className="btn btn-sm btn-open">
          {t("common.open")}
          <ArrowRight size={14} aria-hidden />
        </Link>
        <button
          type="button"
          className="btn btn-sm btn-icon btn-danger"
          onClick={() => onDelete(job)}
          aria-label={t("common.delete")}
          title={t("common.delete")}
        >
          <Trash2 size={14} aria-hidden />
        </button>
      </div>
    </article>
  );
}

export function Dashboard() {
  const { t } = useI18n();
  const { isConfigured, status } = useConnection();
  const { push } = useToast();
  const [filter, setFilter] = useState<Filter>("all");

  const jobsQuery = useQuery({
    queryKey: ["jobs"],
    queryFn: api.listJobs,
    enabled: isConfigured,
    refetchInterval: 6000,
    retry: 1,
  });

  useEffect(() => {
    if (jobsQuery.error) push(t("dash.loadFailed"), "error");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsQuery.error]);

  const jobs = jobsQuery.data?.jobs ?? [];
  const completed = jobs.filter((job) => job.status === "completed").length;
  const totalClips = jobs.reduce((sum, job) => sum + job.clips.length, 0);

  const filtered = jobs.filter((job) => {
    if (filter === "active") return isActive(job.status);
    if (filter === "done") return job.status === "completed";
    if (filter === "failed") return job.status === "failed" || job.status === "cancelled";
    return true;
  });

  async function handleDelete(job: Job) {
    const message = isActive(job.status) ? t("dash.deleteActiveConfirm") : t("dash.deleteConfirm");
    if (!window.confirm(message)) return;
    try {
      const result = await api.deleteJob(job.id);
      push(result.cancel_requested ? t("dash.cancelRequested") : t("dash.deleted"), "success");
      void jobsQuery.refetch();
    } catch (error) {
      push(errorText(error, t), "error");
    }
  }

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: t("dash.filterAll") },
    { key: "active", label: t("dash.filterActive") },
    { key: "done", label: t("dash.filterDone") },
    { key: "failed", label: t("dash.filterFailed") },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <p className="page-eyebrow">
            <Cpu size={12} aria-hidden /> {t("dash.eyebrow")}
          </p>
          <h1 className="page-title">{t("dash.title")}</h1>
          <p className="page-sub">{t("dash.subtitle")}</p>
        </div>
        <Link to="/new" className="btn btn-primary">
          <Plus size={16} aria-hidden />
          {t("dash.newJob")}
        </Link>
      </div>

      {!isConfigured ? (
        <div className="alert alert-warn">
          <WifiOff size={18} className="flex-none" aria-hidden />
          <span>{t("dash.connectionRequired")}</span>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard
          label={t("dash.statTotal")}
          value={jobs.length}
          sub={`${jobs.filter((job) => isActive(job.status)).length} ${t("dash.filterActive").toLowerCase()}`}
        />
        <StatCard label={t("dash.statCompleted")} value={completed} accent />
        <StatCard label={t("dash.statClips")} value={totalClips} />
        <StatCard
          label={t("dash.statSystem")}
          value={status === "online" ? "OK" : "—"}
          sub={status === "online" ? t("dash.statSystemOnline") : t("dash.statSystemOffline")}
          accent={status === "online"}
        />
      </div>

      <section className="panel">
        <div className="panel-head">
          <div className="flex items-center gap-2">
            <Film size={15} className="text-[var(--accent)]" aria-hidden />
            <h2 className="panel-title">{t("dash.jobs")}</h2>
            <span className="badge badge-queued">{jobs.length}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={filter === item.key ? "btn btn-sm btn-primary" : "btn btn-sm btn-ghost"}
                aria-pressed={filter === item.key}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {jobsQuery.isLoading ? (
            <div className="job-grid">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="skeleton h-40" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">
                <Inbox size={24} aria-hidden />
              </div>
              <div>
                <p className="text-[var(--text-dim)]">
                  {jobs.length === 0 ? t("dash.empty") : t("dash.noMatch")}
                </p>
                <p className="mt-1 text-xs">{t("dash.emptyHint")}</p>
              </div>
              <Link to="/new" className="btn btn-primary btn-sm mt-2">
                <Plus size={14} aria-hidden />
                {t("dash.newJob")}
              </Link>
            </div>
          ) : (
            <div className="job-grid">
              {filtered.map((job) => (
                <JobCard key={job.id} job={job} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </div>
      </section>

      <p className="mono text-[11px] text-[var(--muted)]">
        <Wifi size={11} className="mr-1 inline" aria-hidden />
        {jobsQuery.dataUpdatedAt
          ? new Date(jobsQuery.dataUpdatedAt).toLocaleTimeString()
          : "—"}
        {isConfigured ? "" : ` · ${t("connection.offline")}`}
      </p>
    </>
  );
}
