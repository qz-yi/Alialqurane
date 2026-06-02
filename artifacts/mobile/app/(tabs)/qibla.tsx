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

const KAABA_LAT = 21.4225;
const KAABA_LON = 39.8262;
const COMPASS_SIZE = 280;
const R = COMPASS_SIZE / 2;

function calculateQiblaBearing(lat: number, lon: number): number {
  const φ1 = (lat * Math.PI) / 180;
  const φ2 = (KAABA_LAT * Math.PI) / 180;
  const ΔL = ((KAABA_LON - lon) * Math.PI) / 180;
  const x = Math.cos(φ2) * Math.sin(ΔL);
  const y =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(ΔL);
  const bearing = (Math.atan2(x, y) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

const CARDINALS = [
  { label: "ش", angle: 0 },
  { label: "شرق", angle: 90 },
  { label: "ج", angle: 180 },
  { label: "غرب", angle: 270 },
];

const TICK_COUNT = 72;

export default function QiblaScreen() {
  const colors = useColors();
  const t = useTranslations();
  const insets = useSafeAreaInsets();

  const [status, setStatus] = useState<
    "asking" | "locating" | "ready" | "denied" | "error"
  >("asking");
  const [qiblaBearing, setQiblaBearing] = useState<number | null>(null);
  const [deviceHeading, setDeviceHeading] = useState(0);
  const [magnetAvail, setMagnetAvail] = useState(true);

  const rotateAnim = useRef(new Animated.Value(0)).current;
  const lastAccumulatedRef = useRef(0);
  const lastRawAngleRef = useRef(0);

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

  useEffect(() => {
    if (status !== "ready") return;
    let sub: ReturnType<typeof Magnetometer.addListener> | null = null;

    (async () => {
      const avail = await Magnetometer.isAvailableAsync();
      setMagnetAvail(avail);
      if (!avail) return;

      Magnetometer.setUpdateInterval(80);
      sub = Magnetometer.addListener(({ x, y }) => {
        // Standard compass heading: 0° = North, 90° = East (clockwise)
        // atan2(x, y) gives North-referenced heading for portrait phone
        let heading = Math.atan2(x, y) * (180 / Math.PI);
        if (heading < 0) heading += 360;
        setDeviceHeading(heading);
      });
    })();

    return () => {
      sub?.remove();
    };
  }, [status]);

  useEffect(() => {
    if (qiblaBearing === null) return;
    const rawTarget = (qiblaBearing - deviceHeading + 360) % 360;

    let diff = rawTarget - lastRawAngleRef.current;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    const newAccumulated = lastAccumulatedRef.current + diff;
    lastAccumulatedRef.current = newAccumulated;
    lastRawAngleRef.current = rawTarget;

    Animated.spring(rotateAnim, {
      toValue: newAccumulated,
      useNativeDriver: true,
      tension: 30,
      friction: 7,
    }).start();
  }, [deviceHeading, qiblaBearing, rotateAnim]);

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
      <Text style={[styles.statusText, { color: colors.mutedForeground, textAlign: "center" }]}>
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
          {!magnetAvail && (
            <View style={[styles.noMagnetBanner, { backgroundColor: colors.secondary }]}>
              <Text style={{ color: colors.primary, fontSize: 13, textAlign: "center" }}>
                {t.qiblaNotAvailable}
              </Text>
            </View>
          )}

          {/* Bearing badge */}
          {qiblaBearing !== null && (
            <View style={[styles.bearingBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.bearingDeg, { color: colors.primary }]}>
                {Math.round(qiblaBearing)}°
              </Text>
              <Text style={[styles.bearingLabel, { color: colors.mutedForeground }]}>
                {t.qiblaBearingLabel}
              </Text>
            </View>
          )}

          {/* Compass */}
          <View style={styles.compassWrapper}>
            {/* Static outer ring */}
            <Svg width={COMPASS_SIZE} height={COMPASS_SIZE} viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}>
              <Defs>
                <RadialGradient id="ringGrad" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={colors.secondary} stopOpacity="1" />
                  <Stop offset="100%" stopColor={colors.card} stopOpacity="1" />
                </RadialGradient>
              </Defs>

              {/* Background circle */}
              <Circle cx={R} cy={R} r={R - 2} fill="url(#ringGrad)" />

              {/* Outer decorative border */}
              <Circle cx={R} cy={R} r={R - 2} fill="none" stroke={colors.primary} strokeWidth="3" />
              <Circle cx={R} cy={R} r={R - 10} fill="none" stroke={colors.border} strokeWidth="1" />

              {/* Tick marks */}
              {Array.from({ length: TICK_COUNT }).map((_, i) => {
                const angle = (i * 360) / TICK_COUNT;
                const rad = (angle * Math.PI) / 180;
                const isMajor = i % 9 === 0;
                const innerR = isMajor ? R - 22 : R - 14;
                const outerR = R - 3;
                const x1 = R + Math.sin(rad) * innerR;
                const y1 = R - Math.cos(rad) * innerR;
                const x2 = R + Math.sin(rad) * outerR;
                const y2 = R - Math.cos(rad) * outerR;
                return (
                  <Line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isMajor ? colors.foreground : colors.border}
                    strokeWidth={isMajor ? 2 : 1}
                  />
                );
              })}

              {/* Cardinal direction labels */}
              {CARDINALS.map(({ label, angle }) => {
                const rad = (angle * Math.PI) / 180;
                const dist = R - 32;
                const x = R + Math.sin(rad) * dist;
                const y = R - Math.cos(rad) * dist + 4;
                const isNorth = angle === 0;
                return (
                  <SvgText
                    key={angle}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    fontSize={isNorth ? 14 : 11}
                    fontWeight={isNorth ? "700" : "600"}
                    fill={isNorth ? colors.primary : colors.foreground}
                  >
                    {label}
                  </SvgText>
                );
              })}

              {/* Inner ring */}
              <Circle cx={R} cy={R} r={28} fill={colors.card} stroke={colors.primary} strokeWidth="2" />

              {/* Kaaba icon (center) */}
              <SvgText x={R} y={R + 5} textAnchor="middle" fontSize={18}>
                🕋
              </SvgText>
            </Svg>

            {/* Animated needle overlay */}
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
              <Svg width={COMPASS_SIZE} height={COMPASS_SIZE} viewBox={`0 0 ${COMPASS_SIZE} ${COMPASS_SIZE}`}>
                <G>
                  {/* Green needle tip (points to Qibla) */}
                  <Path
                    d={`M${R} ${R - COMPASS_SIZE * 0.38} L${R + 9} ${R - 8} L${R} ${R + 10} L${R - 9} ${R - 8} Z`}
                    fill={colors.primary}
                    opacity="0.95"
                  />
                  {/* Red tail */}
                  <Path
                    d={`M${R} ${R + 10} L${R + 7} ${R + 8} L${R} ${R + COMPASS_SIZE * 0.32} L${R - 7} ${R + 8} Z`}
                    fill="#E53935"
                    opacity="0.85"
                  />
                  {/* Center cap */}
                  <Circle cx={R} cy={R} r={6} fill={colors.card} stroke={colors.primary} strokeWidth="2" />
                </G>
              </Svg>
            </Animated.View>
          </View>

          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            {magnetAvail ? t.qiblaPoint : `${t.qiblaTitle}: ${Math.round(qiblaBearing ?? 0)}° ${t.qiblaBearingLabel}`}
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
