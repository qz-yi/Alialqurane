import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const PREFETCH_KEY = "quran_prefetch_v1";
const TOTAL = 114;

export interface QuranPrefetchState {
  isDone: boolean;
  isDownloading: boolean;
  progress: number;
  total: number;
  startDownload: () => void;
}

export function useQuranPrefetch(): QuranPrefetchState {
  const [isDone, setIsDone] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [shouldStart, setShouldStart] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PREFETCH_KEY).then((val) => {
      if (val === "done") {
        setIsDone(true);
      } else {
        setIsDone(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!shouldStart || isDownloading) return;
    let cancelled = false;
    setIsDownloading(true);
    setProgress(0);

    (async () => {
      for (let i = 1; i <= TOTAL; i++) {
        if (cancelled) break;
        const key = `quran_surah_v2_${i}`;
        try {
          const cached = await AsyncStorage.getItem(key);
          if (!cached) {
            const res = await fetch(`https://api.alquran.cloud/v1/surah/${i}`);
            if (res.ok) {
              const json = await res.json();
              await AsyncStorage.setItem(key, JSON.stringify(json.data));
            }
          }
        } catch {}
        if (!cancelled) setProgress(i);
      }
      if (!cancelled) {
        await AsyncStorage.setItem(PREFETCH_KEY, "done");
        setIsDone(true);
        setIsDownloading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [shouldStart]);

  return {
    isDone,
    isDownloading,
    progress,
    total: TOTAL,
    startDownload: () => setShouldStart(true),
  };
}
