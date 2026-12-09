import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Cookie,
  Cpu,
  KeyRound,
  Power,
  Save,
  Server,
  SlidersHorizontal,
  Upload,
  WifiOff,
} from "lucide-react";
import * as api from "../lib/api";
import { useConnection } from "../lib/connection";
import { useI18n } from "../lib/i18n";
import { errorText } from "../lib/errors";
import { useToast } from "../components/Toast";
import { Field } from "../components/Field";
import type {
  AIProvider,
  AspectRatio,
  FontStyle,
  Settings as SettingsModel,
  UpdateSettingsPayload,
  WhisperDevice,
} from "../lib/types";

const RATIOS: AspectRatio[] = ["9:16", "16:9", "1:1", "3:4", "4:5"];
const FONTS: FontStyle[] = ["DEFAULT", "STORYTELLER", "HORMOZI", "CINEMATIC"];
const PROVIDERS: AIProvider[] = ["gemini", "nvidia", "vllm"];
const DEVICES: WhisperDevice[] = ["auto", "cuda", "cpu"];

function KeyField({
  id,
  label,
  isSet,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  isSet: boolean;
  value: string;
  onChange: (value: string) => void;
  hint: string;
}) {
  const { t } = useI18n();
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      optionalLabel={t("common.optional")}
    >
      <div className="flex items-center gap-2">
        <input
          id={id}
          className="input mono"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder={isSet ? "••••••••••••" : "—"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className={isSet ? "badge badge-completed" : "badge badge-queued"}>
          {isSet ? t("settings.keySet") : t("settings.keyMissing")}
        </span>
      </div>
    </Field>
  );
}

