import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Clapperboard,
  Cpu,
  Layers,
  Play,
  Sliders,
  Sparkles,
  Wand2,
} from "lucide-react";
import * as api from "../lib/api";
import { useConnection } from "../lib/connection";
import { useI18n } from "../lib/i18n";
import { errorText } from "../lib/errors";
import { useToast } from "../components/Toast";
import { Field } from "../components/Field";
import { Toggle } from "../components/Toggle";
import type {
  AIProvider,
  AspectRatio,
  CreateJobPayload,
  FontStyle,
  SourcePlatform,
  WhisperDevice,
} from "../lib/types";

const SOURCES: SourcePlatform[] = ["youtube", "tiktok", "instagram", "gdrive"];
const RATIOS: AspectRatio[] = ["9:16", "16:9", "1:1", "3:4", "4:5"];
const FONTS: FontStyle[] = ["DEFAULT", "STORYTELLER", "HORMOZI", "CINEMATIC"];
const PROVIDERS: AIProvider[] = ["gemini", "nvidia", "vllm"];
const DEVICES: WhisperDevice[] = ["auto", "cuda", "cpu"];
const WHISPER_MODELS = [
  "tiny",
  "base",
  "small",
  "medium",
  "large-v2",
  "large-v3",
  "distil-large-v3",
];

const FEATURES = [
  "use_broll",
  "use_hook_glitch",
  "use_auto_bgm",
  "use_karaoke_effect",
  "hook_v2",
  "silence_trim",
  "use_dlp_subs",
  "no_subs",
  "load_gemini_json",
] as const;

type FeatureKey = (typeof FEATURES)[number];

const MODEL_RE = /^[A-Za-z0-9._:/@+-]{1,256}$/;

function isHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Tebak platform dari host URL supaya user tidak perlu mengganti manual. */
function detectSource(raw: string): SourcePlatform | null {
  let host = "";
  try {
    host = new URL(raw.trim()).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host) return null;
  if (host.includes("youtube") || host.includes("youtu.be")) return "youtube";
  if (host.includes("tiktok")) return "tiktok";
  if (host.includes("instagram") || host === "instagr.am") return "instagram";
  if (host.includes("drive.google") || host.includes("docs.google")) return "gdrive";
  return null;
}

