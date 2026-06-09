import { Stack } from "expo-router";

export default function QuranLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_left" }} />
  );
}
