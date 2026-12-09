import { useI18n } from "../lib/i18n";
import type { Job } from "../lib/types";

const STEPS = [
  "download",
  "transcribe",
  "analyze",
  "metadata",
  "render",
  "done",
] as const;

export function ProgressPanel({ job }: { job: Job }) {
  const { t } = useI18n();
  const percent = Math.max(0, Math.min(100, job.progress?.percent ?? 0));
  const currentStep = job.progress?.step ?? "";
  const currentIdx = STEPS.indexOf(currentStep as (typeof STEPS)[number]);

  return (
    <section className="panel panel-pad tick" aria-label={t("job.progress")}>
      <div className="progress-head">
        <div>
          <p className="section-title">{t("job.progress")}</p>
          <p className="mt-1 text-sm text-[var(--text-dim)]">
            {job.progress?.message || t("common.loading")}
          </p>
        </div>
        <span className="progress-pct" aria-hidden>
          {Math.round(percent)}%
        </span>
      </div>
      <div
        className="progress-track mt-4"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-label={t("job.progress")}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
      <div className="stepper">
        {STEPS.map((step, index) => {
          let stateClass = "";
          if (currentIdx >= 0) {
            if (index < currentIdx) stateClass = "done";
            else if (index === currentIdx) stateClass = "active";
          }
          return (
            <div key={step} className={`step ${stateClass}`}>
              <span className="step-dot" aria-hidden />
              {t(`step.${step}`)}
            </div>
          );
        })}
      </div>
    </section>
  );
}
