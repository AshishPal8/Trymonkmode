"use client";

import { AccentPicker } from "./AccentPicker";
import { AvatarFramePicker, CalendarSyncCard } from "./ProExtras";

import React, { useState, useEffect } from "react";
import { useApp } from "@/lib/store";
import { ActiveModuleId } from "@/lib/types";
import {
  X,
  User,
  Sparkles,
  Sun,
  Moon,
  Bell,
  Volume2,
  Globe,
  Star,
  ShieldCheck,
  Flame,
  CheckCircle2,
  Save,
  Loader2,
  Laptop,
  Monitor,
  Smartphone,
  Info,
  ChevronRight,
  Award,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { triggerCelebrationConfetti } from "@/lib/utils";
import { UserAvatar } from "../ui/UserAvatar";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { ImageUpload } from "@/components/common/ImageUpload";
import { toast } from "@/components/ui/toast";
import { requestAndRegisterFCMToken } from "@/lib/firebase";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { BadgeCollection } from "@/modules/achievements/BadgeCollection";
import { BillingTab } from "@/components/billing/BillingTab";

const OS_INSTRUCTIONS = [
  {
    id: "mac",
    label: "macOS",
    icon: Laptop,
    badge: "Mac",
    steps: [
      "Open Apple Menu  > System Settings > Notifications.",
      "Find Google Chrome (or your active browser) in the list.",
      "Turn ON 'Allow Notifications' and choose Alert style: Banners or Alerts.",
      "Ensure Focus / Do Not Disturb is not muting incoming alerts.",
    ],
  },
  {
    id: "windows",
    label: "Windows",
    icon: Monitor,
    badge: "Win 10/11",
    steps: [
      "Open Windows Settings (Win + I) > System > Notifications.",
      "Ensure the master 'Notifications' toggle is switched ON.",
      "Scroll down to Google Chrome (or Edge / Brave) and switch ON.",
      "Ensure Focus Assist is disabled or allows priority alerts.",
    ],
  },
  {
    id: "android",
    label: "Android",
    icon: Smartphone,
    badge: "Android",
    steps: [
      "Long-press Chrome app icon > tap App Info ⓘ > Notifications.",
      "Switch ON 'All Google Chrome Notifications'.",
      "Ensure notifications for trymonkmode.in are set to Allowed.",
      "Verify Battery Optimization doesn't restrict the browser.",
    ],
  },
  {
    id: "ios",
    label: "iOS / iPadOS",
    icon: Smartphone,
    badge: "iOS 16.4+",
    steps: [
      "Open trymonkmode.in in Safari > tap the Share icon ⎋.",
      "Select 'Add to Home Screen' to install as Web App.",
      "Launch Try Monk Mode from your Home Screen.",
      "Open iOS Settings > Notifications > Try Monk Mode > Turn ON.",
    ],
  },
];

const REMINDER_LEAD_OPTIONS = [
  { value: 0, label: "At the time" },
  { value: 5, label: "5 min before" },
  { value: 10, label: "10 min before" },
  { value: 15, label: "15 min before" },
  { value: 30, label: "30 min before" },
  { value: 60, label: "1 hour before" },
];

export function UserProfileModal() {
  const {
    pages,
    isProfileModalOpen,
    closeProfileModal,
    user,
    theme,
    setTheme,
    updateUserProfile,
  } = useApp();

  const [activeTab, setActiveTab] = useState<
    "profile" | "preferences" | "favorites" | "badges" | "plan"
  >("profile");
  const [selectedOs, setSelectedOs] = useState<string>("mac");
  const [name, setName] = useState(user.name);
  const [title, setTitle] = useState(user.title);
  const [bio, setBio] = useState(user.bio || "");
  const [avatar, setAvatar] = useState(user.avatar);
  const [timezone, setTimezone] = useState(user.timezone || "UTC");
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user.notificationsEnabled ?? true,
  );
  const [emailNotifications, setEmailNotifications] = useState(
    user.emailNotifications ?? true,
  );
  const [soundEffects, setSoundEffects] = useState(user.soundEffects ?? true);
  const [reminderLead, setReminderLead] = useState(
    user.reminderLeadMinutes ?? 10,
  );
  const [selectedFavorites, setSelectedFavorites] = useState<ActiveModuleId[]>(
    user.favorites || [],
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleToggleNotifications = async (enabled: boolean) => {
    setNotificationsEnabled(enabled);
    updateUserProfile({ notificationsEnabled: enabled });

    if (enabled && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission !== "granted") {
        try {
          const perm = await Notification.requestPermission();
          if (perm === "granted") {
            await requestAndRegisterFCMToken();
            toast.success(
              "Push notifications enabled & device token registered!",
            );
          } else {
            toast.warning(
              "Please also allow notifications in browser permissions or OS settings.",
            );
          }
        } catch (err) {
          console.warn("Permission request error:", err);
        }
      } else {
        await requestAndRegisterFCMToken();
        toast.success("Push notifications active.");
      }
    } else if (!enabled) {
      toast.info("Push notifications turned off.");
    }
  };

  const handleToggleEmail = (enabled: boolean) => {
    setEmailNotifications(enabled);
    updateUserProfile({ emailNotifications: enabled });
  };

  type ReminderTypeKey =
    | "notifyTaskReminders"
    | "notifyEventReminders"
    | "notifyHabitReminders";
  const handleToggleReminderType = (key: ReminderTypeKey, enabled: boolean) => {
    updateUserProfile({ [key]: enabled });
  };

  const handleChangeReminderLead = (minutes: number) => {
    setReminderLead(minutes);
    updateUserProfile({ reminderLeadMinutes: minutes });
  };

  const restDays = user.restDays || [];
  const handleToggleRestDay = (dow: number) => {
    const next = restDays.includes(dow)
      ? restDays.filter((d) => d !== dow)
      : [...restDays, dow].slice(0, 2);
    updateUserProfile({ restDays: next });
  };

  const handleToggleSound = (enabled: boolean) => {
    setSoundEffects(enabled);
    updateUserProfile({ soundEffects: enabled });
  };

  useEffect(() => {
    setName(user.name);
    setTitle(user.title);
    setBio(user.bio || "");
    setAvatar(user.avatar);
    setTimezone(user.timezone || "UTC");
    setNotificationsEnabled(user.notificationsEnabled ?? true);
    setEmailNotifications(user.emailNotifications ?? true);
    setSoundEffects(user.soundEffects ?? true);
    setReminderLead(user.reminderLeadMinutes ?? 10);
    setSelectedFavorites(user.favorites || []);
  }, [user]);

  if (!isProfileModalOpen) return null;

  const handleToggleFavModule = (id: ActiveModuleId) => {
    setSelectedFavorites((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      updateUserProfile({
        name: name.trim(),
        title: title.trim(),
        bio: bio.trim(),
        avatar: avatar.trim(),
        timezone,
        theme,
        notificationsEnabled,
        emailNotifications,
        soundEffects,
        favorites: selectedFavorites,
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
      triggerCelebrationConfetti();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isProfileModalOpen}
      onClose={closeProfileModal}
      title="User Profile & Preferences"
      description="Manage personal details, theme, and shortcuts"
      icon={<User className="w-4 h-4" />}
      topAccentColor="var(--primary)"
      maxWidth="xl"
    >
      {/* Tab Navigation */}
      <div className="pt-1 pb-2 border-b border-border/60 overflow-x-auto no-scrollbar">
        <SegmentedTabs
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "profile", label: "Profile", icon: <User className="w-3.5 h-3.5" /> },
            { value: "preferences", label: "Preferences", icon: <Sparkles className="w-3.5 h-3.5" /> },
            { value: "favorites", label: "Favorites", icon: <Star className="w-3.5 h-3.5" /> },
            { value: "badges", label: "Badges", icon: <Award className="w-3.5 h-3.5" /> },
            { value: "plan", label: "Plan", icon: <Crown className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* Modal Body Form */}
      <form
        onSubmit={handleSave}
        className="pt-4 space-y-4 sm:overflow-y-auto sm:max-h-[65vh] sm:px-1.5 py-1"
      >
        {/* TAB 1: PROFILE DETAILS */}
        {activeTab === "profile" && (
          <div className="space-y-4">
            {/* User Identity Banner */}
            <div className="p-4 rounded-2xl bg-muted/60 border border-border">
              <div className="flex items-center gap-3.5">
                <UserAvatar
                  name={name || user.name || "Member"}
                  avatarUrl={avatar}
                  size="lg"
                  frame={user.avatarFrame}
                  className="border-2 border-primary shadow-sm shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="text-sm font-bold text-foreground break-words min-w-0">
                      {name}
                    </h3>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-500/10 text-primary flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        {user.role === "superadmin" ? "Superadmin" : "User"}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      {user.planTier === "lifetime" ? "Lifetime Access" : user.planTier}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-[11px] text-muted-foreground [&>span]:whitespace-nowrap">
                    <span className="flex items-center gap-1 text-primary font-bold">
                      <Flame className="w-3 h-3 fill-current" />
                      <span>{user.streak}d streak</span>
                    </span>
                    <span>•</span>
                    <span>
                      Level {user.level} ({user.xp} XP)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Full Name
                </label>
                <Input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">
                  Professional Title
                </label>
                <Input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Fullstack Architect"
                  className="font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5">
                Profile Avatar Photo
              </label>
              <div className="flex items-center gap-4">
                <div className="shrink-0">
                  <ImageUpload
                    value={avatar}
                    onChange={(url) => setAvatar(url)}
                    folder="trymonkmode/avatars"
                    aspectRatio="square"
                  />
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground">
                    Click to upload photo
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    PNG, JPG, or WebP up to 10MB.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Bio / Headline
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell TryMonkMode about your goals..."
                className="w-full px-3.5 py-2 rounded-xl bg-muted border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
              />
            </div>
          </div>
        )}

        {/* TAB 2: PREFERENCES & THEME */}
        {activeTab === "preferences" && (
          <div className="space-y-4">
            {/* Theme Selector */}
            <div className="p-4 rounded-2xl bg-muted/60 border border-border space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-foreground">
                    Theme Mode
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Select your interface visual appearance
                  </p>
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {theme}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setTheme("light", true)}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition cursor-pointer ${
                    theme === "light"
                      ? "bg-primary text-white border-transparent shadow-md"
                      : "bg-muted text-muted-foreground hover:text-foreground border-border"
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>Light Mode</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme("dark", true)}
                  className={`p-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition cursor-pointer ${
                    theme === "dark"
                      ? "bg-primary text-white border-transparent shadow-md"
                      : "bg-muted text-muted-foreground hover:text-foreground border-border"
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>Dark (OLED)</span>
                </button>
              </div>
            </div>

            <AccentPicker />
            <AvatarFramePicker />
            <CalendarSyncCard />

            {/* Toggles Strip */}
            <div className="space-y-3">
              {/* Notifications */}
              <div className="p-3.5 rounded-2xl bg-muted/60 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-blue-500/10 text-primary">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-foreground">
                        Push Notifications
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Receive focus timer, scheduled task, and streak
                        reminders
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={notificationsEnabled}
                    onChange={(e) =>
                      handleToggleNotifications(e.target.checked)
                    }
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                </div>

                {/* Reminder lead time */}
                <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      Remind me before
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      For tasks with a due time and calendar events
                    </p>
                  </div>
                  <select
                    value={reminderLead}
                    onChange={(e) =>
                      handleChangeReminderLead(Number(e.target.value))
                    }
                    className="text-xs font-semibold rounded-lg border border-border bg-background px-2 py-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {REMINDER_LEAD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Which reminders to get */}
                <div className="pt-3 border-t border-border/60 space-y-2">
                  <h4 className="text-xs font-bold text-foreground">
                    Remind me about
                  </h4>
                  {(
                    [
                      { key: "notifyTaskReminders", label: "Tasks with a due time" },
                      { key: "notifyEventReminders", label: "Calendar events" },
                      { key: "notifyHabitReminders", label: "Habits" },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center justify-between text-[11px] text-muted-foreground cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={user[opt.key] ?? true}
                        onChange={(e) =>
                          handleToggleReminderType(opt.key, e.target.checked)
                        }
                        className="w-4 h-4 accent-primary cursor-pointer disabled:opacity-50"
                      />
                    </label>
                  ))}
                </div>

                {/* OS Device Notification Guide */}
                <div className="pt-3 border-t border-border/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Info className="w-3.5 h-3.5 text-primary" />
                      <span>Allow device notifications from OS settings:</span>
                    </div>
                  </div>

                  {/* OS Selector Tabs */}
                  <div className="grid grid-cols-4 gap-1 p-1 bg-background/80 rounded-xl border border-border/80">
                    {OS_INSTRUCTIONS.map((os) => {
                      const Icon = os.icon;
                      const isSelected = selectedOs === os.id;
                      return (
                        <button
                          key={os.id}
                          type="button"
                          onClick={() => setSelectedOs(os.id)}
                          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                            isSelected
                              ? "bg-primary text-white shadow-xs"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted"
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{os.badge}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active OS Instructions */}
                  {(() => {
                    const activeOs =
                      OS_INSTRUCTIONS.find((os) => os.id === selectedOs) ||
                      OS_INSTRUCTIONS[0];
                    return (
                      <div className="p-3 rounded-xl bg-background/50 border border-border/50 text-[11px] space-y-1.5">
                        <div className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                          <activeOs.icon className="w-3.5 h-3.5 text-primary" />
                          <span>{activeOs.label} Setup Steps:</span>
                        </div>
                        <ul className="space-y-1 text-muted-foreground pl-1">
                          {activeOs.steps.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="font-bold text-primary shrink-0 text-[10px] mt-0.5">
                                {idx + 1}.
                              </span>
                              <span className="leading-tight">{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Email Digest */}
              <div className="p-3.5 rounded-2xl bg-muted/60 border border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      Weekly Digest & Analytics
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Receive weekly velocity reports & recap via email
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => handleToggleEmail(e.target.checked)}
                  className="w-4 h-4 accent-primary cursor-pointer"
                />
              </div>

              {/* Rest days for streaks */}
              <div className="p-3.5 rounded-2xl bg-muted/60 border border-border space-y-2.5">
                <div>
                  <h4 className="text-xs font-bold text-foreground">Rest days</h4>
                  <p className="text-[11px] text-muted-foreground">
                    Pick up to 2 days a week off. Skipping them won&apos;t break your streak.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, dow) => {
                    const selected = restDays.includes(dow);
                    const atLimit = !selected && restDays.length >= 2;
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={atLimit}
                        onClick={() => handleToggleRestDay(dow)}
                        aria-pressed={selected}
                        className={`h-8 px-3 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          selected
                            ? "bg-sky-500 text-white"
                            : "bg-background border border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sound Effects */}
              <div className="p-3.5 rounded-2xl bg-muted/60 border border-border flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-primary">
                    <Volume2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      Audio & Sound FX
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Play ambient bells on task completion, timer bells, and XP
                      level ups
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={soundEffects}
                  onChange={(e) => handleToggleSound(e.target.checked)}
                  className="w-4 h-4 accent-primary cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "badges" && <BadgeCollection />}
        {activeTab === "plan" && <BillingTab />}

        {/* TAB 3: SIDEBAR FAVORITES (Using Unified Blue Theme) */}
        {activeTab === "favorites" && (
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 text-primary text-xs flex items-center gap-2">
              <Star className="w-4 h-4 text-primary shrink-0" />
              <span>
                Pinned favorite modules appear at the top of your sidebar for
                quick access.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pages.map((m) => {
                const isChecked = selectedFavorites.includes(m.key);
                return (
                  <div
                    key={m.key}
                    onClick={() => handleToggleFavModule(m.key)}
                    className={`p-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                      isChecked
                        ? "bg-primary/10 border-primary/30 text-card-foreground font-semibold"
                        : "bg-muted/60 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Star
                        className={`w-3.5 h-3.5 ${isChecked ? "text-primary fill-primary" : "text-muted-foreground"}`}
                      />
                      <span className="text-xs">{m.name}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}}
                      className="w-4 h-4 accent-primary cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Save & Actions (Cleaned - No Database Mentions) */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div>
            {savedSuccess && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Preferences saved successfully!</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeProfileModal}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              Close
            </button>

            {activeTab !== "badges" && activeTab !== "plan" && (
            <Button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary-hover text-white shadow-md transition cursor-pointer flex items-center gap-1.5"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </>
              )}
            </Button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
