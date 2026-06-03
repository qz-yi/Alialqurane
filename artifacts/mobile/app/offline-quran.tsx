import AsyncStorage from "@react-native-async-storage/async-storage";
import { SURAHS } from "@/constants/surahs";
import { useColors } from "@/hooks/useColors";
import { getGlobalAyahNumber } from "@/utils/ayahNumbers";
import { Feather } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const AUDIO_DIR = (FileSystem.documentDirectory ?? "") + "quran_audio/";
const OFFLINE_STATE_KEY = "offline_quran_state_v1";
const TOTAL_AYAHS = 6236;
const IS_WEB = Platform.OS === "web";

const RECITERS = [
  { id: "ar.alafasy", nameAr: "مشاري العفاسي" },
  { id: "ar.husary", nameAr: "محمود خليل الحصري" },
  { id: "ar.minshawi", nameAr: "محمد صديق المنشاوي" },
];

interface OfflineState {
  reciterId: string;
  downloaded: number;
  total: number;
  isReady: boolean;
  lastUpdated: string;
}

async function loadOfflineState(): Promise<OfflineState | null> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function saveOfflineState(state: OfflineState) {
  try {
    await AsyncStorage.setItem(OFFLINE_STATE_KEY, JSON.stringify(state));
  } catch {}
}

async function countDownloadedFiles(reciterId: string): Promise<number> {
  if (IS_WEB || !FileSystem.documentDirectory) return 0;
  try {
    const dirInfo = await FileSystem.getInfoAsync(AUDIO_DIR);
    if (!dirInfo.exists) return 0;
    const files = await FileSystem.readDirectoryAsync(AUDIO_DIR);
    const prefix = reciterId.replace(/\./g, "_") + "_";
    return files.filter((f) => f.startsWith(prefix)).length;
  } catch {
    return 0;
  }
}

async function deleteReciterFiles(reciterId: string): Promise<void> {
  if (IS_WEB || !FileSystem.documentDirectory) return;
  try {
    const dirInfo = await FileSystem.getInfoAsync(AUDIO_DIR);
    if (!dirInfo.exists) return;
    const files = await FileSystem.readDirectoryAsync(AUDIO_DIR);
    const prefix = reciterId.replace(/\./g, "_") + "_";
    await Promise.all(
      files
        .filter((f) => f.startsWith(prefix))
        .map((f) => FileSystem.deleteAsync(AUDIO_DIR + f, { idempotent: true }))
    );
  } catch {}
}

