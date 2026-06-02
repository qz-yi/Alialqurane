import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
} from "react-native";
import * as Location from "expo-location";
import { Magnetometer } from "expo-sensors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Line,
  Path,
  Text as SvgText,
  G,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";

import { useColors } from "@/hooks/useColors";
import { useTranslations } from "@/hooks/useTranslations";

// ── Exact Kaaba coordinates ────────────────────────────────────────────────
const KAABA_LAT = 21.4225241;
const KAABA_LNG = 39.8261818;

// ── Compass size ───────────────────────────────────────────────────────────
const COMPASS_SIZE = 280;
const R = COMPASS_SIZE / 2;
const TICK_COUNT = 72;

// ── Low-pass filter coefficient (0 = frozen, 1 = raw) ─────────────────────
const LPF_ALPHA = 0.15;

// ── Normalize any angle to 0–360 ──────────────────────────────────────────
function _degree(angle: number): number {
  return (angle + 360) % 360;
}

/**
 * Great-Circle bearing from (lat1, lng1) to the Kaaba.
 * Standard spherical-trigonometry formula — matches user's specification exactly.
 * Returns degrees, 0 = North, 90 = East, 180 = South, 270 = West (clockwise).
 */
function calculateQiblaBearing(lat1: number, lng1: number): number {
  const dLng = (KAABA_LNG - lng1) * (Math.PI / 180);
  const lat1Rad = lat1 * (Math.PI / 180);
  const lat2Rad = KAABA_LAT * (Math.PI / 180);

  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);

  let bearing = Math.atan2(y, x) * (180 / Math.PI);
  bearing = (bearing + 360) % 360;
  return bearing;
}

const CARDINALS = [
  { label: "ش", angle: 0 },
  { label: "شرق", angle: 90 },
  { label: "ج", angle: 180 },
  { label: "غرب", angle: 270 },
];

