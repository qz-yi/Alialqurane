import { useContext } from "react";

import { AppContext } from "@/context/AppContext";
import colors from "@/constants/colors";

/**
 * Returns the design tokens for the current color scheme.
 *
 * Reads isDark from AppContext (persisted user preference) rather than the
 * system color scheme, so the in-app dark mode toggle works on all platforms
 * including web without requiring Appearance.setColorScheme.
 *
 * Falls back to the light palette when called outside AppProvider.
 */
export function useColors() {
  const ctx = useContext(AppContext);
  const isDark = ctx?.isDark ?? false;
  const palette =
    isDark && "dark" in colors
      ? (colors as Record<string, typeof colors.light>).dark
      : colors.light;
  return { ...palette, radius: colors.radius };
}