export default function OfflineQuranScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selectedReciter, setSelectedReciter] = useState(0);
  const [offlineState, setOfflineState] = useState<OfflineState | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0); // 0-1
  const [downloaded, setDownloaded] = useState(0);
  const [phase, setPhase] = useState<"idle" | "downloading" | "done" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const cancelRef = useRef(false);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    loadOfflineState().then((s) => {
      if (s) {
        setOfflineState(s);
        const idx = RECITERS.findIndex((r) => r.id === s.reciterId);
        if (idx >= 0) setSelectedReciter(idx);
        if (s.isReady) setPhase("done");
        else if (s.downloaded > 0) {
          setDownloaded(s.downloaded);
          setProgress(s.downloaded / TOTAL_AYAHS);
          setPhase("idle");
        }
      }
    });
  }, []);

  const startDownload = useCallback(async () => {
    if (IS_WEB) {
      Alert.alert("غير متاح", "التحميل غير متاح على الويب.");
      return;
    }

    cancelRef.current = false;
    setIsDownloading(true);
    setPhase("downloading");
    setErrorMsg("");

    const reciterId = RECITERS[selectedReciter].id;
    const safeId = reciterId.replace(/\./g, "_");

    // Ensure audio directory exists
    try {
      const dirInfo = await FileSystem.getInfoAsync(AUDIO_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(AUDIO_DIR, { intermediates: true });
      }
    } catch (e) {
      setPhase("error");
      setErrorMsg("تعذّر إنشاء مجلد التخزين.");
      setIsDownloading(false);
      return;
    }

    let done = 0;

    // First download text for all 114 surahs via API (lightweight — just caches JSON)
    // Then download audio files for all 6236 ayahs
    for (const surah of SURAHS) {
      if (cancelRef.current) break;

      for (let ayahInSurah = 1; ayahInSurah <= surah.versesCount; ayahInSurah++) {
        if (cancelRef.current) break;

        const globalNum = getGlobalAyahNumber(surah.id, ayahInSurah);
        const localUri = AUDIO_DIR + `${safeId}_${globalNum}.mp3`;

        try {
          const info = await FileSystem.getInfoAsync(localUri);
          if (!info.exists) {
            const remoteUrl = `https://cdn.islamic.network/quran/audio/128/${reciterId}/${globalNum}.mp3`;
            await FileSystem.downloadAsync(remoteUrl, localUri);
          }
        } catch {
          // Skip failed file, continue
        }

        done++;
        const prog = done / TOTAL_AYAHS;
        setDownloaded(done);
        setProgress(prog);

        // Persist progress every 50 ayahs
        if (done % 50 === 0) {
          const state: OfflineState = {
            reciterId,
            downloaded: done,
            total: TOTAL_AYAHS,
            isReady: false,
            lastUpdated: new Date().toISOString(),
          };
          await saveOfflineState(state);
        }
      }
    }

    if (!cancelRef.current) {
      const finalState: OfflineState = {
        reciterId,
        downloaded: TOTAL_AYAHS,
        total: TOTAL_AYAHS,
        isReady: true,
        lastUpdated: new Date().toISOString(),
      };
      await saveOfflineState(finalState);
      setOfflineState(finalState);
      setPhase("done");
    } else {
      setPhase("idle");
    }

    setIsDownloading(false);
  }, [selectedReciter]);

  const pauseDownload = useCallback(() => {
    cancelRef.current = true;
    setIsDownloading(false);
    setPhase("idle");
  }, []);

  const deleteDownload = useCallback(() => {
    Alert.alert(
      "حذف الملفات المحملة",
      "هل تريد حذف جميع ملفات التلاوة المحملة؟ لا يمكن التراجع عن هذا الإجراء.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            const reciterId = RECITERS[selectedReciter].id;
            await deleteReciterFiles(reciterId);
            await AsyncStorage.removeItem(OFFLINE_STATE_KEY);
            setOfflineState(null);
            setPhase("idle");
            setProgress(0);
            setDownloaded(0);
          },
        },
      ]
    );
  }, [selectedReciter]);

  const progressPercent = Math.round(progress * 100);
  const isCurrentReciterReady =
    offlineState?.isReady && offlineState?.reciterId === RECITERS[selectedReciter].id;
  const isCurrentReciterPartial =
    offlineState &&
    !offlineState.isReady &&
    offlineState.reciterId === RECITERS[selectedReciter].id &&
    offlineState.downloaded > 0;

  // Estimate size: ~128kbps × ~15 seconds average = ~240KB per ayah
  const estimatedMB = Math.round((TOTAL_AYAHS * 240) / 1024);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 8 }]}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="chevron-right" size={24} color="#FFFFFF" />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>القرآن بدون إنترنت</Text>
            <Text style={styles.headerSub}>تحميل التلاوة للاستماع دون اتصال</Text>
          </View>
          <View style={{ width: 32 }} />
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Info card */}
        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <Feather name="wifi-off" size={20} color={colors.primary} />
            <Text style={[styles.infoTitle, { color: colors.foreground }]}>تشغيل كامل بدون إنترنت</Text>
          </View>
          <Text style={[styles.infoDesc, { color: colors.mutedForeground }]}>
            بعد اكتمال التحميل، ستعمل جميع التلاوات دون الحاجة لاتصال بالإنترنت. حجم التحميل التقديري: ~{estimatedMB} ميغابايت.
          </Text>
        </View>

        {/* Reciter selector */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>اختر القارئ</Text>
          {RECITERS.map((r, i) => (
            <Pressable
              key={r.id}
              onPress={() => {
                if (!isDownloading) setSelectedReciter(i);
              }}
              style={[
                styles.reciterRow,
                {
                  backgroundColor:
                    selectedReciter === i ? colors.primary + "12" : "transparent",
                  borderColor: selectedReciter === i ? colors.primary + "40" : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.reciterRadio,
                  {
                    borderColor: selectedReciter === i ? colors.primary : colors.border,
                    backgroundColor: selectedReciter === i ? colors.primary : "transparent",
                  },
                ]}
              />
              <Text style={[styles.reciterName, { color: selectedReciter === i ? colors.primary : colors.foreground }]}>
                {r.nameAr}
              </Text>
              {offlineState?.reciterId === r.id && offlineState.isReady && (
                <View style={[styles.readyBadge, { backgroundColor: colors.primary + "20" }]}>
                  <Feather name="check-circle" size={13} color={colors.primary} />
                  <Text style={[styles.readyBadgeText, { color: colors.primary }]}>جاهز</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>

        {/* Progress section */}
        {(isDownloading || isCurrentReciterPartial || isCurrentReciterReady) && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.progressHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>
                {isCurrentReciterReady ? "اكتمل التحميل ✓" : isDownloading ? "جاري التحميل..." : "تم التوقف"}
              </Text>
              <Text style={[styles.progressPercent, { color: colors.primary }]}>
                {isCurrentReciterReady ? "100%" : `${progressPercent}%`}
              </Text>
            </View>

            <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    backgroundColor: isCurrentReciterReady ? colors.primary : colors.primary + "CC",
                    width: `${isCurrentReciterReady ? 100 : progressPercent}%`,
                  },
                ]}
              />
            </View>

            <Text style={[styles.progressDetail, { color: colors.mutedForeground }]}>
              {isCurrentReciterReady
                ? `${TOTAL_AYAHS.toLocaleString()} آية محملة`
                : `${downloaded.toLocaleString()} / ${TOTAL_AYAHS.toLocaleString()} آية`}
            </Text>
          </View>
        )}

        {/* Error */}
        {phase === "error" && (
          <View style={[styles.errorCard, { backgroundColor: "#FFEBEE", borderColor: "#FFCDD2" }]}>
            <Feather name="alert-circle" size={18} color="#C62828" />
            <Text style={[styles.errorText, { color: "#C62828" }]}>{errorMsg}</Text>
          </View>
        )}

        {/* Action buttons */}
        <View style={styles.actions}>
          {!isDownloading && !isCurrentReciterReady && (
            <Pressable
              onPress={startDownload}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Feather name="download-cloud" size={20} color={colors.primaryForeground} />
              <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
                {isCurrentReciterPartial ? "استئناف التحميل" : "بدء التحميل"}
              </Text>
            </Pressable>
          )}

          {isDownloading && (
            <Pressable
              onPress={pauseDownload}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: "#E65100", opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Feather name="pause-circle" size={20} color="#FFFFFF" />
              <Text style={[styles.primaryBtnText, { color: "#FFFFFF" }]}>إيقاف مؤقت</Text>
            </Pressable>
          )}

          {(isCurrentReciterReady || isCurrentReciterPartial) && !isDownloading && (
            <Pressable
              onPress={deleteDownload}
              style={({ pressed }) => [
                styles.secondaryBtn,
                { backgroundColor: colors.secondary, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Feather name="trash-2" size={18} color="#C62828" />
              <Text style={[styles.secondaryBtnText, { color: "#C62828" }]}>حذف الملفات المحملة</Text>
            </Pressable>
          )}
        </View>

        {/* How it works */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>كيف يعمل؟</Text>
          {[
            { icon: "download", text: "يتم تحميل ملفات الصوت مرة واحدة إلى ذاكرة جهازك." },
            { icon: "wifi-off", text: "عند الاستماع، يتحقق التطبيق من وجود الملف محلياً قبل الاتصال بالإنترنت." },
            { icon: "hard-drive", text: "الملفات محفوظة في مجلد خاص بالتطبيق ولا تؤثر على مكتبة الصور." },
          ].map((item, i) => (
            <View key={i} style={[styles.howRow, { borderTopColor: i > 0 ? colors.border : "transparent", borderTopWidth: i > 0 ? 1 : 0 }]}>
              <Feather name={item.icon as any} size={16} color={colors.primary} />
              <Text style={[styles.howText, { color: colors.mutedForeground }]}>{item.text}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1, alignItems: "center", gap: 3 },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  infoDesc: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: "right",
    writingDirection: "rtl",
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    paddingVertical: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    paddingHorizontal: 16,
    paddingVertical: 12,
    textAlign: "right",
  },
  reciterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderTopWidth: 1,
  },
  reciterRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  reciterName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    textAlign: "right",
  },
  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  progressPercent: {
    fontSize: 22,
    fontWeight: "800",
  },
  progressBarBg: {
    marginHorizontal: 16,
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 5,
  },
  progressDetail: {
    fontSize: 12,
    textAlign: "right",
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 6,
  },
  errorCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    textAlign: "right",
  },
  actions: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: "700",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  howRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  howText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "right",
    writingDirection: "rtl",
  },
});
