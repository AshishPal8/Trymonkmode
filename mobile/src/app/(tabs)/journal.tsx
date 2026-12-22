import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Heart,
  Send,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react-native";
import { addDays, todayStr } from "../../lib/date";
import { FONT, TINT, alpha, useColors } from "../../lib/theme";
import { mutate, tempId } from "../../lib/offline";
import { apiErrorMessage } from "../../lib/api";
import { useUserStore } from "../../stores/userStore";
import {
  useJournalStore,
  type JournalEntry,
  type Mood,
} from "../../stores/moduleStores";
import { Button, Card, Screen } from "../../components/ui/kit";
import { toast } from "../../components/ui/Toast";

const PROMPTS = [
  "What is one hard truth you embraced today that made you wiser?",
  "Where did you experience unexpected joy or peak flow today?",
  "If you could re-live one moment from today, which would you pick and why?",
  "What small win are you most proud of achieving today?",
  "What did you do today that brought you closer to your long-term vision?",
  "What is one limiting belief or stressor you let go of today?",
  "What is a key lesson today taught you about patience or discipline?",
  "How did you show kindness to yourself or someone else today?",
  "What is the most energizing conversation or insight you gained today?",
  "What is one exciting milestone you look forward to conquering tomorrow?",
];
const MOODS: { id: Mood; emoji: string; label: string }[] = [
  { id: "ecstatic", emoji: "🤩", label: "Ecstatic" },
  { id: "happy", emoji: "😊", label: "Happy" },
  { id: "neutral", emoji: "😐", label: "Neutral" },
  { id: "down", emoji: "😔", label: "Low" },
  { id: "stressed", emoji: "😤", label: "Stressed" },
];
const LINE = 34;
const dayIndex = (d: string) =>
  Math.floor(new Date(`${d}T12:00:00`).getTime() / 86400000);

/** A text box on ruled lines, in handwriting (the web's lined notebook). */
function LinedInput({
  value,
  onChangeText,
  placeholder,
  minLines = 6,
  color,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  minLines?: number;
  color: string;
}) {
  const c = useColors();
  const [h, setH] = useState(minLines * LINE);
  const lines = Math.max(minLines, Math.ceil(h / LINE));
  return (
    <View style={{ minHeight: minLines * LINE }}>
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, right: 0, top: 0 }}
      >
        {Array.from({ length: lines }, (_, i) => (
          <View
            key={i}
            style={{
              height: LINE,
              borderBottomWidth: 1,
              borderBottomColor: alpha(c.subtle, 0.18),
            }}
          />
        ))}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={alpha(c.subtle, 0.55)}
        multiline
        scrollEnabled={false}
        onContentSizeChange={(e) => setH(e.nativeEvent.contentSize.height)}
        style={{
          color,
          fontFamily: FONT.hand,
          fontSize: 23,
          lineHeight: LINE,
          paddingTop: 4,
          paddingBottom: 0,
          minHeight: minLines * LINE,
          textAlignVertical: "top",
        }}
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

