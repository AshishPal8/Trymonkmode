"use client";

import React, { useEffect, useState } from "react";
import { Crown, Plus, Swords } from "lucide-react";
import type { ChallengeListItem } from "@/lib/types";
import { useChallengeStore } from "@/stores/challengeStore";
import { useUserStore } from "@/stores/userStore";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { PageToolbar, ToolbarButton } from "@/components/layout/PageToolbar";
import { Button } from "@/components/ui/button";
import { isAdminRole } from "./challengeHelpers";
import { ChallengeCard } from "./components/ChallengeCard";
import { CreateChallengeModal } from "./components/CreateChallengeModal";
import { useBillingStore } from "@/stores/billingStore";
import { ChallengeDetailView } from "./ChallengeDetailView";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">{children}</div>
    </section>
  );
}

export function ChallengesView() {
  const { lists, isLoadingList, openId, detail, loadList, open, join } = useChallengeStore();
  const isAdmin = isAdminRole(useUserStore((s) => s.user.role));
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const isPro = useUserStore((s) => s.user.planTier) !== "free";
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const card = (c: ChallengeListItem, canJoin = false) => (
    <ChallengeCard
      key={c.id}
      challenge={c}
      onOpen={() => open(c.id)}
      action={canJoin && <Button onClick={() => join(c.id)}>Join</Button>}
    />
  );
  const isEmpty = !lists.joined.length && !lists.available.length;

  if (openId && detail) {
    return (
      <ModuleContainer>
        <ChallengeDetailView challenge={detail} />
      </ModuleContainer>
    );
  }

  return (
    <ModuleContainer>
      <PageToolbar
        title="Challenges"
        subtitle="Show up every day, together."
        left={
          <span className="text-xs font-medium text-muted-foreground">
            {lists.joined.length} joined · {lists.available.length} open
          </span>
        }
      >
        <ToolbarButton
          variant="outline"
          icon={isPro ? <Swords className="w-3.5 h-3.5 text-primary" /> : <Crown className="w-3.5 h-3.5 text-primary" />}
          label="Challenge friends"
          onClick={() => (isPro ? setIsCreatingCustom(true) : openUpgrade("Creating your own challenges with friends is part of Monk Pro."))}
        />
        {isAdmin && <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="New public challenge" onClick={() => setIsCreating(true)} />}
      </PageToolbar>

      {lists.joined.length > 0 && <Section title="Your challenges">{lists.joined.map((c) => card(c))}</Section>}

      {lists.available.length > 0 && <Section title="Join a challenge">{lists.available.map((c) => card(c, true))}</Section>}

      {isEmpty && (
        <div className="py-14 text-center text-xs text-muted-foreground ios-card rounded-3xl border border-dashed border-border">
          <Swords className="w-7 h-7 mx-auto mb-2 opacity-50" />
          {isLoadingList ? "Loading…" : "No challenges running right now. New ones are coming soon."}
        </div>
      )}

      {isCreating && <CreateChallengeModal onClose={() => setIsCreating(false)} />}
      {isCreatingCustom && <CreateChallengeModal custom onClose={() => setIsCreatingCustom(false)} />}
    </ModuleContainer>
  );
}
