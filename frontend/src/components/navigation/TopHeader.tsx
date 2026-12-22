"use client";

import React from "react";
import { Search } from "lucide-react";
import { useApp } from "@/lib/store";
import { AuraLogo } from "../brand/AuraLogo";
import { UserAvatar } from "../ui/UserAvatar";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";
import { useSearchStore } from "../search/searchStore";

/**
 * Thin top bar for phones and tablets, where there's no sidebar.
 * The page name is on the page itself, so this only holds the logo, search,
 * notifications and the profile menu.
 */
export function TopHeader() {
  const { user } = useApp();
  const openSearch = useSearchStore((s) => s.setOpen);

  return (
    <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 h-12 bg-background/85 backdrop-blur-md border-b border-border/60">
      <AuraLogo size="sm" />
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => openSearch(true)}
          aria-label="Search"
          className="h-8 w-8 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-muted cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>
        <NotificationBell />
        <UserMenu>
          <button type="button" aria-label="Profile menu" className="ml-1 rounded-xl cursor-pointer focus:outline-none">
            <UserAvatar name={user.name || "Member"} avatarUrl={user.avatar} size="sm" frame={user.avatarFrame} />
          </button>
        </UserMenu>
      </div>
    </header>
  );
}
