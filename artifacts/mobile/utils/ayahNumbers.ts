import { SURAHS } from "@/constants/surahs";

/**
 * Convert a surah-local ayah number to the global Quran ayah number (1-6236).
 * Used to build audio CDN URLs from cdn.islamic.network.
 */
export function getGlobalAyahNumber(surahId: number, ayahInSurah: number): number {
  const offset = SURAHS.slice(0, surahId - 1).reduce(
    (sum, s) => sum + s.versesCount,
    0
  );
  return offset + ayahInSurah;
}
