import React, { useEffect, useState } from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import { Check, Swords, Users } from "lucide-react-native";
import { FONT, TINT, alpha, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { useChallengeStore, type Challenge } from "../../stores/socialStores";
import { Avatar } from "../../components/ui/Avatar";
import {
  Badge,
  Button,
  Card,
  Empty,
  ProgressBar,
  Screen,
  SectionLabel,
  Sheet,
} from "../../components/ui/kit";
import { confirm } from "../../components/ui/Dialog";

const WEB = "https://trymonkmode.in/app";
const MEDAL = ["🥇", "🥈", "🥉"];

function ChallengeCard({
  ch,
  onOpen,
}: {
  ch: Challenge;
  onOpen: (c: Challenge) => void;
}) {
  const c = useColors();
  const checkIn = useChallengeStore((s) => s.checkIn);
  const st = ch.myStanding;
  const doneToday = !!st && st.todayValue >= ch.dailyTarget;
  const canCheck = ch.phase === "active" && ch.metric === "manual";
  return (
    <TouchableOpacity
      onPress={() => onOpen(ch)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${ch.title}. Open challenge`}
    >
      <Card padding={16} radius={20}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              color: ch.phase === "active" ? TINT.emerald : c.subtle,
              fontSize: 12,
              fontWeight: "800",
            }}
          >
            {ch.phase === "active"
              ? `Day ${ch.dayNumber} of ${ch.durationDays}`
              : ch.phase === "upcoming"
                ? `Starts ${ch.startDate.slice(5)}`
                : "Ended"}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 3,
              marginLeft: "auto",
            }}
          >
            <Users size={12} color={c.subtle} />
            <Text style={{ color: c.subtle, fontSize: 12 }}>
              {ch.memberCount}
            </Text>
          </View>
        </View>
        <Text style={{ color: c.text, fontSize: 16.5, fontWeight: "800" }}>
          {ch.emoji} {ch.title}
        </Text>
        {st ? (
          <>
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  color: c.subtle,
                  fontSize: 12.5,
                  fontFamily: FONT.mono,
                }}
              >
                {st.daysDone}/{ch.durationDays} days done
                {st.streak ? ` · 🔥 ${st.streak}` : ""}
              </Text>
              <ProgressBar
                pct={(st.daysDone / Math.max(1, ch.durationDays)) * 100}
                color={TINT.emerald}
                height={6}
              />
            </View>
            {canCheck ? (
              doneToday ? (
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Check size={15} color={TINT.emerald} />
                  <Text
                    style={{
                      color: TINT.emerald,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    Done for today
                  </Text>
                </View>
              ) : (
                <Button
                  title="Check in for today"
                  size="sm"
                  onPress={() => checkIn(ch.id)}
                  full
                />
              )
            ) : (
              <Text style={{ color: c.subtle, fontSize: 12.5 }}>
                Counts itself from your {ch.metricLabel}.
              </Text>
            )}
          </>
        ) : (
          <Text numberOfLines={2} style={{ color: c.subtle, fontSize: 13 }}>
            {ch.description}
          </Text>
        )}
      </Card>
    </TouchableOpacity>
  );
}

function ChallengeDetailSheet({
  id,
  onClose,
}: {
  id: number;
  onClose: () => void;
}) {
  const c = useColors();
  const myId = useUserStore((s) => s.user.id);
  const { details, loadDetail, join, leave, checkIn } = useChallengeStore();
  const d = details[id];
  useEffect(() => {
    loadDetail(id);
  }, [id, loadDetail]);
  if (!d) return <Text style={{ color: c.subtle }}>Loading…</Text>;
  const mine = d.leaderboard.find((r) => r.user.id === myId);
  const doneToday = !!mine && mine.standing.todayValue >= d.dailyTarget;
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: "800" }}>
          {d.emoji} {d.title}
        </Text>
        <Text style={{ color: c.subtle, fontSize: 14, lineHeight: 20 }}>
          {d.description}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Badge label={`${d.durationDays} days`} color={c.subtle} />
          <Badge
            label={d.phase === "active" ? `Day ${d.dayNumber}` : d.phase}
            color={d.phase === "active" ? TINT.emerald : c.subtle}
          />
          {d.isPrivate ? <Badge label="Private" color={TINT.violet} /> : null}
        </View>
      </View>

      {d.isMember ? (
        d.canCheckIn && d.metric === "manual" ? (
          doneToday ? (
            <Text style={{ color: TINT.emerald, fontWeight: "700" }}>
              ✓ You checked in today
            </Text>
          ) : (
            <Button title="Check in for today" onPress={() => checkIn(d.id)} />
          )
        ) : null
      ) : d.phase !== "ended" ? (
        <Button title="Join challenge" onPress={() => join(d.id)} />
      ) : null}

      <Text
        style={{
          color: c.subtle,
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 1,
        }}
      >
        STANDINGS
      </Text>
      {d.leaderboard.length ? (
        d.leaderboard.slice(0, 30).map((r) => {
          const me = r.user.id === myId;
          return (
            <View
              key={r.user.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                padding: 10,
                borderRadius: 14,
                backgroundColor: me ? alpha(c.primary, 0.1) : "transparent",
              }}
            >
              <Text
                style={{
                  width: 26,
                  textAlign: "center",
                  fontSize: r.rank <= 3 ? 18 : 12.5,
                  color: c.subtle,
                  fontFamily: FONT.monoBold,
                }}
              >
                {r.rank <= 3 ? MEDAL[r.rank - 1] : `#${r.rank}`}
              </Text>
              <Avatar name={r.user.name} uri={r.user.avatar} size={34} />
              <Text
                numberOfLines={1}
                style={{ color: c.text, fontWeight: "700", flex: 1 }}
              >
                {me ? "You" : r.user.name}
              </Text>
              <Text
                style={{
                  color: c.text,
                  fontFamily: FONT.monoBold,
                  fontSize: 13,
                }}
              >
                {r.standing.daysDone}d
              </Text>
            </View>
          );
        })
      ) : (
        <Text style={{ color: c.subtle }}>No one yet. Be the first.</Text>
      )}

      {d.isMember && !d.isOwner ? (
        <Button
          title="Leave challenge"
          variant="ghost"
          onPress={async () => {
            if (
              await confirm({
                title: "Leave challenge?",
                message: "Your progress in it will be removed.",
                confirmLabel: "Leave",
                destructive: true,
              })
            ) {
              await leave(d.id);
              onClose();
            }
          }}
        />
      ) : null}
    </>
  );
}

