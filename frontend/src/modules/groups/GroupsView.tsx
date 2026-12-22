"use client";

import React, { useEffect, useState } from "react";
import { Plus, UsersRound } from "lucide-react";
import { useGroupStore } from "@/stores/groupStore";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { PageToolbar, ToolbarButton } from "@/components/layout/PageToolbar";
import { GroupCard } from "./components/GroupCard";
import { GroupFormModal } from "./components/GroupFormModal";
import { GroupDetailView } from "./GroupDetailView";

export function GroupsView() {
  const { groups, isLoading, openId, detail, loadGroups, open } = useGroupStore();
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  if (openId && detail) {
    return (
      <ModuleContainer>
        <GroupDetailView group={detail} />
      </ModuleContainer>
    );
  }

  return (
    <ModuleContainer>
      <PageToolbar
        title="Groups"
        subtitle="Small groups with one weekly goal." left={<span className="text-xs font-medium text-muted-foreground">{groups.length} {groups.length === 1 ? "group" : "groups"}</span>}>
        <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="New group" onClick={() => setIsCreating(true)} />
      </PageToolbar>

      {groups.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {groups.map((g) => (
            <GroupCard key={g.id} group={g} onOpen={() => open(g.id)} />
          ))}
        </div>
      ) : (
        <div className="py-14 text-center text-xs text-muted-foreground ios-card rounded-3xl border border-dashed border-border">
          <UsersRound className="w-7 h-7 mx-auto mb-2 opacity-50" />
          {isLoading ? "Loading…" : "No groups yet. Start one with 2–10 friends and a weekly goal."}
        </div>
      )}

      {isCreating && <GroupFormModal group={null} onClose={() => setIsCreating(false)} />}
    </ModuleContainer>
  );
}