export default function QiblaScreen() {
  const colors = useColors();
  const t = useTranslations();
  const insets = useSafeAreaInsets();

  const [status, setStatus] = useState<
    "asking" | "locating" | "ready" | "denied" | "error"
  >("asking");
  const [qiblaBearing, setQiblaBearing] = useState<number | null>(null);
  const [magnetAvail, setMagnetAvail] = useState(true);

  // ── Animation ──────────────────────────────────────────────────────────
  const rotateAnim = useRef(new Animated.Value(0)).current;
  // Track accumulated rotation to always take the shortest arc (prevents 359→0 jump)
  const lastAccumulatedRef = useRef(0);
  const lastRawNeedleRef = useRef(0);

  // ── Low-pass filter state for raw magnetometer values ──────────────────
  const lpfXRef = useRef<number | null>(null);
  const lpfYRef = useRef<number | null>(null);

  // ── Stable ref to qiblaBearing so the magnetometer listener can read it ─
  const qiblaBearingRef = useRef<number | null>(null);
  useEffect(() => {
    qiblaBearingRef.current = qiblaBearing;
  }, [qiblaBearing]);

  // ── Animate needle to a new raw needle angle ───────────────────────────
  const animateNeedle = useCallback((rawNeedle: number) => {
    let diff = rawNeedle - lastRawNeedleRef.current;
    // Shortest arc: keep diff in (-180, +180]
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    const newAccumulated = lastAccumulatedRef.current + diff;
    lastAccumulatedRef.current = newAccumulated;
    lastRawNeedleRef.current = rawNeedle;

    Animated.spring(rotateAnim, {
      toValue: newAccumulated,
      useNativeDriver: true,
      tension: 40,
      friction: 10,
    }).start();
  }, [rotateAnim]);

  // ── Location ────────────────────────────────────────────────────────────
  const requestAndLocate = useCallback(async () => {
    setStatus("locating");
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== "granted") {
        setStatus("denied");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const bearing = calculateQiblaBearing(
        loc.coords.latitude,
        loc.coords.longitude
      );
      setQiblaBearing(bearing);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    requestAndLocate();
  }, [requestAndLocate]);

  // ── Magnetometer ────────────────────────────────────────────────────────
  useEffect(() => {
    if (status !== "ready") return;
    let sub: ReturnType<typeof Magnetometer.addListener> | null = null;

    (async () => {
      const avail = await Magnetometer.isAvailableAsync();
      setMagnetAvail(avail);
      if (!avail) return;

      Magnetometer.setUpdateInterval(100);
      sub = Magnetometer.addListener(({ x, y }) => {
        // ── Step 1: Low-pass filter to eliminate sensor noise ──────────
        const fX =
          lpfXRef.current === null
            ? x
            : LPF_ALPHA * x + (1 - LPF_ALPHA) * lpfXRef.current;
        const fY =
          lpfYRef.current === null
            ? y
            : LPF_ALPHA * y + (1 - LPF_ALPHA) * lpfYRef.current;
        lpfXRef.current = fX;
        lpfYRef.current = fY;

        // ── Step 2: Extract heading — exact formula from specification ─
        // atan2(y, x) matches the device's physical axis orientation.
        // _degree() normalizes to 0–360.
        const angle = Math.atan2(fY, fX) * (180 / Math.PI);
        const trueHeading = _degree(angle);

        // ── Step 3: Needle rotation — the critical formula ─────────────
        // "When the top of the phone faces Mecca, needleRotation = 0"
        const qb = qiblaBearingRef.current;
        if (qb === null) return;
        const needleRotation = _degree(qb - trueHeading);

        animateNeedle(needleRotation);
      });
    })();

    return () => {
      sub?.remove();
    };
  }, [status, animateNeedle]);

  // ── When location is ready but no magnetometer: show static bearing ──
  useEffect(() => {
    if (status === "ready" && !magnetAvail && qiblaBearing !== null) {
      animateNeedle(qiblaBearing);
    }
  }, [status, magnetAvail, qiblaBearing, animateNeedle]);

  // ── Animated rotation string ────────────────────────────────────────────
  const rotation = rotateAnim.interpolate({
    inputRange: [-360, 360],
    outputRange: ["-360deg", "360deg"],
    extrapolate: "extend",
  });

  const topPad = Platform.OS === "web" ? 60 : insets.top;

  const renderLoading = (msg: string) => (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={[styles.statusText, { color: colors.mutedForeground }]}>
        {msg}
      </Text>
    </View>
  );

  const renderError = (msg: string, retry?: boolean) => (
    <View style={styles.center}>
      <Text style={styles.errorIcon}>🧭</Text>
      <Text
        style={[
          styles.statusText,
          { color: colors.mutedForeground, textAlign: "center" },
        ]}
      >
        {msg}
      </Text>
      {retry && (
        <Pressable
          onPress={requestAndLocate}
          style={[styles.retryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={{ color: colors.primaryForeground, fontWeight: "700" }}>
            إعادة المحاولة
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.gradientStart, colors.gradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: topPad + 10 }]}
      >
        <Text style={styles.headerTitle}>{t.qiblaTitle}</Text>
        <Text style={styles.headerSub}>مكة المكرمة · الكعبة المشرفة</Text>
      </LinearGradient>

      {status === "locating" && renderLoading(t.qiblaSearching)}
      {status === "denied" && renderError(t.qiblaDenied)}
      {status === "error" && renderError("تعذّر تحديد موقعك", true)}

      {status === "ready" && (
        <View style={styles.body}>
          {/* No-magnetometer warning */}
          {!magnetAvail && (
            <View
              style={[
                styles.noMagnetBanner,
                { backgroundColor: colors.secondary },
              ]}
            >
              <Text
                style={{
                  color: colors.primary,
                  fontSize: 13,
                  textAlign: "center",
                }}
              >
                هذا الجهاز لا يدعم مستشعر البوصلة
              </Text>
            </View>
          )}

          {/* Qibla bearing badge */}
          {qiblaBearing !== null && (
            <View
              style={[
                styles.bearingBadge,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.bearingDeg, { color: colors.primary }]}>
                {Math.round(qiblaBearing)}°
              </Text>
              <Text
                style={[styles.bearingLabel, { color: colors.mutedForeground }]}
              >
                {t.qiblaBearingLabel}
              </Text>
            </View>
          )}

          {/* ── Compass ──────────────────────────────────────────────── */}
          <View style={styles.compassWrapper}>
            {/* Static ring — cardinal directions, tick marks */}
            <Svg
              width={COMPASS_SIZE}
              height={COMPASS_SIZE}
              viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}
            >
              <Defs>
                <RadialGradient id="ringGrad" cx="50%" cy="50%" r="50%">
                  <Stop
                    offset="0%"
                    stopColor={colors.secondary}
                    stopOpacity="1"
                  />
                  <Stop
                    offset="100%"
                    stopColor={colors.card}
                    stopOpacity="1"
                  />
                </RadialGradient>
              </Defs>

              <Circle cx={R} cy={R} r={R - 2} fill="url(#ringGrad)" />
              <Circle
                cx={R}
                cy={R}
                r={R - 2}
                fill="none"
                stroke={colors.primary}
                strokeWidth="3"
              />
              <Circle
                cx={R}
                cy={R}
                r={R - 10}
                fill="none"
                stroke={colors.border}
                strokeWidth="1"
              />

              {/* 72 tick marks every 5° */}
              {Array.from({ length: TICK_COUNT }).map((_, i) => {
                const ang = (i * 360) / TICK_COUNT;
                const rad = (ang * Math.PI) / 180;
                const isMajor = i % 9 === 0;
                const innerR = isMajor ? R - 22 : R - 14;
                const outerR = R - 3;
                return (
                  <Line
                    key={i}
                    x1={R + Math.sin(rad) * innerR}
                    y1={R - Math.cos(rad) * innerR}
                    x2={R + Math.sin(rad) * outerR}
                    y2={R - Math.cos(rad) * outerR}
                    stroke={isMajor ? colors.foreground : colors.border}
                    strokeWidth={isMajor ? 2 : 1}
                  />
                );
              })}

              {/* Cardinal labels */}
              {CARDINALS.map(({ label, angle }) => {
                const rad = (angle * Math.PI) / 180;
                const dist = R - 32;
                const cx = R + Math.sin(rad) * dist;
                const cy = R - Math.cos(rad) * dist + 4;
                const isNorth = angle === 0;
                return (
                  <SvgText
                    key={angle}
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    fontSize={isNorth ? 15 : 11}
                    fontWeight={isNorth ? "700" : "600"}
                    fill={isNorth ? colors.primary : colors.foreground}
                  >
                    {label}
                  </SvgText>
                );
              })}

              {/* Centre medallion */}
              <Circle
                cx={R}
                cy={R}
                r={28}
                fill={colors.card}
                stroke={colors.primary}
                strokeWidth="2"
              />
              <SvgText x={R} y={R + 6} textAnchor="middle" fontSize={20}>
                🕋
              </SvgText>
            </Svg>

            {/* Animated needle — rotates so green tip points to Mecca */}
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [{ rotate: rotation }],
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                },
              ]}
            >
              <Svg
                width={COMPASS_SIZE}
                height={COMPASS_SIZE}
                viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}
              >
                <G>
                  {/* Green tip → points toward Mecca */}
                  <Path
                    d={`M${R} ${R - COMPASS_SIZE * 0.38} L${R + 10} ${R - 6} L${R} ${R + 12} L${R - 10} ${R - 6} Z`}
                    fill={colors.primary}
                    opacity="0.95"
                  />
                  {/* Red tail → opposite direction */}
                  <Path
                    d={`M${R} ${R + 12} L${R + 8} ${R + 10} L${R} ${R + COMPASS_SIZE * 0.32} L${R - 8} ${R + 10} Z`}
                    fill="#E53935"
                    opacity="0.85"
                  />
                  {/* Pivot cap */}
                  <Circle
                    cx={R}
                    cy={R}
                    r={7}
                    fill={colors.card}
                    stroke={colors.primary}
                    strokeWidth="2"
                  />
                </G>
              </Svg>
            </Animated.View>
          </View>

          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            {magnetAvail
              ? t.qiblaPoint
              : `اتجاه القبلة: ${Math.round(qiblaBearing ?? 0)}° من الشمال`}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: "center",
    gap: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  headerSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.78)",
    textAlign: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  statusText: { fontSize: 16, textAlign: "center" },
  errorIcon: { fontSize: 48, marginBottom: 8 },
  retryBtn: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 8,
  },
  body: {
    flex: 1,
    alignItems: "center",
    paddingTop: 24,
    paddingHorizontal: 24,
    gap: 16,
  },
  noMagnetBanner: {
    width: "100%",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  bearingBadge: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
  },
  bearingDeg: {
    fontSize: 28,
    fontWeight: "800",
  },
  bearingLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  compassWrapper: {
    width: COMPASS_SIZE,
    height: COMPASS_SIZE,
    marginVertical: 8,
  },
  hint: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 16,
    maxWidth: 300,
  },
});