export default function ChallengesScreen() {
  const c = useColors();
  const { joined, available, load, loading } = useChallengeStore();
  const [open, setOpen] = useState<Challenge | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen
      title="Challenges"
      onRefresh={load}
      refreshing={loading && joined.length + available.length > 0}
    >
      {joined.length ? (
        <>
          <SectionLabel>Your challenges</SectionLabel>
          {joined.map((ch) => (
            <ChallengeCard key={ch.id} ch={ch} onOpen={setOpen} />
          ))}
        </>
      ) : null}

      {available.length ? (
        <>
          <SectionLabel>Join a challenge</SectionLabel>
          {available.map((ch) => (
            <ChallengeCard key={ch.id} ch={ch} onOpen={setOpen} />
          ))}
        </>
      ) : null}

      {!joined.length && !available.length && !loading ? (
        <Empty
          emoji="⚔️"
          title="No challenges right now"
          text="New ones show up here. You can also challenge friends on the web."
        />
      ) : null}

      <TouchableOpacity
        onPress={() => Linking.openURL(WEB)}
        accessibilityRole="link"
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          paddingVertical: 8,
        }}
      >
        <Swords size={14} color={c.subtle} />
        <Text style={{ color: c.subtle, fontSize: 13 }}>
          Challenge friends privately on the web app
        </Text>
      </TouchableOpacity>

      <Sheet visible={!!open} onClose={() => setOpen(null)} title="Challenge">
        {open ? (
          <ChallengeDetailSheet
            key={open.id}
            id={open.id}
            onClose={() => setOpen(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
