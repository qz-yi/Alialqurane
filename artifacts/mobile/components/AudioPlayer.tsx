import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function toAr(n: number) {
  return n.toString().replace(/[0-9]/g, (d) => ARABIC_DIGITS[parseInt(d)]);
}

export interface Reciter {
  id: string;
  nameAr: string;
  name: string;
}

interface Props {
  currentAyah: number;
  totalAyahs: number;
  isPlaying: boolean;
  isLoading: boolean;
  reciter: Reciter;
  onPlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onCycleReciter: () => void;
  bottomOffset?: number;
}

export default function AudioPlayer({
  currentAyah,
  totalAyahs,
  isPlaying,
  isLoading,
  reciter,
  onPlayPause,
  onPrev,
  onNext,
  onClose,
  onCycleReciter,
  bottomOffset = 0,
}: Props) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          paddingBottom: bottomOffset + 8,
          shadowColor: colors.primary,
        },
      ]}
    >
      <View style={styles.topRow}>
        <Pressable onPress={onClose} style={styles.closeBtn}>
          <Feather name="x" size={15} color={colors.mutedForeground} />
        </Pressable>

        <View style={styles.ayahInfo}>
          <Text style={[styles.ayahLabel, { color: colors.mutedForeground }]}>
            آية {toAr(currentAyah)} / {toAr(totalAyahs)}
          </Text>
        </View>

        <Pressable
          onPress={onCycleReciter}
          style={[styles.reciterPill, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        >
          <Feather name="mic" size={11} color={colors.primary} />
          <Text style={[styles.reciterName, { color: colors.primary }]} numberOfLines={1}>
            {reciter.nameAr}
          </Text>
          <Feather name="chevron-right" size={11} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={onNext}
          disabled={currentAyah >= totalAyahs}
          style={({ pressed }) => [
            styles.controlBtn,
            { opacity: pressed || currentAyah >= totalAyahs ? 0.4 : 1 },
          ]}
        >
          <Feather name="skip-back" size={22} color={colors.foreground} />
        </Pressable>

        <Pressable
          onPress={onPlayPause}
          style={[
            styles.playBtn,
            { backgroundColor: colors.primary },
          ]}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.primaryForeground} size="small" />
          ) : (
            <Feather
              name={isPlaying ? "pause" : "play"}
              size={26}
              color={colors.primaryForeground}
            />
          )}
        </Pressable>

        <Pressable
          onPress={onPrev}
          disabled={currentAyah <= 1}
          style={({ pressed }) => [
            styles.controlBtn,
            { opacity: pressed || currentAyah <= 1 ? 0.4 : 1 },
          ]}
        >
          <Feather name="skip-forward" size={22} color={colors.foreground} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    paddingTop: 12,
    paddingHorizontal: 20,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  closeBtn: {
    padding: 4,
  },
  ayahInfo: {
    flex: 1,
    alignItems: "center",
  },
  ayahLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  reciterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 150,
  },
  reciterName: {
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    paddingBottom: 4,
  },
  controlBtn: {
    padding: 8,
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#065F46",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
});
