import React from "react";
import { Text, View } from "react-native";
import { CloudOff, RefreshCw } from "lucide-react-native";
import { alpha, useColors } from "../../lib/theme";
import { useSyncStore } from "../../lib/offline";

/** Shows when offline, or while saved-offline changes are being sent. */
export function OfflineBanner() {
  const c = useColors();
  const online = useSyncStore((s) => s.online);
  const pending = useSyncStore((s) => s.queue.length);
  const syncing = useSyncStore((s) => s.syncing);
  if (online && !pending) return null;
  const text = !online
    ? `You're offline. ${pending ? `${pending} ${pending === 1 ? "change" : "changes"} saved on this phone` : "Showing saved data"}, will sync when you're back online.`
    : syncing
      ? `Syncing ${pending} ${pending === 1 ? "change" : "changes"}…`
      : `${pending} ${pending === 1 ? "change" : "changes"} waiting to sync.`;
  const tint = online ? c.primary : c.warning;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: alpha(tint, 0.35),
        backgroundColor: alpha(tint, 0.1),
      }}
    >
      {online ? (
        <RefreshCw size={15} color={tint} />
      ) : (
        <CloudOff size={15} color={tint} />
      )}
      <Text
        style={{ color: c.text, fontSize: 12.5, flex: 1, fontWeight: "600" }}
      >
        {text}
      </Text>
    </View>
  );
}
