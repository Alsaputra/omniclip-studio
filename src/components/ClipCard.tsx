import { useState } from "react";
import { Download, Play } from "lucide-react";
import { resolveClipUrl } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { formatDuration } from "../lib/utils";
import type { ClipDetail } from "../lib/types";

export function ClipCard({ clip, index }: { clip: ClipDetail; index: number }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const src = resolveClipUrl(clip.download_url);
  const title = clip.title || clip.title_en || t("job.rank", { rank: clip.rank ?? index + 1 });

  return (
    <article className="clip-card">
      {src && !failed ? (
        <video
          className="clip-video"
          controls
          preload="none"
          src={src}
          poster={clip.thumbnail_url ? resolveClipUrl(clip.thumbnail_url) : undefined}
          onError={() => setFailed(true)}
        >
          <track kind="captions" />
        </video>
      ) : (
        <div
          className="clip-video flex items-center justify-center text-xs text-[var(--muted)]"
          role="img"
          aria-label={t("job.previewUnavailable")}
        >
          <Play size={26} className="opacity-40" aria-hidden />
        </div>
      )}
      <div className="clip-body">
        <h3 className="clip-title">{title}</h3>
        <div className="clip-meta">
          {clip.viral_score != null ? (
            <span className="score">▲ {clip.viral_score}</span>
          ) : null}
          {clip.duration != null ? (
            <span>{formatDuration(clip.duration)}</span>
          ) : null}
          <span>#{clip.rank ?? index + 1}</span>
        </div>
        {src ? (
          <a
            className="btn btn-ghost btn-sm mt-1"
            href={src}
            download={clip.filename || true}
            target="_blank"
            rel="noreferrer"
          >
            <Download size={14} aria-hidden />
            {t("job.download")}
          </a>
        ) : null}
      </div>
    </article>
  );
}
