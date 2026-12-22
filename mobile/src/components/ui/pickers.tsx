import React from "react";
import { Platform, View } from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Calendar, Clock } from "lucide-react-native";
import { ymd } from "../../lib/date";
import { useColors } from "../../lib/theme";
import { FieldLabel, SelectBox } from "./kit";

const toDate = (day: string) => new Date(`${day}T12:00:00`);
const fromTime = (t: string) => {
  const d = new Date();
  const [h, m] = (t || "09:00").split(":").map(Number);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
};
const hhmm = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const prettyDate = (day: string) =>
  toDate(day).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** Date field: native compact picker on iOS, the system dialog on Android. */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const c = useColors();
  if (Platform.OS === "ios") {
    return (
      <View style={{ flex: 1 }}>
        <FieldLabel>{label}</FieldLabel>
        <View
          style={{
            height: 46,
            justifyContent: "center",
            alignItems: "flex-start",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.isDark ? "#0b0b0e" : "#fff",
            paddingHorizontal: 4,
          }}
        >
          <DateTimePicker
            value={toDate(value)}
            mode="date"
            display="compact"
            themeVariant={c.isDark ? "dark" : "light"}
            accentColor={c.primary}
            onChange={(_: DateTimePickerEvent, d?: Date) =>
              d && onChange(ymd(d))
            }
          />
        </View>
      </View>
    );
  }
  return (
    <SelectBox
      label={label}
      value={prettyDate(value)}
      icon={<Calendar size={16} color={c.primary} />}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: toDate(value),
          mode: "date",
          onChange: (e, d) => e.type === "set" && d && onChange(ymd(d)),
        })
      }
    />
  );
}

/** Time field (24h "HH:MM"). Empty value shows `placeholder`. */
export function TimeField({
  label,
  value,
  onChange,
  placeholder = "No time",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const c = useColors();
  if (Platform.OS === "ios" && value) {
    return (
      <View style={{ flex: 1 }}>
        <FieldLabel>{label}</FieldLabel>
        <View
          style={{
            height: 46,
            justifyContent: "center",
            alignItems: "flex-start",
            borderRadius: 14,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.isDark ? "#0b0b0e" : "#fff",
            paddingHorizontal: 4,
          }}
        >
          <DateTimePicker
            value={fromTime(value)}
            mode="time"
            display="compact"
            themeVariant={c.isDark ? "dark" : "light"}
            accentColor={c.primary}
            onChange={(_: DateTimePickerEvent, d?: Date) =>
              d && onChange(hhmm(d))
            }
          />
        </View>
      </View>
    );
  }
  return (
    <SelectBox
      label={label}
      value={value || placeholder}
      icon={<Clock size={16} color={c.primary} />}
      onPress={() => {
        if (Platform.OS === "ios") onChange("09:00");
        else
          DateTimePickerAndroid.open({
            value: fromTime(value),
            mode: "time",
            is24Hour: true,
            onChange: (e, d) => e.type === "set" && d && onChange(hhmm(d)),
          });
      }}
    />
  );
}
