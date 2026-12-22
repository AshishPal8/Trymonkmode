import React from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertTriangle, type LucideIcon } from "lucide-react-native";
import { create } from "zustand";
import { alpha, useColors } from "../../lib/theme";
import { hapticFeedback } from "../../lib/haptics";

interface ConfirmOpts {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}
export interface SheetAction {
  label: string;
  icon?: LucideIcon;
  destructive?: boolean;
  onPress: () => void;
}
type DialogState =
  | { kind: "confirm"; opts: ConfirmOpts; resolve: (ok: boolean) => void }
  | {
      kind: "actions";
      title: string;
      subtitle?: string;
      actions: SheetAction[];
    }
  | null;

const useDialogStore = create<{ dialog: DialogState }>(() => ({
  dialog: null,
}));
const close = () => useDialogStore.setState({ dialog: null });

/** Our own confirm modal (instead of the system alert). Resolves true on confirm. */
export function confirm(opts: ConfirmOpts): Promise<boolean> {
  hapticFeedback.warning();
  return new Promise((resolve) =>
    useDialogStore.setState({ dialog: { kind: "confirm", opts, resolve } }),
  );
}

/** Delete confirm with the standard wording. Runs `onYes` when confirmed. */
export async function confirmDelete(
  what: string,
  name: string,
  onYes: () => void,
  extra?: string,
) {
  const ok = await confirm({
    title: `Delete ${what}?`,
    message: `"${name}" will be deleted${extra ? ` ${extra}` : ""}. This can't be undone.`,
    confirmLabel: "Delete",
    destructive: true,
  });
  if (ok) onYes();
}

/** Bottom list of actions (long-press menus). */
export function showActions(
  title: string,
  actions: SheetAction[],
  subtitle?: string,
) {
  hapticFeedback.medium();
  useDialogStore.setState({
    dialog: { kind: "actions", title, subtitle, actions },
  });
}

export function DialogHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const dialog = useDialogStore((s) => s.dialog);
  if (!dialog) return null;

  if (dialog.kind === "confirm") {
    const { opts, resolve } = dialog;
    const done = (ok: boolean) => {
      close();
      resolve(ok);
    };
    const tint = opts.destructive ? c.danger : c.primary;
    return (
      <Modal
        visible
        transparent
        animationType="fade"
        onRequestClose={() => done(false)}
        statusBarTranslucent
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 28,
          }}
        >
          <Pressable
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: c.overlay,
            }}
            onPress={() => done(false)}
            accessibilityLabel="Cancel"
          />
          <View
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: 360,
              borderRadius: 26,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.isDark ? "#0d0d11" : "#fff",
              padding: 22,
              alignItems: "center",
              gap: 10,
            }}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: alpha(tint, 0.14),
                marginBottom: 4,
              }}
            >
              <AlertTriangle size={24} color={tint} />
            </View>
            <Text
              style={{
                color: c.text,
                fontSize: 18,
                fontWeight: "800",
                textAlign: "center",
              }}
              accessibilityRole="header"
            >
              {opts.title}
            </Text>
            {opts.message ? (
              <Text
                style={{
                  color: c.subtle,
                  fontSize: 14,
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                {opts.message}
              </Text>
            ) : null}
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                marginTop: 10,
                alignSelf: "stretch",
              }}
            >
              <TouchableOpacity
                onPress={() => done(false)}
                accessibilityRole="button"
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: c.border,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{ color: c.text, fontWeight: "700", fontSize: 15 }}
                >
                  {opts.cancelLabel ?? "Cancel"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => done(true)}
                accessibilityRole="button"
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 14,
                  backgroundColor: tint,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}
                >
                  {opts.confirmLabel ?? "OK"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: c.overlay,
          }}
          onPress={close}
          accessibilityLabel="Close"
        />
        <View style={{ margin: 12, marginBottom: insets.bottom + 12, gap: 10 }}>
          <View
            style={{
              borderRadius: 22,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.isDark ? "#0d0d11" : "#fff",
              overflow: "hidden",
            }}
          >
            <View
              style={{
                paddingVertical: 14,
                paddingHorizontal: 18,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  color: c.text,
                  fontWeight: "800",
                  fontSize: 15,
                  textAlign: "center",
                }}
              >
                {dialog.title}
              </Text>
              {dialog.subtitle ? (
                <Text
                  style={{
                    color: c.subtle,
                    fontSize: 12,
                    textAlign: "center",
                    marginTop: 2,
                  }}
                >
                  {dialog.subtitle}
                </Text>
              ) : null}
            </View>
            {dialog.actions.map((a, i) => {
              const Icon = a.icon;
              const color = a.destructive ? c.danger : c.text;
              return (
                <TouchableOpacity
                  key={a.label}
                  onPress={() => {
                    close();
                    a.onPress();
                  }}
                  accessibilityRole="button"
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 15,
                    paddingHorizontal: 18,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: c.border,
                  }}
                >
                  {Icon ? <Icon size={18} color={color} /> : null}
                  <Text style={{ color, fontWeight: "700", fontSize: 15 }}>
                    {a.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={close}
            accessibilityRole="button"
            style={{
              height: 52,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.isDark ? "#0d0d11" : "#fff",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: c.text, fontWeight: "800", fontSize: 15 }}>
              Cancel
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
