"use client";

import React, { useState } from "react";
import { Trophy, Users } from "lucide-react";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { PageToolbar, TOOLBAR_CONTROL } from "@/components/layout/PageToolbar";
import { CustomSelect } from "@/components/ui/select";
import type { LeaderboardSort } from "@/lib/types";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useSocialStore } from "@/stores/socialStore";
import { FriendsTab } from "./FriendsTab";
import { GlobalLeaderboardTab, LEADERBOARD_SORTS } from "./GlobalLeaderboardTab";

type Tab = "friends" | "leaderboard";

/** Leaderboard page: your friends, and every user ranked. */
export function LeaderboardView() {
  const [tab, setTab] = useState<Tab>("friends");
  const [sort, setSort] = useState<LeaderboardSort>("xp");
  const requests = useSocialStore((s) => s.friendsData.incoming.length);

  return (
    <ModuleContainer>
      <PageToolbar
        title="Leaderboard"
        subtitle="You and your friends, side by side."
        left={
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: "friends", label: "Friends", icon: <Users className="w-3.5 h-3.5" />, badge: requests },
              { value: "leaderboard", label: "Leaderboard", icon: <Trophy className="w-3.5 h-3.5" /> },
            ]}
          />
        }
      >
        {tab === "leaderboard" && (
          <CustomSelect
            className={`${TOOLBAR_CONTROL} w-24 sm:w-36`}
            value={sort}
            onChange={(v) => setSort(v as LeaderboardSort)}
            options={LEADERBOARD_SORTS}
          />
        )}
      </PageToolbar>

      {tab === "friends" ? <FriendsTab /> : <GlobalLeaderboardTab key={sort} sort={sort} />}
    </ModuleContainer>
  );
}