export default function JournalScreen() {
  const c = useColors();
  const { items, load, loading, setItems } = useJournalStore();
  const addXP = useUserStore((s) => s.addXP);
  const today = todayStr();
  const [date, setDate] = useState(today);
  const entry = items.find((e) => e.date === date);
  const strip = useRef<ScrollView>(null);

  useEffect(() => {
    load();
  }, [load]);

  const days = useMemo(
    () => Array.from({ length: 21 }, (_, i) => addDays(today, i - 20)),
    [today],
  );
  const datesWithEntries = new Set(items.map((e) => e.date));
  // Journal streak: days in a row with an entry, ending today or yesterday.
  let streak = 0;
  for (
    let d = datesWithEntries.has(today) ? today : addDays(today, -1);
    datesWithEntries.has(d);
    d = addDays(d, -1)
  )
    streak++;

  return (
    <Screen
      title="Daily Journal"
      onRefresh={load}
      refreshing={loading && items.length > 0}
    >
      <Card padding={8} radius={22}>
        <ScrollView
          ref={strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 4 }}
          onContentSizeChange={() =>
            strip.current?.scrollToEnd({ animated: false })
          }
        >
          {days.map((d) => {
            const on = d === date;
            const dt = new Date(`${d}T12:00:00`);
            return (
              <TouchableOpacity
                key={d}
                onPress={() => setDate(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={dt.toDateString()}
                style={{
                  alignItems: "center",
                  width: 48,
                  paddingVertical: 9,
                  borderRadius: 14,
                  backgroundColor: on ? c.primary : "transparent",
                }}
              >
                <Text
                  style={{
                    color: on ? "#fff" : c.subtle,
                    fontSize: 11,
                    fontWeight: "800",
                  }}
                >
                  {dt
                    .toLocaleDateString("en-US", { weekday: "short" })
                    .toUpperCase()}
                </Text>
                <Text
                  style={{
                    color: on ? "#fff" : c.text,
                    fontSize: 17,
                    fontFamily: FONT.monoBold,
                    marginTop: 2,
                  }}
                >
                  {dt.getDate()}
                </Text>
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    marginTop: 4,
                    backgroundColor: datesWithEntries.has(d)
                      ? on
                        ? "#fff"
                        : TINT.emerald
                      : "transparent",
                  }}
                />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Card>

      {/* Remount the page per day so the form starts from that day's entry. */}
      <JournalPage
        key={`${date}-${entry?.id ?? "new"}`}
        date={date}
        entry={entry}
        streak={streak}
        onSaved={(saved, gained) => {
          const others = useJournalStore
            .getState()
            .items.filter((e) => e.date !== saved.date);
          setItems([saved, ...others]);
          if (gained) addXP(gained);
        }}
      />
    </Screen>
  );
}

function JournalPage({
  date,
  entry,
  streak,
  onSaved,
}: {
  date: string;
  entry?: JournalEntry;
  streak: number;
  onSaved: (e: JournalEntry, xp: number) => void;
}) {
  const c = useColors();
  const [rating, setRating] = useState(entry?.rating ?? 5);
  const [mood, setMood] = useState<Mood>(entry?.mood ?? "ecstatic");
  const [promptIdx, setPromptIdx] = useState(() => {
    const i = PROMPTS.indexOf(entry?.dailyPrompt ?? "");
    return i >= 0 ? i : dayIndex(date) % PROMPTS.length;
  });
  const [answer, setAnswer] = useState(entry?.dailyPromptAnswer ?? "");
  const [thoughts, setThoughts] = useState(entry?.howWasYourDay ?? "");
  const [g1, setG1] = useState(entry?.gratitude[0] ?? "");
  const [g2, setG2] = useState(entry?.gratitude[1] ?? "");
  const [proud, setProud] = useState(entry?.proudestAchievement ?? "");
  const [saving, setSaving] = useState(false);
  const ink = c.isDark ? "#e9e6dc" : "#1f2a44";
  const chars =
    thoughts.length + answer.length + g1.length + g2.length + proud.length;

  const save = async () => {
    if (!thoughts.trim() && !answer.trim())
      return toast.error("Write a few words about your day first.");
    setSaving(true);
    const body = {
      date,
      mood,
      rating,
      howWasYourDay: thoughts.trim() || answer.trim(),
      gratitude: [g1.trim(), g2.trim()].filter(Boolean),
      proudestAchievement: proud.trim() || undefined,
      dailyPrompt: PROMPTS[promptIdx],
      dailyPromptAnswer: answer.trim() || undefined,
      stickers: entry?.stickers?.length ? entry.stickers : ["star"],
      isLocked: false,
    };
    const local: JournalEntry = {
      id: entry?.id ?? tempId(),
      date,
      mood,
      rating,
      howWasYourDay: body.howWasYourDay,
      gratitude: body.gratitude,
      proudestAchievement: proud.trim(),
      tomorrowPriority: entry?.tomorrowPriority ?? "",
      dailyPrompt: PROMPTS[promptIdx],
      dailyPromptAnswer: answer.trim(),
      affirmation: entry?.affirmation ?? "",
      stickers: body.stickers,
      isLocked: false,
    };
    try {
      // The server saves one entry per day (create or update).
      const r = await mutate<any>("post", "/journal", body);
      const saved = r.data
        ? { ...local, id: Number(r.data.entry?.id ?? r.data.id ?? local.id) }
        : local;
      const xp = Number(r.data?.xpGained ?? 0);
      onSaved(saved, xp);
      toast.success(
        r.queued
          ? "Saved on this phone. Will sync when online."
          : `Journal saved${xp ? ` · +${xp} XP` : ""} 🔥`,
      );
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save your journal."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padding={20}>
      {/* Spiral holes on the left edge, like the web notebook */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: -6,
          top: 30,
          bottom: 30,
          justifyContent: "space-between",
        }}
      >
        {Array.from({ length: 8 }, (_, i) => (
          <View
            key={i}
            style={{
              width: 14,
              height: 5,
              borderRadius: 3,
              backgroundColor: alpha(c.subtle, 0.45),
            }}
          />
        ))}
      </View>

      <Text style={{ color: ink, fontFamily: FONT.handBold, fontSize: 32 }}>
        {new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        })}
      </Text>
      <View
        style={{ flexDirection: "row", gap: 4 }}
        accessibilityRole="adjustable"
        accessibilityLabel={`Day rating ${rating} of 5`}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity
            key={n}
            onPress={() => setRating(n)}
            hitSlop={4}
            accessibilityLabel={`${n} stars`}
          >
            <Star
              size={24}
              color="#fbbf24"
              fill={n <= rating ? "#fbbf24" : "transparent"}
            />
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {MOODS.map((m) => {
          const on = mood === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              onPress={() => setMood(m.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={m.label}
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: on ? TINT.amber : c.border,
                backgroundColor: on ? alpha(TINT.amber, 0.14) : c.muted,
              }}
            >
              <Text style={{ fontSize: 24 }}>{m.emoji}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View
        style={{
          padding: 16,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: alpha(TINT.amber, 0.35),
          backgroundColor: alpha(TINT.amber, 0.08),
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} color={TINT.amber} />
            <Text
              style={{ color: TINT.amber, fontWeight: "800", fontSize: 13.5 }}
            >
              Prompt of the Day
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setPromptIdx((promptIdx + 1) % PROMPTS.length)}
            accessibilityLabel="New prompt"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            <Shuffle size={12} color={c.subtle} />
            <Text style={{ color: c.subtle, fontSize: 12, fontWeight: "700" }}>
              New Prompt
            </Text>
          </TouchableOpacity>
        </View>
        <Text
          style={{
            color: c.text,
            fontSize: 16,
            fontWeight: "700",
            fontStyle: "italic",
            lineHeight: 22,
          }}
        >
          “{PROMPTS[promptIdx]}”
        </Text>
        <LinedInput
          value={answer}
          onChangeText={setAnswer}
          placeholder="Write your answer…"
          minLines={2}
          color={ink}
        />
      </View>

      <Text
        style={{
          color: c.subtle,
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 1,
        }}
      >
        THOUGHTS & FLOW OF THE DAY:
      </Text>
      <LinedInput
        value={thoughts}
        onChangeText={setThoughts}
        placeholder="How was your day?"
        minLines={7}
        color={ink}
      />

      <View
        style={{
          padding: 16,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: alpha(TINT.amber, 0.35),
          backgroundColor: alpha(TINT.amber, 0.06),
          gap: 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Heart size={15} color={TINT.amber} />
          <Text
            style={{ color: TINT.amber, fontWeight: "800", fontSize: 13.5 }}
          >
            Gratitude
          </Text>
        </View>
        <LinedInput
          value={g1}
          onChangeText={setG1}
          placeholder="I'm grateful for…"
          minLines={1}
          color={ink}
        />
        <LinedInput
          value={g2}
          onChangeText={setG2}
          placeholder="And for…"
          minLines={1}
          color={ink}
        />
      </View>

      <View
        style={{
          padding: 16,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: alpha(TINT.rose, 0.35),
          backgroundColor: alpha(TINT.rose, 0.06),
          gap: 4,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Trophy size={15} color={TINT.rose} />
          <Text style={{ color: TINT.rose, fontWeight: "800", fontSize: 13.5 }}>
            Proudest Achievement
          </Text>
        </View>
        <LinedInput
          value={proud}
          onChangeText={setProud}
          placeholder="Today I'm proud that…"
          minLines={2}
          color={ink}
        />
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderTopWidth: 1,
          borderTopColor: c.border,
          paddingTop: 12,
        }}
      >
        <Text style={{ color: c.subtle, fontFamily: FONT.mono, fontSize: 13 }}>
          {chars} chars
        </Text>
        <Text
          style={{
            color: TINT.orange,
            fontFamily: FONT.monoBold,
            fontSize: 13,
          }}
        >
          🔥 {streak}d Streak
        </Text>
      </View>
      <Button
        title={entry ? "Update Journal" : "Save Journal (+40 XP · Streak 🔥)"}
        icon={<Send size={15} color="#fff" />}
        onPress={save}
        loading={saving}
        full
      />
    </Card>
  );
}
