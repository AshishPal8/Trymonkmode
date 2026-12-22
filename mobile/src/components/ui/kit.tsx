/**
 * Building blocks that match the web app's mobile view: ios-card cards,
 * pill buttons, segmented tabs, uppercase labels, Geist Mono numbers.
 */
import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, X } from "lucide-react-native";
import { FONT, alpha, useColors } from "../../lib/theme";
import { AppHeader, HEADER_HEIGHT } from "../navigation/AppHeader";
import { OfflineBanner } from "../navigation/OfflineBanner";

/** Room at the bottom so content clears the floating dock. */
export const DOCK_SPACE = 104;

export function Screen({
  title,
  children,
  onRefresh,
  refreshing,
}: {
  title: string;
  children: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: insets.top + HEADER_HEIGHT + 16,
          paddingHorizontal: 18,
          paddingBottom: DOCK_SPACE + insets.bottom + 8,
          gap: 16,
        }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={c.primary}
              progressViewOffset={insets.top + HEADER_HEIGHT}
            />
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
      >
        <OfflineBanner />
        {children}
      </ScrollView>
      <AppHeader title={title} />
    </View>
  );
}

/** Big page title + one-line description (web PageHeader). */
export function PageTitle({
  title,
  description,
  badge,
}: {
  title: string;
  description?: string;
  badge?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Text
          style={{
            color: c.text,
            fontSize: 25,
            fontWeight: "800",
            letterSpacing: -0.6,
          }}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {badge}
      </View>
      {description ? (
        <Text style={{ color: c.subtle, fontSize: 13, lineHeight: 18 }}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}

/** The web's `.ios-card`: soft gradient, hairline border, top highlight. */
export function Card({
  children,
  style,
  radius = 24,
  padding = 18,
  tint,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  padding?: number;
  tint?: string;
}) {
  const c = useColors();
  return (
    <View
      style={[
        {
          borderRadius: radius,
          borderWidth: 1,
          borderColor: tint ? alpha(tint, 0.35) : c.border,
          shadowColor: "#000",
          shadowOpacity: c.isDark ? 0.55 : 0.06,
          shadowRadius: c.isDark ? 18 : 14,
          shadowOffset: { width: 0, height: 10 },
          elevation: 6,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={
          tint
            ? [
                alpha(tint, c.isDark ? 0.14 : 0.08),
                alpha(tint, c.isDark ? 0.05 : 0.03),
              ]
            : [c.cardFrom, c.cardTo]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: radius - 1,
          padding,
          gap: 12,
          borderTopWidth: 1,
          borderTopColor: c.highlight,
        }}
      >
        {children}
      </LinearGradient>
    </View>
  );
}

type BtnVariant = "primary" | "outline" | "ghost" | "danger" | "soft";
export function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  disabled,
  loading,
  size = "md",
  style,
  full,
  iconOnly,
}: {
  title: string;
  onPress: () => void;
  variant?: BtnVariant;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  size?: "sm" | "md" | "lg";
  style?: StyleProp<ViewStyle>;
  full?: boolean;
  iconOnly?: boolean;
}) {
  const c = useColors();
  const bg =
    variant === "primary"
      ? c.primary
      : variant === "danger"
        ? c.danger
        : variant === "outline"
          ? c.card
          : variant === "soft"
            ? c.primarySoft
            : "transparent";
  const fg =
    variant === "primary" || variant === "danger"
      ? "#fff"
      : variant === "soft"
        ? c.primary
        : variant === "ghost"
          ? c.subtle
          : c.text;
  const h = size === "sm" ? 34 : size === "lg" ? 50 : 42;
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading) }}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          backgroundColor: bg,
          borderRadius: 14,
          paddingHorizontal: size === "sm" ? 12 : 16,
          height: h,
          opacity: disabled ? 0.45 : 1,
          alignSelf: full ? "stretch" : "auto",
        },
        variant === "outline" && { borderWidth: 1, borderColor: c.border },
        variant === "primary" && {
          shadowColor: c.primary,
          shadowOpacity: 0.3,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon}
      {iconOnly ? null : (
        <Text
          style={{
            color: fg,
            fontWeight: "700",
            fontSize: size === "sm" ? 13 : 14,
          }}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

/** Round icon-only button (edit / delete on rows). */
export function IconButton({
  icon,
  onPress,
  label,
  style,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.6}
      style={[{ padding: 6, borderRadius: 10 }, style]}
    >
      {icon}
    </TouchableOpacity>
  );
}

export interface SegItem<T extends string> {
  id: T;
  label: string;
  icon?: (color: string) => React.ReactNode;
  count?: number;
}
/** The web's pill tab strip (Today 3 / Upcoming 1 / Inbox 5). */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  scroll,
}: {
  items: SegItem<T>[];
  value: T;
  onChange: (v: T) => void;
  scroll?: boolean;
}) {
  const c = useColors();
  const inner = items.map((it) => {
    const on = it.id === value;
    const color = on ? "#fff" : c.subtle;
    return (
      <TouchableOpacity
        key={it.id}
        onPress={() => onChange(it.id)}
        activeOpacity={0.75}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 13,
          height: 34,
          borderRadius: 12,
          backgroundColor: on ? c.primary : "transparent",
          flexGrow: scroll ? 0 : 1,
          justifyContent: "center",
        }}
      >
        {it.icon?.(color)}
        <Text
          style={{
            color: on ? "#fff" : c.subtle,
            fontWeight: on ? "700" : "600",
            fontSize: 13,
          }}
        >
          {it.label}
        </Text>
        {it.count !== undefined ? (
          <View
            style={{
              paddingHorizontal: 6,
              borderRadius: 6,
              backgroundColor: on ? "rgba(255,255,255,0.22)" : c.muted,
            }}
          >
            <Text
              style={{
                color: on ? "#fff" : c.subtle,
                fontSize: 11,
                fontWeight: "700",
                fontFamily: FONT.mono,
              }}
            >
              {it.count}
            </Text>
          </View>
        ) : null}
      </TouchableOpacity>
    );
  });
  const box: ViewStyle = {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
  };
  return scroll ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={box}
      accessibilityRole="tablist"
    >
      {inner}
    </ScrollView>
  ) : (
    <View style={box} accessibilityRole="tablist">
      {inner}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  color?: string;
  icon?: React.ReactNode;
}) {
  const c = useColors();
  const tint = color ?? c.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 12,
        height: 32,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: active ? tint : c.border,
        backgroundColor: active ? tint : c.muted,
      }}
    >
      {icon}
      <Text
        style={{
          color: active ? "#fff" : c.text,
          fontSize: 13,
          fontWeight: active ? "700" : "600",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Small coloured pill (P1, Daily, Meeting, PRO …). */
export function Badge({
  label,
  color,
  mono,
  icon,
}: {
  label: string;
  color?: string;
  mono?: boolean;
  icon?: React.ReactNode;
}) {
  const c = useColors();
  const tint = color ?? c.primary;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 7,
        backgroundColor: alpha(tint, 0.14),
      }}
    >
      {icon}
      <Text
        style={{
          color: tint,
          fontSize: 11,
          fontWeight: "700",
          fontFamily: mono ? FONT.mono : undefined,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/** Square tinted icon tile (web: p-2 rounded-xl). */
export function IconBox({
  children,
  color,
  size = 40,
  radius = 12,
  filled,
}: {
  children: React.ReactNode;
  color: string;
  size?: number;
  radius?: number;
  filled?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: filled ? color : alpha(color, 0.14),
        borderWidth: filled ? 0 : 1,
        borderColor: alpha(color, 0.22),
      }}
    >
      {children}
    </View>
  );
}

export function SectionLabel({
  children,
  right,
  icon,
  color,
}: {
  children: React.ReactNode;
  right?: React.ReactNode;
  icon?: React.ReactNode;
  color?: string;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          flexShrink: 1,
        }}
      >
        {icon}
        <Text
          style={{
            color: color ?? c.subtle,
            fontSize: 12,
            fontWeight: "800",
            textTransform: "uppercase",
            letterSpacing: 1,
          }}
        >
          {children}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function Mono({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <Text
      style={[
        { color: c.text, fontFamily: FONT.monoBold, fontSize: 26 },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function CheckCircle({
  checked,
  onPress,
  label,
  color,
  size = 24,
}: {
  checked: boolean;
  onPress: () => void;
  label: string;
  color?: string;
  size?: number;
}) {
  const c = useColors();
  const tint = color ?? c.success;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: checked ? tint : alpha(c.subtle, 0.7),
        backgroundColor: checked ? tint : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked ? (
        <Check size={size * 0.6} color="#fff" strokeWidth={3} />
      ) : null}
    </Pressable>
  );
}

/** Uppercase field label like the web forms. */
export function FieldLabel({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return (
    <Text
      style={{
        color: c.subtle,
        fontSize: 11,
        fontWeight: "800",
        textTransform: "uppercase",
        letterSpacing: 1,
        marginBottom: 6,
      }}
    >
      {children}
    </Text>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const c = useColors();
  const { label, style, ...rest } = props;
  return (
    <View>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <TextInput
        placeholderTextColor={alpha(c.subtle, 0.7)}
        accessibilityLabel={label ?? rest.placeholder}
        style={[
          {
            color: c.text,
            backgroundColor: c.isDark ? "#0b0b0e" : "#fff",
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 15,
            borderWidth: 1,
            borderColor: c.border,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

/** Tappable box that looks like an input (opens a picker). */
export function SelectBox({
  label,
  value,
  onPress,
  icon,
}: {
  label?: string;
  value: string;
  onPress: () => void;
  icon?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ flex: 1 }}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? ""} ${value}`}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: c.isDark ? "#0b0b0e" : "#fff",
          borderRadius: 14,
          paddingHorizontal: 14,
          height: 46,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        {icon}
        <Text
          numberOfLines={1}
          style={{ color: c.text, fontSize: 14, fontWeight: "600", flex: 1 }}
        >
          {value}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/** Bottom sheet built on Modal. */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: "flex-end" }}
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
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View
          style={{
            backgroundColor: c.isDark ? "#0d0d11" : "#fff",
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderColor: c.border,
            borderWidth: 1,
            paddingTop: 18,
            paddingBottom: insets.bottom + 14,
            maxHeight: "90%",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              marginBottom: 14,
              paddingHorizontal: 20,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{ color: c.text, fontSize: 17, fontWeight: "800" }}
                accessibilityRole="header"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ color: c.subtle, fontSize: 12, marginTop: 2 }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{
                padding: 7,
                borderRadius: 999,
                backgroundColor: c.muted,
              }}
            >
              <X size={16} color={c.subtle} />
            </TouchableOpacity>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              gap: 14,
              paddingHorizontal: 20,
              paddingBottom: 6,
            }}
          >
            {children}
          </ScrollView>
          {footer ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Empty({
  emoji,
  title,
  text,
  action,
}: {
  emoji: string;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ alignItems: "center", paddingVertical: 26, gap: 6 }}>
      <Text style={{ fontSize: 32 }}>{emoji}</Text>
      <Text style={{ color: c.text, fontSize: 15, fontWeight: "700" }}>
        {title}
      </Text>
      <Text
        style={{
          color: c.subtle,
          fontSize: 13,
          textAlign: "center",
          maxWidth: 280,
        }}
      >
        {text}
      </Text>
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorRow({
  text,
  onRetry,
}: {
  text: string;
  onRetry: () => void;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
        borderRadius: 14,
        backgroundColor: c.muted,
      }}
    >
      <Text style={{ color: c.text, flex: 1, fontSize: 13 }}>{text}</Text>
      <Button title="Retry" onPress={onRetry} size="sm" variant="outline" />
    </View>
  );
}

export function ProgressBar({
  pct,
  color,
  height = 8,
}: {
  pct: number;
  color?: string;
  height?: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        height,
        borderRadius: height,
        backgroundColor: c.muted,
        overflow: "hidden",
      }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(100, pct))}%`,
          height: "100%",
          borderRadius: height,
          backgroundColor: color ?? c.primary,
        }}
      />
    </View>
  );
}

/** Row container used for list items (task rows, habit rows …). */
export function RowCard({
  children,
  onPress,
  style,
  label,
  tint,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  label?: string;
  tint?: string;
}) {
  const c = useColors();
  const box: StyleProp<ViewStyle> = [
    {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 13,
      paddingHorizontal: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: tint ? alpha(tint, 0.4) : c.border,
      backgroundColor: tint ? alpha(tint, 0.08) : c.isDark ? "#0e0e12" : "#fff",
    },
    style,
  ];
  if (!onPress) return <View style={box}>{children}</View>;
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={box}
    >
      {children}
    </TouchableOpacity>
  );
}
