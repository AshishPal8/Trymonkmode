import React, { useEffect, useMemo, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Bus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Receipt,
  ShoppingBag,
  Trash2,
  Tv,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { addDays, todayStr, ymd } from "../../lib/date";
import { FONT, TINT, alpha, useColors } from "../../lib/theme";
import { useFinanceStore, type Transaction } from "../../stores/moduleStores";
import {
  Card,
  Empty,
  ErrorRow,
  IconBox,
  Mono,
  RowCard,
  Screen,
  Segmented,
} from "../../components/ui/kit";
import { confirmDelete, showActions } from "../../components/ui/Dialog";

type Frame = "daily" | "monthly" | "yearly" | "all";
type Kind = "all" | "expense" | "income";
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const CAT_ICON: Record<string, { icon: LucideIcon; color: string }> = {
  Food: { icon: Utensils, color: TINT.amber },
  Transport: { icon: Bus, color: TINT.blue },
  Shopping: { icon: ShoppingBag, color: TINT.pink },
  Bills: { icon: Receipt, color: TINT.orange },
  Subscriptions: { icon: Tv, color: TINT.violet },
  Health: { icon: HeartPulse, color: TINT.rose },
  Salary: { icon: Briefcase, color: TINT.emerald },
};

export default function FinanceScreen() {
  const c = useColors();
  const { items, load, loading, error, remove } = useFinanceStore();
  const [frame, setFrame] = useState<Frame>("monthly");
  const [kind, setKind] = useState<Kind>("all");
  const [anchor, setAnchor] = useState(todayStr());

  useEffect(() => {
    load();
  }, [load]);

  const inFrame = (t: Transaction) =>
    frame === "all"
      ? true
      : frame === "daily"
        ? t.date === anchor
        : frame === "monthly"
          ? t.date.slice(0, 7) === anchor.slice(0, 7)
          : t.date.slice(0, 4) === anchor.slice(0, 4);
  const list = useMemo(
    () =>
      items
        .filter(inFrame)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            b.createdAt.localeCompare(a.createdAt),
        ),
    [items, frame, anchor],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  const income = list
    .filter((t) => t.type === "income")
    .reduce((n, t) => n + t.amount, 0);
  const spend = list
    .filter((t) => t.type === "expense")
    .reduce((n, t) => n + t.amount, 0);
  const shown = list.filter((t) => kind === "all" || t.type === kind);
  const label =
    frame === "all"
      ? "All time"
      : frame === "daily"
        ? new Date(`${anchor}T12:00:00`).toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })
        : frame === "monthly"
          ? new Date(`${anchor}T12:00:00`).toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })
          : anchor.slice(0, 4);
  const shift = (n: number) => {
    const d = new Date(`${anchor}T12:00:00`);
    if (frame === "daily") setAnchor(addDays(anchor, n));
    else if (frame === "monthly")
      setAnchor(ymd(new Date(d.getFullYear(), d.getMonth() + n, 1)));
    else if (frame === "yearly") setAnchor(`${d.getFullYear() + n}-01-01`);
  };
  const unit =
    frame === "daily"
      ? "Day"
      : frame === "monthly"
        ? "Month"
        : frame === "yearly"
          ? "Year"
          : "Total";

  return (
    <Screen
      title="Finance"
      onRefresh={load}
      refreshing={loading && items.length > 0}
    >
      <Card padding={10} radius={22}>
        <Segmented
          value={frame}
          onChange={setFrame}
          items={[
            { id: "daily", label: "Daily" },
            { id: "monthly", label: "Monthly" },
            { id: "yearly", label: "Yearly" },
            { id: "all", label: "All Time" },
          ]}
        />
        {frame !== "all" ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TouchableOpacity
              onPress={() => shift(-1)}
              accessibilityLabel="Previous"
              style={{ padding: 9, borderRadius: 10, backgroundColor: c.muted }}
            >
              <ChevronLeft size={16} color={c.text} />
            </TouchableOpacity>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                height: 36,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: c.border,
              }}
            >
              <Calendar size={14} color={c.primary} />
              <Text
                style={{
                  color: c.text,
                  fontFamily: FONT.monoBold,
                  fontSize: 13,
                }}
              >
                {label}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => shift(1)}
              accessibilityLabel="Next"
              style={{ padding: 9, borderRadius: 10, backgroundColor: c.muted }}
            >
              <ChevronRight size={16} color={c.text} />
            </TouchableOpacity>
          </View>
        ) : null}
      </Card>

      <Card>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <Text
            style={{
              color: c.subtle,
              fontSize: 12,
              fontWeight: "800",
              letterSpacing: 1,
              flex: 1,
            }}
          >
            {label.toUpperCase()} NET BALANCE
          </Text>
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: c.primarySoft,
            }}
          >
            <Text
              style={{ color: c.primary, fontSize: 11, fontFamily: FONT.mono }}
            >
              {list.length} TRANSACTIONS
            </Text>
          </View>
        </View>
        <Mono
          style={{
            fontSize: 34,
            color: income - spend < 0 ? c.danger : c.text,
          }}
        >
          {(income - spend < 0 ? "−" : "") + inr(Math.abs(income - spend))}
        </Mono>
        <View style={{ flexDirection: "row", gap: 12, marginTop: 6 }}>
          {[
            {
              label: `${unit} spending`,
              value: spend,
              color: "#f26b4f",
              icon: <ArrowUpRight size={18} color="#fff" />,
            },
            {
              label: `${unit} income`,
              value: income,
              color: "#22c55e",
              icon: <ArrowDownLeft size={18} color="#fff" />,
            },
          ].map((x) => (
            <View
              key={x.label}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <IconBox color={x.color} size={38} radius={11} filled>
                {x.icon}
              </IconBox>
              <View>
                <Text
                  style={{
                    color: c.subtle,
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.6,
                  }}
                >
                  {x.label.toUpperCase()}
                </Text>
                <Text
                  style={{
                    color: c.text,
                    fontFamily: FONT.monoBold,
                    fontSize: 15,
                  }}
                >
                  {inr(x.value)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>
          Transactions
        </Text>
        <View style={{ width: 210 }}>
          <Segmented
            value={kind}
            onChange={setKind}
            items={[
              { id: "all", label: "All" },
              { id: "expense", label: "Expense" },
              { id: "income", label: "Income" },
            ]}
          />
        </View>
      </View>

      {error ? <ErrorRow text={error} onRetry={load} /> : null}
      {shown.length === 0 && !loading ? (
        <Empty
          emoji="💸"
          title="No transactions"
          text="Add what you spend or earn to see where your money goes."
        />
      ) : null}
      {shown.map((t) => {
        const meta = CAT_ICON[t.category] ?? { icon: Wallet, color: TINT.cyan };
        const Icon = meta.icon;
        return (
          <RowCard
            key={t.id}
            label={`${t.title}. Tap for options`}
            onPress={() =>
              showActions(
                t.title,
                [
                  {
                    label: "Delete transaction",
                    icon: Trash2,
                    destructive: true,
                    onPress: () =>
                      confirmDelete(
                        "transaction",
                        `${t.title} (${inr(t.amount)})`,
                        () => remove(t.id),
                      ),
                  },
                ],
                `${t.category} · ${inr(t.amount)}`,
              )
            }
          >
            <IconBox color={meta.color} size={40} radius={12}>
              <Icon size={18} color={meta.color} />
            </IconBox>
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                numberOfLines={1}
                style={{ color: c.text, fontWeight: "700", fontSize: 15 }}
              >
                {t.title}
              </Text>
              <Text style={{ color: c.subtle, fontSize: 12 }}>
                {new Date(`${t.date}T12:00:00`).toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}{" "}
                · {t.category}
                {t.id < 0 ? " · not synced" : ""}
              </Text>
            </View>
            <Text
              style={{
                color: t.type === "income" ? c.success : c.text,
                fontFamily: FONT.monoBold,
                fontSize: 14,
              }}
            >
              {t.type === "income" ? "+" : "−"}
              {inr(t.amount)}
            </Text>
          </RowCard>
        );
      })}
      <Text
        style={{
          color: alpha(c.subtle, 0.8),
          fontSize: 12,
          textAlign: "center",
        }}
      >
        Budgets, savings goals and repeating money are on the web app for now.
      </Text>
    </Screen>
  );
}
