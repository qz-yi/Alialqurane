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

  // Build cells array: nulls for padding + day numbers
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  // Pad to full rows
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    rows.push(cells.slice(i, i + 7));
  }

  const isViewingToday =
    viewYear === today.year && viewMonth === today.month;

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
              <Pressable
                onPress={goToday}
                style={styles.todayPill}
              >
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
                    color:
                      i === FRIDAY_COL ? "#065F46" : colors.mutedForeground,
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
                  const isToday =
                    isViewingToday && day === today.day;
                  const isFriday = ci === FRIDAY_COL && day !== null;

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
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayText,
                                { color: isFriday ? "#065F46" : colors.foreground },
                                isFriday && { fontWeight: "700" },
                              ]}
                            >
                              {toArabicDigits(day)}
                            </Text>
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
    maxHeight: "85%",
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
