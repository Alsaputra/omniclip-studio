import { useI18n } from "../lib/i18n";
import { isActive } from "../lib/utils";
import type { JobStatus } from "../lib/types";

export function StatusBadge({ status }: { status: JobStatus }) {
  const { t } = useI18n();
  const live = isActive(status);
  return (
    <span
      className={`badge badge-${status}${live ? " badge-live" : ""}`}
      title={t(`status.${status}`)}
    >
      <span className="dot" aria-hidden />
      {t(`status.${status}`)}
    </span>
  );
}
