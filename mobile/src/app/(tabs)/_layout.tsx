import React from "react";
import { Tabs } from "expo-router";
import { useColors } from "../../lib/theme";
import { Dock } from "../../components/navigation/Dock";
import { QuickCreate } from "../../components/common/QuickCreate";
import { ProfileSheet } from "../../components/profile/ProfileSheet";

/** All modules live here so the dock stays on every screen; the dock is custom (web look). */
export default function TabLayout() {
  const c = useColors();
  return (
    <>
      <Tabs
        tabBar={(props) => <Dock {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: c.bg },
          animation: "fade",
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="tasks" />
        <Tabs.Screen name="journal" />
        <Tabs.Screen name="habits" />
        <Tabs.Screen name="focus" />
        <Tabs.Screen name="notes" />
        <Tabs.Screen name="goals" />
        <Tabs.Screen name="calendar" />
        <Tabs.Screen name="finance" />
        <Tabs.Screen name="matrix" />
        <Tabs.Screen name="leaderboard" />
        <Tabs.Screen name="challenges" />
        <Tabs.Screen name="badges" />
      </Tabs>
      <QuickCreate />
      <ProfileSheet />
    </>
  );
}
