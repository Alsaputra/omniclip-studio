import { ApiError } from "./api";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Terjemahkan error jadi pesan yang mengikuti bahasa UI.
 * Detail dari backend dipakai apa adanya; kode error lokal memakai kamus i18n.
 */
export function errorText(error: unknown, t: Translate): string {
  if (error instanceof ApiError) {
    const key = `error.${error.code}`;
    const translated = t(key);
    if (translated !== key) return translated;
    return error.message || t("error.unknown");
  }
  if (error instanceof Error && error.message) return error.message;
  return t("error.unknown");
}
