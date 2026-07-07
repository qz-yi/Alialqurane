import React, { useCallback, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useColors } from "@/hooks/useColors";
import {
  HIJRI_MONTHS,
  HijriDate,
  hijriMonthDays,
  hijriToJdn,
  jdnWeekday,
  nextHijriMonth,
  prevHijriMonth,
  toArabicDigits,
} from "@/utils/hijri";

// Weekday headers: Sun → Sat (in Arabic short form)
const DAY_HEADERS = ["أحد", "إثن", "ثلاث", "أرب", "خمس", "جمعة", "سبت"];
// Friday index = 5 (highlighted as holy day)
const FRIDAY_COL = 5;

// ── Fasting day definitions ───────────────────────────────────────────────────
// Key: "month:day" (Hijri), Value: { name, color }
const FIXED_FASTING_DAYS: Record<string, { name: string; color: string }> = {
  "1:9":   { name: "تاسوعاء",         color: "#7C3AED" },
  "1:10":  { name: "عاشوراء",          color: "#7C3AED" },
  "12:9":  { name: "يوم عرفة",        color: "#D97706" },
  "12:18": { name: "عيد الغدير",      color: "#059669" },
  "11:25": { name: "دحو الأرض",       color: "#0284C7" },
};
// White Days: 13, 14, 15 of every month
const WHITE_DAYS = new Set([13, 14, 15]);

function getFastingInfo(month: number, day: number): { name: string; color: string } | null {
  const fixed = FIXED_FASTING_DAYS[`${month}:${day}`];
  if (fixed) return fixed;
  if (WHITE_DAYS.has(day)) return { name: "الأيام البيض", color: "#F59E0B" };
  return null;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  today: HijriDate;
}