export function Settings() {
  const { t } = useI18n();
  const { isConfigured, status, baseUrl, legacy } = useConnection();
  const { push } = useToast();
  const queryClient = useQueryClient();

  const [keys, setKeys] = useState({
    google_api_key: "",
    pexels_api_key: "",
    hf_token: "",
    nvidia_api_key: "",
  });
  const [defaults, setDefaults] = useState<{
    default_clips: string;
    default_ratio: AspectRatio;
    default_font_style: FontStyle;
    default_whisper_model: string;
    default_whisper_device: WhisperDevice;
    default_ai_provider: AIProvider;
  }>({
    default_clips: "",
    default_ratio: "9:16",
    default_font_style: "DEFAULT",
    default_whisper_model: "",
    default_whisper_device: "auto",
    default_ai_provider: "gemini",
  });
  const [hydrated, setHydrated] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: api.getSettings,
    enabled: isConfigured && status === "online",
    retry: 1,
  });

  const settings: SettingsModel | undefined = settingsQuery.data;

  useEffect(() => {
    if (!settings || hydrated) return;
    setDefaults({
      default_clips: settings.default_clips != null ? String(settings.default_clips) : "",
      default_ratio: (settings.default_ratio ?? "9:16") as AspectRatio,
      default_font_style: (settings.default_font_style ?? "DEFAULT") as FontStyle,
      default_whisper_model: settings.default_whisper_model ?? "",
      default_whisper_device: (settings.default_whisper_device ?? "auto") as WhisperDevice,
      default_ai_provider: (settings.default_ai_provider ?? "gemini") as AIProvider,
    });
    setHydrated(true);
  }, [settings, hydrated]);

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateSettingsPayload) => api.updateSettings(payload),
    onSuccess: (next) => {
      queryClient.setQueryData(["settings"], next);
      push(t("settings.saved"), "success");
      setKeys({ google_api_key: "", pexels_api_key: "", hf_token: "", nvidia_api_key: "" });
    },
    onError: (error) => push(errorText(error, t) || t("settings.saveFailed"), "error"),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => api.uploadYoutubeCookies(file),
    onSuccess: () => {
      push(t("settings.cookiesUploaded"), "success");
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (error) => push(errorText(error, t), "error"),
  });

  const removeMutation = useMutation({
    mutationFn: api.removeYoutubeCookies,
    onSuccess: () => {
      push(t("settings.cookiesRemoved"), "success");
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (error) => push(errorText(error, t), "error"),
  });

  const shutdownMutation = useMutation({
    mutationFn: api.shutdownServer,
    onSuccess: () => push(t("settings.shutdownRequested"), "success"),
    onError: (error) => push(errorText(error, t), "error"),
  });

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const payload: UpdateSettingsPayload = {};
    if (keys.google_api_key.trim()) payload.google_api_key = keys.google_api_key.trim();
    if (keys.pexels_api_key.trim()) payload.pexels_api_key = keys.pexels_api_key.trim();
    if (keys.hf_token.trim()) payload.hf_token = keys.hf_token.trim();
    if (keys.nvidia_api_key.trim()) payload.nvidia_api_key = keys.nvidia_api_key.trim();

    const clips = Number(defaults.default_clips);
    if (defaults.default_clips.trim() && Number.isFinite(clips) && clips >= 1) {
      payload.default_clips = Math.round(clips);
    }
    payload.default_ratio = defaults.default_ratio;
    payload.default_font_style = defaults.default_font_style;
    payload.default_whisper_device = defaults.default_whisper_device;
    payload.default_ai_provider = defaults.default_ai_provider;
    if (defaults.default_whisper_model.trim()) {
      payload.default_whisper_model = defaults.default_whisper_model.trim();
    }

    saveMutation.mutate(payload);
  }

  function handleCookieFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) uploadMutation.mutate(file);
    event.target.value = "";
  }

  if (!isConfigured) {
    return (
      <>
        <div className="page-head">
          <div>
            <p className="page-eyebrow">
              <SlidersHorizontal size={12} aria-hidden /> {t("settings.eyebrow")}
            </p>
            <h1 className="page-title">{t("settings.title")}</h1>
          </div>
        </div>
        <div className="alert alert-warn">
          <WifiOff size={18} className="flex-none" aria-hidden />
          <span>{t("settings.notConnected")}</span>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="page-eyebrow">
            <SlidersHorizontal size={12} aria-hidden /> {t("settings.eyebrow")}
          </p>
          <h1 className="page-title">{t("settings.title")}</h1>
          <p className="page-sub">{t("settings.subtitle")}</p>
        </div>
      </div>

      {settingsQuery.isLoading ? (
        <>
          <div className="skeleton h-52" />
          <div className="skeleton h-52" />
        </>
      ) : settingsQuery.isError ? (
        <div className="alert alert-error">
          <WifiOff size={18} className="flex-none" aria-hidden />
          <span>{t("settings.loadFailed")}</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-[22px]">
          <section className="panel tick">
            <div className="panel-head">
              <div className="flex items-center gap-2">
                <KeyRound size={15} className="text-[var(--accent)]" aria-hidden />
                <h2 className="panel-title">{t("settings.keys")}</h2>
              </div>
              <span className="hint">{t("settings.keyHint")}</span>
            </div>
            <div className="panel-pad form-grid">
              <KeyField
                id="key-google"
                label={t("settings.googleKey")}
                isSet={Boolean(settings?.google_api_key_set)}
                value={keys.google_api_key}
                onChange={(value) => setKeys((prev) => ({ ...prev, google_api_key: value }))}
                hint={t("settings.keyHint")}
              />
              <KeyField
                id="key-pexels"
                label={t("settings.pexelsKey")}
                isSet={Boolean(settings?.pexels_api_key_set)}
                value={keys.pexels_api_key}
                onChange={(value) => setKeys((prev) => ({ ...prev, pexels_api_key: value }))}
                hint={t("settings.keyHint")}
              />
              <KeyField
                id="key-hf"
                label={t("settings.hfToken")}
                isSet={Boolean(settings?.hf_token_set)}
                value={keys.hf_token}
                onChange={(value) => setKeys((prev) => ({ ...prev, hf_token: value }))}
                hint={t("settings.keyHint")}
              />
              <KeyField
                id="key-nvidia"
                label={t("settings.nvidiaKey")}
                isSet={Boolean(settings?.nvidia_api_key_set)}
                value={keys.nvidia_api_key}
                onChange={(value) => setKeys((prev) => ({ ...prev, nvidia_api_key: value }))}
                hint={t("settings.keyHint")}
              />
            </div>
          </section>

          <section className="panel tick">
            <div className="panel-head">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={15} className="text-[var(--accent)]" aria-hidden />
                <h2 className="panel-title">{t("settings.defaults")}</h2>
              </div>
            </div>
            <div className="panel-pad form-grid">
              <Field label={t("settings.defaultClips")} htmlFor="default-clips">
                <input
                  id="default-clips"
                  className="input mono"
                  type="number"
                  min={1}
                  max={30}
                  value={defaults.default_clips}
                  onChange={(event) =>
                    setDefaults((prev) => ({ ...prev, default_clips: event.target.value }))
                  }
                />
              </Field>
              <Field label={t("settings.defaultRatio")} htmlFor="default-ratio">
                <select
                  id="default-ratio"
                  className="select"
                  value={defaults.default_ratio}
                  onChange={(event) =>
                    setDefaults((prev) => ({
                      ...prev,
                      default_ratio: event.target.value as AspectRatio,
                    }))
                  }
                >
                  {RATIOS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("settings.defaultFont")} htmlFor="default-font">
                <select
                  id="default-font"
                  className="select"
                  value={defaults.default_font_style}
                  onChange={(event) =>
                    setDefaults((prev) => ({
                      ...prev,
                      default_font_style: event.target.value as FontStyle,
                    }))
                  }
                >
                  {FONTS.map((value) => (
                    <option key={value} value={value}>
                      {t(`font.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("settings.defaultWhisper")} htmlFor="default-whisper">
                <input
                  id="default-whisper"
                  className="input mono"
                  placeholder="small"
                  value={defaults.default_whisper_model}
                  onChange={(event) =>
                    setDefaults((prev) => ({ ...prev, default_whisper_model: event.target.value }))
                  }
                />
              </Field>
              <Field label={t("settings.defaultDevice")} htmlFor="default-device">
                <select
                  id="default-device"
                  className="select"
                  value={defaults.default_whisper_device}
                  onChange={(event) =>
                    setDefaults((prev) => ({
                      ...prev,
                      default_whisper_device: event.target.value as WhisperDevice,
                    }))
                  }
                >
                  {DEVICES.map((value) => (
                    <option key={value} value={value}>
                      {t(`device.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("settings.defaultAi")} htmlFor="default-ai">
                <select
                  id="default-ai"
                  className="select"
                  value={defaults.default_ai_provider}
                  onChange={(event) =>
                    setDefaults((prev) => ({
                      ...prev,
                      default_ai_provider: event.target.value as AIProvider,
                    }))
                  }
                >
                  {PROVIDERS.map((value) => (
                    <option key={value} value={value}>
                      {t(`provider.${value}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="flex justify-end border-t border-[var(--border)] px-5 py-4">
              <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>
                <Save size={16} aria-hidden />
                {saveMutation.isPending ? t("common.saving") : t("common.save")}
              </button>
            </div>
          </section>
        </form>
      )}

      <section className="panel tick">
        <div className="panel-head">
          <div className="flex items-center gap-2">
            <Cookie size={15} className="text-[var(--accent-2)]" aria-hidden />
            <h2 className="panel-title">{t("settings.cookies")}</h2>
          </div>
          <span
            className={
              settings?.youtube_cookies_set ? "badge badge-completed" : "badge badge-queued"
            }
          >
            {settings?.youtube_cookies_set ? t("settings.cookiesSet") : t("settings.cookiesMissing")}
          </span>
        </div>
        <div className="panel-pad flex flex-col gap-4">
          <p className="hint">{t("settings.cookiesHelp")}</p>
          <div className="flex flex-wrap gap-2">
            <label className="btn btn-ghost btn-sm cursor-pointer">
              <Upload size={14} aria-hidden />
              {uploadMutation.isPending ? t("common.loading") : t("settings.cookiesUpload")}
              <input
                type="file"
                accept=".txt,text/plain"
                className="hidden"
                onChange={handleCookieFile}
                disabled={uploadMutation.isPending}
              />
            </label>
            {settings?.youtube_cookies_set ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => removeMutation.mutate()}
                disabled={removeMutation.isPending}
              >
                {t("settings.cookiesRemove")}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="panel tick">
        <div className="panel-head">
          <div className="flex items-center gap-2">
            <Cpu size={15} className="text-[var(--accent)]" aria-hidden />
            <h2 className="panel-title">{t("settings.system")}</h2>
          </div>
        </div>
        <div className="panel-pad grid gap-x-8 md:grid-cols-2">
          <div className="kv">
            <span className="kv-key">{t("settings.gpu")}</span>
            <span className="kv-val">
              {settings?.gpu_available ? t("settings.available") : t("settings.unavailable")}
            </span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.whisper")}</span>
            <span className="kv-val">{settings?.default_whisper_model || "—"}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.ai")}</span>
            <span className="kv-val">
              {settings?.default_ai_provider ? t(`provider.${settings.default_ai_provider}`) : "—"}
            </span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.ratio")}</span>
            <span className="kv-val">{settings?.default_ratio || "—"}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.vllmModel")}</span>
            <span className="kv-val">{settings?.vllm_model || "—"}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.vllmTokens")}</span>
            <span className="kv-val">{settings?.local_max_tokens ?? "—"}</span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.backend")}</span>
            <span className="kv-val" title={baseUrl}>
              {baseUrl}
              {legacy ? t("connection.legacy") : ""}
            </span>
          </div>
          <div className="kv">
            <span className="kv-key">{t("settings.status")}</span>
            <span className="kv-val">
              {t(`connection.${status === "online" ? "connected" : "offline"}`)}
            </span>
          </div>
        </div>
      </section>

      <section className="panel tick">
        <div className="panel-head">
          <div className="flex items-center gap-2">
            <Server size={15} className="text-[var(--destructive)]" aria-hidden />
            <h2 className="panel-title">{t("settings.dangerZone")}</h2>
          </div>
        </div>
        <div className="panel-pad flex flex-wrap items-center justify-between gap-4">
          <p className="hint max-w-[52ch]">{t("settings.shutdownHint")}</p>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm(t("settings.shutdownConfirm"))) shutdownMutation.mutate();
            }}
            disabled={shutdownMutation.isPending}
          >
            <Power size={15} aria-hidden />
            {t("settings.shutdown")}
          </button>
        </div>
      </section>
    </>
  );
}
