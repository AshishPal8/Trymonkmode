import React, { useEffect, useState } from "react";
import {
  Share,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Check,
  Eye,
  EyeOff,
  Hand,
  RefreshCw,
  Share2,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import { FONT, TINT, alpha, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import {
  useSocialStore,
  type Friend,
  type LeaderSort,
} from "../../stores/socialStores";
import { Avatar } from "../../components/ui/Avatar";
import {
  Badge,
  Button,
  Card,
  Empty,
  Screen,
  SectionLabel,
  Segmented,
} from "../../components/ui/kit";
import { confirm, showActions } from "../../components/ui/Dialog";

const SITE = "https://trymonkmode.in";
const MEDAL = ["🥇", "🥈", "🥉"];
const hm = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;

function FriendRow({ f }: { f: Friend }) {
  const c = useColors();
  const { nudge, removeFriend } = useSocialStore();
  const [now] = useState(() => Date.now());
  const focusing =
    !!f.stats?.focusingUntil &&
    new Date(f.stats.focusingUntil).getTime() > now;
  const more = () =>
    showActions(
      f.name,
      [
        { label: "Nudge", icon: Hand, onPress: () => nudge(f.id) },
        {
          label: "Remove friend",
          icon: UserMinus,
          destructive: true,
          onPress: async () => {
            if (
              await confirm({
                title: "Remove friend?",
                message: `${f.name} won't see your stats any more.`,
                confirmLabel: "Remove",
                destructive: true,
              })
            )
              removeFriend(f.id);
          },
        },
      ],
      f.username ? `@${f.username}` : undefined,
    );
  return (
    <TouchableOpacity
      onPress={more}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${f.name}. Tap for options`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 10,
      }}
    >
      <Avatar name={f.name} uri={f.avatar} size={42} />
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={{ color: c.text, fontSize: 15, fontWeight: "700" }}
        >
          {f.name}
        </Text>
        <Text
          style={{
            color: focusing ? TINT.emerald : c.subtle,
            fontSize: 12.5,
            marginTop: 1,
          }}
        >
          {focusing
            ? "● Focusing now"
            : f.stats
              ? `🔥 ${f.stats.streak} · L${f.stats.level} · ${hm(f.stats.weekFocusMinutes)} this week`
              : "Stats are private"}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function LeaderboardScreen() {
  const c = useColors();
  const myId = useUserStore((s) => s.user.id);
  const s = useSocialStore();
  const [tab, setTab] = useState<"leaderboard" | "friends">("leaderboard");
  const [sort, setSort] = useState<LeaderSort>("xp");
  const [username, setUsername] = useState("");

  useEffect(() => {
    useSocialStore.getState().load();
  }, []);
  useEffect(() => {
    useSocialStore.getState().loadBoard(sort);
  }, [sort]);

  const board = s.boards[sort];
  const value = (r: {
    stats: { xp: number; streak: number; weekFocusMinutes: number };
  }) =>
    sort === "xp"
      ? r.stats.xp.toLocaleString("en-IN")
      : sort === "streak"
        ? `${r.stats.streak}d`
        : hm(r.stats.weekFocusMinutes);
  const unit = sort === "xp" ? "XP" : sort === "streak" ? "streak" : "focus";
  const meInTop = board?.items.some((r) => r.user.id === myId);
  const invite = s.me?.inviteCode ? `${SITE}/?invite=${s.me.inviteCode}` : "";

  const onRefresh = () => {
    s.load();
    s.loadBoard(sort);
  };

  return (
    <Screen title="Leaderboard" onRefresh={onRefresh} refreshing={s.loading}>
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "leaderboard",
            label: "Leaderboard",
            icon: (col) => <Trophy size={14} color={col} />,
          },
          {
            id: "friends",
            label: "Friends",
            count: s.incoming.length ? s.incoming.length : undefined,
            icon: (col) => <Users size={14} color={col} />,
          },
        ]}
      />

      {tab === "leaderboard" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {(["xp", "streak", "focus"] as LeaderSort[]).map((k) => {
              const on = sort === k;
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => setSort(k)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={{
                    paddingHorizontal: 12,
                    height: 32,
                    borderRadius: 10,
                    justifyContent: "center",
                    backgroundColor: on ? c.primarySoft : "transparent",
                    borderWidth: 1,
                    borderColor: on ? alpha(c.primary, 0.4) : c.border,
                  }}
                >
                  <Text
                    style={{
                      color: on ? c.primary : c.subtle,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    {k === "xp"
                      ? "XP"
                      : k === "streak"
                        ? "Streak"
                        : "Focus (7 days)"}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <Text style={{ color: c.subtle, fontSize: 12, marginLeft: "auto" }}>
              {board ? `${board.total} monks` : ""}
            </Text>
          </View>

          {!board ? (
            <Text
              style={{
                color: c.subtle,
                textAlign: "center",
                paddingVertical: 20,
              }}
            >
              Loading…
            </Text>
          ) : (
            <Card padding={6} radius={22}>
              {board.items.map((r, i) => {
                const mine = r.user.id === myId;
                return (
                  <View
                    key={r.user.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 11,
                      paddingHorizontal: 10,
                      borderRadius: 16,
                      borderTopWidth: i && !mine ? 1 : 0,
                      borderTopColor: c.border,
                      backgroundColor: mine
                        ? alpha(c.primary, 0.1)
                        : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        width: 28,
                        textAlign: "center",
                        fontSize: r.rank <= 3 ? 20 : 13,
                        color: c.subtle,
                        fontFamily: FONT.monoBold,
                      }}
                    >
                      {r.rank <= 3 ? MEDAL[r.rank - 1] : `#${r.rank}`}
                    </Text>
                    <Avatar name={r.user.name} uri={r.user.avatar} size={38} />
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            color: c.text,
                            fontWeight: "700",
                            fontSize: 14.5,
                            flexShrink: 1,
                          }}
                        >
                          {r.user.name}
                        </Text>
                        {mine ? <Badge label="YOU" /> : null}
                      </View>
                      <Text style={{ color: c.subtle, fontSize: 12 }}>
                        {r.user.username ? `@${r.user.username} · ` : ""}🔥{" "}
                        {r.stats.streak} · L{r.stats.level}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text
                        style={{
                          color: c.text,
                          fontFamily: FONT.monoBold,
                          fontSize: 14,
                        }}
                      >
                        {value(r)}
                      </Text>
                      <Text style={{ color: c.subtle, fontSize: 10.5 }}>
                        {unit}
                      </Text>
                    </View>
                  </View>
                );
              })}
              {board.me && !meInTop ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 11,
                    paddingHorizontal: 10,
                    borderRadius: 16,
                    backgroundColor: alpha(c.primary, 0.1),
                    marginTop: 6,
                  }}
                >
                  <Text
                    style={{
                      width: 28,
                      textAlign: "center",
                      color: c.subtle,
                      fontFamily: FONT.monoBold,
                    }}
                  >
                    #{board.me.rank}
                  </Text>
                  <Avatar
                    name={board.me.user.name}
                    uri={board.me.user.avatar}
                    size={38}
                  />
                  <Text style={{ color: c.text, fontWeight: "700", flex: 1 }}>
                    You
                  </Text>
                  <Text style={{ color: c.text, fontFamily: FONT.monoBold }}>
                    {value(board.me)}
                  </Text>
                </View>
              ) : null}
            </Card>
          )}
        </>
      ) : (
        <>
          {/* Add a friend */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                height: 46,
                paddingHorizontal: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.card,
              }}
            >
              <Text style={{ color: c.subtle, fontSize: 15 }}>@</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Add by username"
                placeholderTextColor={alpha(c.subtle, 0.7)}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ flex: 1, color: c.text, fontSize: 15 }}
                accessibilityLabel="Friend's username"
                returnKeyType="send"
                onSubmitEditing={async () =>
                  (await s.sendRequest(username)) && setUsername("")
                }
              />
            </View>
            <Button
              title="Add"
              iconOnly
              icon={<UserPlus size={18} color="#fff" />}
              onPress={async () =>
                (await s.sendRequest(username)) && setUsername("")
              }
              disabled={!username.trim()}
              style={{ width: 46 }}
            />
          </View>

          {s.incoming.length ? (
            <>
              <SectionLabel>Requests · {s.incoming.length}</SectionLabel>
              <Card padding={6} radius={20}>
                {s.incoming.map((r) => (
                  <View
                    key={r.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 10,
                      paddingHorizontal: 10,
                    }}
                  >
                    <Avatar name={r.name} uri={r.avatar} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontWeight: "700" }}>
                        {r.name}
                      </Text>
                      {r.username ? (
                        <Text style={{ color: c.subtle, fontSize: 12 }}>
                          @{r.username}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => s.respond(r.id, false)}
                      accessibilityLabel={`Decline ${r.name}`}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: c.border,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <X size={16} color={c.subtle} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => s.respond(r.id, true)}
                      accessibilityLabel={`Accept ${r.name}`}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: c.primary,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Check size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          <SectionLabel>
            Friends{s.friends.length ? ` · ${s.friends.length}` : ""}
          </SectionLabel>
          {s.friends.length ? (
            <Card padding={4} radius={20}>
              {s.friends.map((f) => (
                <FriendRow key={f.id} f={f} />
              ))}
            </Card>
          ) : (
            <Empty
              emoji="🤝"
              title="No friends yet"
              text="Share your invite link. Friends keep each other going."
            />
          )}

          {s.outgoing.length ? (
            <Text style={{ color: c.subtle, fontSize: 12.5 }}>
              Waiting for: {s.outgoing.map((o) => o.name).join(", ")}
            </Text>
          ) : null}

          {/* Invite + privacy */}
          <Card padding={16} radius={20}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View>
                <Text style={{ color: c.subtle, fontSize: 12 }}>
                  Your username
                </Text>
                <Text
                  style={{ color: c.text, fontSize: 17, fontWeight: "800" }}
                >
                  @{s.me?.username ?? "…"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={async () =>
                  (await confirm({
                    title: "Make a new link?",
                    message: "Your old invite link will stop working.",
                    confirmLabel: "New link",
                  })) && s.resetInvite()
                }
                accessibilityLabel="Make a new invite link"
                hitSlop={8}
              >
                <RefreshCw size={17} color={c.subtle} />
              </TouchableOpacity>
            </View>
            <Button
              title="Share invite link"
              icon={<Share2 size={16} color="#fff" />}
              disabled={!invite}
              onPress={() =>
                Share.share({
                  message: `Join me on Try Monk Mode, let's keep each other focused: ${invite}`,
                })
              }
              full
            />
            <Text style={{ color: c.subtle, fontSize: 12 }}>
              Anyone who joins with it becomes your friend. You both get +100
              XP.
            </Text>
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
              {s.me?.statsVisibility === "private" ? (
                <EyeOff size={17} color={c.subtle} />
              ) : (
                <Eye size={17} color={TINT.emerald} />
              )}
              <Text
                style={{
                  color: c.text,
                  flex: 1,
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                Show my stats to friends
              </Text>
              <Switch
                value={s.me?.statsVisibility !== "private"}
                onValueChange={(v) => s.setVisibility(v ? "public" : "private")}
                trackColor={{ true: c.primary }}
                accessibilityLabel="Show my stats to friends"
              />
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