export default function HijriCalendarModal({ visible, onClose, today }: Props) {
  const colors = useColors();
  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month);

  const goBack = useCallback(() => {
    const { year, month } = prevHijriMonth(viewYear, viewMonth);
    setViewYear(year);
    setViewMonth(month);
  }, [viewYear, viewMonth]);

  const goForward = useCallback(() => {
    const { year, month } = nextHijriMonth(viewYear, viewMonth);
    setViewYear(year);
    setViewMonth(month);
  }, [viewYear, viewMonth]);

  const goToday = useCallback(() => {
    setViewYear(today.year);
    setViewMonth(today.month);
  }, [today]);

  // Build the grid
  const daysInMonth = hijriMonthDays(viewYear, viewMonth);
  const firstDow = jdnWeekday(hijriToJdn(viewYear, viewMonth, 1)); // 0=Sun

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }

  const isViewingToday = viewYear === today.year && viewMonth === today.month;

  // Collect fasting days in the viewed month for the legend
  const fastingInMonth: Array<{ day: number; name: string; color: string }> = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const info = getFastingInfo(viewMonth, d);
    if (info && !fastingInMonth.find((f) => f.name === info.name)) {
      fastingInMonth.push({ day: d, name: info.name, color: info.color });
    }
  }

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
          {/* Header gradient */}
          <LinearGradient
            colors={["#065F46", "#047857"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.sheetHeader}
          >
            {/* Close handle */}
            <View style={styles.handle} />

            {/* Month navigation */}
            <View style={styles.navRow}>
              <Pressable
                onPress={goForward}
                style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Feather name="chevron-right" size={22} color="#fff" />
              </Pressable>

              <View style={styles.monthLabelBlock}>
                <Text style={styles.monthName}>
                  {HIJRI_MONTHS[viewMonth - 1]}
                </Text>
                <Text style={styles.yearLabel}>
                  {toArabicDigits(viewYear)} هـ
                </Text>
              </View>

              <Pressable
                onPress={goBack}
                style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Feather name="chevron-left" size={22} color="#fff" />
              </Pressable>
            </View>

            {/* Today pill */}
            {!isViewingToday && (
              <Pressable onPress={goToday} style={styles.todayPill}>
                <Feather name="calendar" size={12} color="#fff" />
                <Text style={styles.todayPillText}>اليوم</Text>
              </Pressable>
            )}
          </LinearGradient>

          {/* Weekday headers */}
          <View style={[styles.weekRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {DAY_HEADERS.map((h, i) => (
              <Text
                key={i}
                style={[
                  styles.weekHeader,
                  {
                    color: i === FRIDAY_COL ? "#065F46" : colors.mutedForeground,
                    fontWeight: i === FRIDAY_COL ? "800" : "600",
                  },
                ]}
              >
                {h}
              </Text>
            ))}
          </View>

          {/* Calendar grid */}
          <ScrollView
            contentContainerStyle={[styles.gridContainer, { paddingBottom: 24 }]}
            showsVerticalScrollIndicator={false}
          >
            {rows.map((row, ri) => (
              <View key={ri} style={styles.gridRow}>
                {row.map((day, ci) => {
                  const isToday   = isViewingToday && day === today.day;
                  const isFriday  = ci === FRIDAY_COL && day !== null;
                  const fasting   = day !== null ? getFastingInfo(viewMonth, day) : null;

                  return (
                    <View key={ci} style={styles.dayCell}>
                      {day !== null ? (
                        isToday ? (
                          <LinearGradient
                            colors={["#065F46", "#047857"]}
                            style={styles.todayCircle}
                          >
                            <Text style={styles.todayDayText}>
                              {toArabicDigits(day)}
                            </Text>
                          </LinearGradient>
                        ) : (
                          <View
                            style={[
                              styles.dayInner,
                              isFriday && { backgroundColor: "#ECFDF5" },
                              fasting && !isFriday && { backgroundColor: fasting.color + "18" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayText,
                                { color: fasting ? fasting.color : isFriday ? "#065F46" : colors.foreground },
                                (isFriday || fasting) && { fontWeight: "700" },
                              ]}
                            >
                              {toArabicDigits(day)}
                            </Text>
                            {/* Fasting indicator dot */}
                            {fasting && (
                              <View style={[styles.fastingDot, { backgroundColor: fasting.color }]} />
                            )}
                          </View>
                        )
                      ) : (
                        <View style={styles.dayInner} />
                      )}
                    </View>
                  );
                })}
              </View>
            ))}

            {/* Fasting days legend for this month */}
            {fastingInMonth.length > 0 && (
              <View style={[styles.legendBox, { borderTopColor: colors.border }]}>
                <Text style={[styles.legendTitle, { color: colors.foreground }]}>
                  أيام الصيام هذا الشهر
                </Text>
                {fastingInMonth.map((f) => (
                  <View key={f.name} style={styles.legendRow}>
                    <View style={[styles.legendDot, { backgroundColor: f.color }]} />
                    <Text style={[styles.legendText, { color: colors.foreground }]}>
                      {f.name}
                    </Text>
                  </View>
                ))}
                <Text style={[styles.legendNote, { color: colors.mutedForeground }]}>
                  ● الأيام البيض: ١٣ · ١٤ · ١٥ من كل شهر
                </Text>
              </View>
            )}

            {/* Today's full date */}
            <View style={[styles.todayFooter, { borderTopColor: colors.border }]}>
              <Feather name="moon" size={14} color="#065F46" />
              <Text style={[styles.todayFooterText, { color: colors.foreground }]}>
                اليوم:{" "}
                <Text style={{ color: "#065F46", fontWeight: "800" }}>
                  {toArabicDigits(today.day)} {HIJRI_MONTHS[today.month - 1]}{" "}
                  {toArabicDigits(today.year)} هـ
                </Text>
              </Text>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const CELL_SIZE = 40;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    maxHeight: "90%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 20,
  },
  sheetHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    alignItems: "center",
    gap: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.4)",
    marginBottom: 4,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabelBlock: { alignItems: "center", gap: 2 },
  monthName: {
    fontSize: 24,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
  },
  yearLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "600",
  },
  todayPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  todayPillText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  weekRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  weekHeader: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
  },
  gridContainer: { paddingHorizontal: 8, paddingTop: 8 },
  gridRow: { flexDirection: "row" },
  dayCell: {
    flex: 1,
    height: CELL_SIZE + 8,
    alignItems: "center",
    justifyContent: "center",
  },
  dayInner: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: CELL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: { fontSize: 15, textAlign: "center" },
  fastingDot: {
    position: "absolute",
    bottom: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  todayCircle: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: CELL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#065F46",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  todayDayText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
  },
  // ── Legend ──
  legendBox: {
    marginTop: 12,
    paddingTop: 14,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  legendTitle: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    marginBottom: 2,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  legendDot:  { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: "500", textAlign: "right" },
  legendNote: { fontSize: 11, textAlign: "right", marginTop: 4 },
  // ── Footer ──
  todayFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    marginHorizontal: 8,
  },
  todayFooterText: { fontSize: 14, textAlign: "center" },
});
