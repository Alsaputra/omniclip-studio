import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link2, Plug, Unplug, X } from "lucide-react";
import { useConnection } from "../lib/connection";
import { useI18n } from "../lib/i18n";
import { ApiError } from "../lib/api";
import { errorText } from "../lib/errors";
import { useToast } from "./Toast";

interface ConnectDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ConnectDialog({ open, onClose }: ConnectDialogProps) {
  const { t } = useI18n();
  const { baseUrl, connect, disconnect } = useConnection();
  const { push } = useToast();
  const [value, setValue] = useState(baseUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    setValue(baseUrl);
    setError(null);
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      clearTimeout(timer);
      returnFocusRef.current?.focus?.();
    };
  }, [open, baseUrl]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const nodes = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => node.offsetParent !== null || node === document.activeElement);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmed = value.trim();
    if (!trimmed) {
      setError(t("connection.invalidUrl"));
      return;
    }
    setBusy(true);
    try {
      await connect(trimmed);
      push(t("connection.success"), "success");
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === "not_ready") {
        setError(t("connection.notReadyHelp"));
      } else {
        setError(errorText(err, t));
      }
    } finally {
      setBusy(false);
    }
  }

  function handleDisconnect() {
    disconnect();
    setValue("");
    setError(null);
    onClose();
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="connect-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="dialog-head">
              <div>
                <p className="page-eyebrow mb-2">
                  <Plug size={12} aria-hidden /> {t("connection.current")}
                </p>
                <h2 id="connect-title" className="dialog-title">
                  {t("connection.title")}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={onClose}
                aria-label={t("common.close")}
              >
                <X size={16} />
              </button>
            </div>
            <form className="dialog-body" onSubmit={handleSubmit}>
              <p className="hint">{t("connection.help")}</p>
              <div className="field">
                <label className="label" htmlFor="connect-url">
                  {t("connection.url")}
                </label>
                <input
                  ref={inputRef}
                  id="connect-url"
                  className="input mono"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t("connection.urlPlaceholder")}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  aria-invalid={error ? "true" : undefined}
                  aria-describedby={error ? "connect-error" : undefined}
                />
                {error ? (
                  <p id="connect-error" className="field-error" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
                  <Link2 size={16} aria-hidden />
                  {busy ? t("connection.testing") : t("connection.test")}
                </button>
                {baseUrl ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDisconnect}
                    disabled={busy}
                  >
                    <Unplug size={16} aria-hidden />
                    {t("connection.disconnect")}
                  </button>
                ) : null}
              </div>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
