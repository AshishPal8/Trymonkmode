import React, { useEffect, useState } from "react";
import { Animated, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "../../lib/theme";

type Kind = "success" | "error" | "info";
type Msg = { id: number; text: string; kind: Kind };
let listener: ((m: Msg) => void) | null = null;
let seq = 0;

/** Small message at the top of the screen. Works from stores too. */
export const toast = {
  show: (text: string, kind: Kind = "info") =>
    listener?.({ id: ++seq, text, kind }),
  success: (text: string) => toast.show(text, "success"),
  error: (text: string) => toast.show(text, "error"),
};

export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<Msg | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    listener = (m) => {
      setMsg(m);
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          Animated.timing(opacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }).start(() => setMsg(null)),
        2600,
      );
    };
    return () => {
      listener = null;
      clearTimeout(timer);
    };
  }, [opacity]);

  if (!msg) return null;
  const dot =
    msg.kind === "error"
      ? c.danger
      : msg.kind === "success"
        ? c.success
        : c.primary;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: 16,
        right: 16,
        opacity,
        zIndex: 1000,
      }}
      accessibilityLiveRegion="polite"
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: c.card,
          borderColor: c.border,
          borderWidth: 1,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }}
      >
        <View
          style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }}
        />
        <Text
          style={{ color: c.text, fontSize: 14, fontWeight: "600", flex: 1 }}
        >
          {msg.text}
        </Text>
      </View>
    </Animated.View>
  );
}