export function NewJob() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { push } = useToast();
  const { isConfigured, status, ready } = useConnection();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"url" | "reuse">("url");
  const [url, setUrl] = useState("");
  const [reuseId, setReuseId] = useState("");
  const [source, setSource] = useState<SourcePlatform>("youtube");
  const [clips, setClips] = useState(5);
  const [ratio, setRatio] = useState<AspectRatio>("9:16");
  const [font, setFont] = useState<FontStyle>("DEFAULT");
  const [provider, setProvider] = useState<AIProvider>("gemini");
  const [whisperModel, setWhisperModel] = useState("small");
  const [device, setDevice] = useState<WhisperDevice>("auto");
  const [vllmModel, setVllmModel] = useState("");
  const [vllmTokens, setVllmTokens] = useState("");
  const [features, setFeatures] = useState<Record<FeatureKey, boolean>>({
    use_broll: false,
    use_hook_glitch: true,
    use_auto_bgm: false,
    use_karaoke_effect: true,
    hook_v2: false,
    silence_trim: true,
    use_dlp_subs: false,
    no_subs: false,
    load_gemini_json: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const blocked = !isConfigured || status !== "online" || ready === false;

  const mutation = useMutation({
    mutationFn: (payload: CreateJobPayload) => api.createJob(payload),
    onSuccess: (job) => {
      push(t("new.success"), "success");
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      navigate(`/job/${job.id}`);
    },
    onError: (error) => push(errorText(error, t), "error"),
  });

  function toggleFeature(key: FeatureKey, value: boolean) {
    setFeatures((prev) => ({ ...prev, [key]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (mode === "url" && !url.trim()) next.url = t("new.urlRequired");
    else if (mode === "url" && !isHttpUrl(url)) next.url = t("new.urlInvalid");
    if (mode === "reuse" && !reuseId.trim()) next.reuseId = t("new.idRequired");
    if (vllmModel.trim() && !MODEL_RE.test(vllmModel.trim())) {
      next.vllmModel = t("new.invalidModel");
    }
    if (vllmTokens.trim()) {
      const parsed = Number(vllmTokens);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 131072) {
        next.vllmTokens = t("new.invalidTokens");
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked) {
      push(t("new.notConnected"), "warn");
      return;
    }
    if (!validate()) return;

    const payload: CreateJobPayload = {
      source: (mode === "url" ? detectSource(url) : null) ?? source,
      clips: Math.min(30, Math.max(1, Math.round(clips) || 1)),
      ratio,
      font_style: font,
      whisper_model: whisperModel,
      whisper_device: device,
      ai_provider: provider,
      ...features,
    };

    if (device === "cpu") payload.whisper_compute_type = "int8";
    if (mode === "url") payload.url = url.trim();
    else payload.reuse_job_id = reuseId.trim();

    if (provider === "vllm") {
      if (vllmModel.trim()) payload.vllm_model = vllmModel.trim();
      if (vllmTokens.trim()) payload.local_max_tokens = Number(vllmTokens);
    }

    mutation.mutate(payload);
  }

  const connectionBanner = useMemo(() => {
    if (!isConfigured) return t("dash.connectionRequired");
    if (status === "not_ready" || ready === false) return t("connection.notReadyHelp");
    if (status !== "online") return t("connection.failed");
    return null;
  }, [isConfigured, status, ready, t]);

  return (
    <>
      <div className="page-head">
        <div>
          <p className="page-eyebrow">
            <Clapperboard size={12} aria-hidden /> {t("new.eyebrow")}
          </p>
          <h1 className="page-title">{t("new.title")}</h1>
          <p className="page-sub">{t("new.subtitle")}</p>
        </div>
      </div>

      {connectionBanner ? (
        <div className="alert alert-warn">
          <AlertTriangle size={18} className="flex-none" aria-hidden />
          <span>{connectionBanner}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-[22px]" noValidate>
        <section className="panel tick">
          <div className="panel-head">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-[var(--accent)]" aria-hidden />
              <h2 className="panel-title">{t("new.sourceMode")}</h2>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                className={mode === "url" ? "btn btn-sm btn-primary" : "btn btn-sm btn-ghost"}
                onClick={() => setMode("url")}
                aria-pressed={mode === "url"}
              >
                {t("new.modeUrl")}
              </button>
              <button
                type="button"
                className={mode === "reuse" ? "btn btn-sm btn-primary" : "btn btn-sm btn-ghost"}
                onClick={() => setMode("reuse")}
                aria-pressed={mode === "reuse"}
              >
                {t("new.modeReuse")}
              </button>
            </div>
          </div>
          <div className="panel-pad">
            {mode === "url" ? (
              <Field
                label={t("new.url")}
                htmlFor="job-url"
                required
                error={errors.url}
                hint={t("new.source") + ": " + t(`source.${source}`)}
              >
                <input
                  id="job-url"
                  className="input mono"
                  type="url"
                  inputMode="url"
                  placeholder={t("new.urlPlaceholder")}
                  value={url}
                  onChange={(event) => {
                    const next = event.target.value;
                    setUrl(next);
                    const detected = detectSource(next);
                    if (detected) setSource(detected);
                  }}
                  aria-invalid={errors.url ? "true" : undefined}
                />
              </Field>
            ) : (
              <Field
                label={t("new.reuseId")}
                htmlFor="job-reuse"
                required
                error={errors.reuseId}
                hint={t("new.reuseHint")}
              >
                <input
                  id="job-reuse"
                  className="input mono"
                  placeholder={t("new.reusePlaceholder")}
                  value={reuseId}
                  onChange={(event) => setReuseId(event.target.value)}
                  aria-invalid={errors.reuseId ? "true" : undefined}
                />
              </Field>
            )}
          </div>
        </section>

        <section className="panel tick">
          <div className="panel-head">
            <div className="flex items-center gap-2">
              <Sliders size={15} className="text-[var(--accent)]" aria-hidden />
              <h2 className="panel-title">{t("new.advanced")}</h2>
            </div>
          </div>
          <div className="panel-pad">
            <div className="form-grid">
              <Field label={t("new.source")} htmlFor="job-source">
                <select
                  id="job-source"
                  className="select"
                  value={source}
                  onChange={(event) => setSource(event.target.value as SourcePlatform)}
                >
                  {SOURCES.map((value) => (
                    <option key={value} value={value}>
                      {t(`source.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("new.clips")} htmlFor="job-clips">
                <input
                  id="job-clips"
                  className="input mono"
                  type="number"
                  min={1}
                  max={30}
                  value={clips}
                  onChange={(event) => setClips(Number(event.target.value))}
                />
              </Field>

              <Field label={t("new.ratio")} htmlFor="job-ratio">
                <select
                  id="job-ratio"
                  className="select"
                  value={ratio}
                  onChange={(event) => setRatio(event.target.value as AspectRatio)}
                >
                  {RATIOS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("new.font")} htmlFor="job-font">
                <select
                  id="job-font"
                  className="select"
                  value={font}
                  onChange={(event) => setFont(event.target.value as FontStyle)}
                >
                  {FONTS.map((value) => (
                    <option key={value} value={value}>
                      {t(`font.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("new.ai")} htmlFor="job-ai" hint={t("new.aiHint")}>
                <select
                  id="job-ai"
                  className="select"
                  value={provider}
                  onChange={(event) => setProvider(event.target.value as AIProvider)}
                >
                  {PROVIDERS.map((value) => (
                    <option key={value} value={value}>
                      {t(`provider.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("new.device")} htmlFor="job-device">
                <select
                  id="job-device"
                  className="select"
                  value={device}
                  onChange={(event) => setDevice(event.target.value as WhisperDevice)}
                >
                  {DEVICES.map((value) => (
                    <option key={value} value={value}>
                      {t(`device.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("new.whisperModel")} htmlFor="job-whisper">
                <select
                  id="job-whisper"
                  className="select"
                  value={whisperModel}
                  onChange={(event) => setWhisperModel(event.target.value)}
                >
                  {WHISPER_MODELS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>

              {provider === "vllm" ? (
                <>
                  <Field
                    label={t("new.vllmModel")}
                    htmlFor="job-vllm-model"
                    error={errors.vllmModel}
                    hint={t("new.vllmModelHint")}
                    optionalLabel={t("common.optional")}
                  >
                    <input
                      id="job-vllm-model"
                      className="input mono"
                      placeholder="Qwen/Qwen2.5-14B-Instruct"
                      value={vllmModel}
                      onChange={(event) => setVllmModel(event.target.value)}
                      aria-invalid={errors.vllmModel ? "true" : undefined}
                    />
                  </Field>
                  <Field
                    label={t("new.vllmTokens")}
                    htmlFor="job-vllm-tokens"
                    error={errors.vllmTokens}
                    hint={t("new.vllmTokensHint")}
                    optionalLabel={t("common.optional")}
                  >
                    <input
                      id="job-vllm-tokens"
                      className="input mono"
                      type="number"
                      min={1}
                      max={131072}
                      value={vllmTokens}
                      onChange={(event) => setVllmTokens(event.target.value)}
                      aria-invalid={errors.vllmTokens ? "true" : undefined}
                    />
                  </Field>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <section className="panel tick">
          <div className="panel-head">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-[var(--accent-2)]" aria-hidden />
              <h2 className="panel-title">{t("new.features")}</h2>
            </div>
            <span className="badge badge-queued">
              {Object.values(features).filter(Boolean).length}/{FEATURES.length}
            </span>
          </div>
          <div className="panel-pad grid gap-x-10 md:grid-cols-2">
            {FEATURES.map((key) => (
              <Toggle
                key={key}
                id={`feature-${key}`}
                checked={features[key]}
                onChange={(value) => toggleFeature(key, value)}
                label={t(`feature.${key}.label`)}
                description={t(`feature.${key}.desc`)}
              />
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="mono flex items-center gap-2 text-[11px] text-[var(--muted)]">
            <Cpu size={12} aria-hidden />
            {t(`provider.${provider}`)} · {whisperModel} · {ratio}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate("/")}
              disabled={mutation.isPending}
            >
              {t("common.cancel")}
            </button>
            <button type="submit" className="btn btn-primary" disabled={blocked || mutation.isPending}>
              {mutation.isPending ? (
                <Wand2 size={16} className="animate-pulse" aria-hidden />
              ) : (
                <Play size={16} aria-hidden />
              )}
              {mutation.isPending ? t("new.submitting") : t("new.submit")}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
