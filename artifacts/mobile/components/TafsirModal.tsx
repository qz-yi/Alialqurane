import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useColors } from "@/hooks/useColors";
import { SURAHS } from "@/constants/surahs";

interface Props {
  visible: boolean;
  surahId: number;
  ayahNum: number;
  ayahText: string;
  onClose: () => void;
}

interface TafsirData {
  text: string;
  edition: string;
}

// Lightweight tafsir editions available on alquran.cloud
const EDITIONS = [
  { id: "ar.muyassar",    label: "الميسّر" },
  { id: "ar.jalalayn",    label: "الجلالين" },
];

export default function TafsirModal({ visible, surahId, ayahNum, ayahText, onClose }: Props) {
  const colors = useColors();
  const [tafsirData, setTafsirData] = useState<TafsirData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState(false);
  const [editionIdx, setEditionIdx] = useState(0);

  const surah    = SURAHS.find((s) => s.id === surahId);
  const edition  = EDITIONS[editionIdx];

  useEffect(() => {
    if (!visible) return;
    setTafsirData(null);
    setError(false);
    setLoading(true);

    const controller = new AbortController();
    const url = `https://api.alquran.cloud/v1/ayah/${surahId}:${ayahNum}/${edition.id}`;

    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.data?.text) {
          setTafsirData({ text: json.data.text, edition: edition.label });
        } else {
          setError(true);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setError(true);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [visible, surahId, ayahNum, editionIdx, edition.id, edition.label]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.background }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <LinearGradient
            colors={["#065F46", "#047857"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.handle} />
            <View style={styles.headerRow}>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Feather name="x" size={18} color="#fff" />
              </TouchableOpacity>
              <View style={styles.headerCenter}>
                <Text style={styles.headerTitle}>تفسير الآية</Text>
                <Text style={styles.headerSub}>
                  {surah?.arabicName ?? ""} · الآية {ayahNum}
                </Text>
              </View>
              <View style={{ width: 36 }} />
            </View>

            {/* Ayah text preview */}
            <View style={styles.ayahPreview}>
              <Text style={styles.ayahPreviewText} numberOfLines={3}>
                {ayahText}
              </Text>
            </View>
          </LinearGradient>

          {/* Edition tabs */}
          <View style={[styles.tabRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            {EDITIONS.map((ed, i) => (
              <Pressable
                key={ed.id}
                onPress={() => setEditionIdx(i)}
                style={[
                  styles.tab,
                  i === editionIdx && { borderBottomColor: "#065F46", borderBottomWidth: 2 },
                ]}
              >
                <Text style={[
                  styles.tabText,
                  { color: i === editionIdx ? "#065F46" : colors.mutedForeground },
                  i === editionIdx && { fontWeight: "700" },
                ]}>
                  {ed.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Content */}
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {loading && (
              <View style={styles.center}>
                <ActivityIndicator size="large" color="#065F46" />
                <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
                  جاري تحميل التفسير...
                </Text>
              </View>
            )}

            {!loading && error && (
              <View style={styles.center}>
                <Feather name="wifi-off" size={36} color={colors.mutedForeground} />
                <Text style={[styles.errorText, { color: colors.mutedForeground }]}>
                  تعذّر تحميل التفسير{"\n"}تحقق من الاتصال بالإنترنت
                </Text>
              </View>
            )}

            {!loading && tafsirData && (
              <View>
                {/* Source badge */}
                <View style={[styles.sourceBadge, { backgroundColor: "#065F46" + "18", borderColor: "#065F46" + "30" }]}>
                  <Feather name="book-open" size={13} color="#065F46" />
                  <Text style={[styles.sourceText, { color: "#065F46" }]}>
                    التفسير {tafsirData.edition}
                  </Text>
                </View>

                {/* Tafsir body */}
                <Text style={[styles.tafsirText, { color: colors.foreground }]}>
                  {tafsirData.text}
                </Text>

                {/* Disclaimer */}
                <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
                  المصدر: alquran.cloud · يُنصح بالرجوع إلى المصادر الأصيلة للتوسع
                </Text>
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay:        { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  sheet:          { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden", maxHeight: "88%", shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 24 },
  header:         { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 10, alignItems: "center" },
  handle:         { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.4)", marginBottom: 4 },
  headerRow:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%" },
  closeBtn:       { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  headerCenter:   { alignItems: "center", gap: 2 },
  headerTitle:    { fontSize: 18, fontWeight: "800", color: "#fff" },
  headerSub:      { fontSize: 12, color: "rgba(255,255,255,0.8)", fontWeight: "500" },
  ayahPreview:    { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, width: "100%" },
  ayahPreviewText:{ fontSize: 16, color: "#fff", textAlign: "right", lineHeight: 28, writingDirection: "rtl" },
  tabRow:         { flexDirection: "row", borderBottomWidth: 1 },
  tab:            { flex: 1, alignItems: "center", paddingVertical: 11, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabText:        { fontSize: 14, fontWeight: "500" },
  content:        { padding: 20, gap: 14, paddingBottom: 40 },
  center:         { alignItems: "center", paddingVertical: 40, gap: 14 },
  loadingText:    { fontSize: 14 },
  errorText:      { fontSize: 14, textAlign: "center", lineHeight: 22 },
  sourceBadge:    { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, alignSelf: "flex-end" },
  sourceText:     { fontSize: 12, fontWeight: "700" },
  tafsirText:     { fontSize: 16, lineHeight: 30, textAlign: "right", writingDirection: "rtl", fontWeight: "400" },
  disclaimer:     { fontSize: 11, textAlign: "center", lineHeight: 18, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#ccc" },
});
