import { useContext } from "react";

import { AppContext } from "@/context/AppContext";
import { TRANSLATIONS } from "@/constants/i18n";

/**
 * Returns the translation strings for the current language (ar | en).
 * Falls back to Arabic when called outside AppProvider.
 */
export function useTranslations() {
  const ctx = useContext(AppContext);
  const lang = ctx?.language ?? "ar";
  return TRANSLATIONS[lang];
}
