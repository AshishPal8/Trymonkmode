import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { processAuthSuccess, signInWithGoogle } from "../../lib/authHelper";
import { useUserStore } from "../../stores/userStore";
import { authApi } from "../../lib/api";
import { hapticFeedback } from "../../lib/haptics";
import { BrushHighlight } from "../common/BrushHighlight";
import {
  Sparkles,
  ArrowRight,
  Globe,
  Laptop,
  Smartphone,
  CheckCircle2,
  BookOpen,
  TrendingUp,
  Check,
  Clock,
} from "lucide-react-native";

WebBrowser.maybeCompleteAuthSession();

export function LandingView() {
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const subscription = Linking.addEventListener("url", (event) => {
      if (
        event.url &&
        (event.url.includes("google_auth=success") ||
          event.url.includes("token="))
      ) {
        processAuthSuccess(event.url);
      }
    });

    Linking.getInitialURL().then((url) => {
      if (
        url &&
        (url.includes("google_auth=success") || url.includes("token="))
      ) {
        processAuthSuccess(url);
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      hapticFeedback.medium();
      await signInWithGoogle();
    } catch (err) {
      console.warn("Google Login Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView
      className="flex-1 bg-[#FAFBFD]"
      edges={["top", "left", "right"]}
    >
      {/* 1. Floating Rounded Pill Navbar (Exact Web Match) */}
      <View className="px-4 pt-1 pb-2">
        <View className="px-4 py-2.5 rounded-full bg-white/95 border border-slate-200/90 shadow-md shadow-slate-200/50 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="w-7 h-7 rounded-xl bg-[#0052FF] items-center justify-center shadow-xs">
              <Sparkles size={15} color="#FFFFFF" />
            </View>
            <Text className="text-sm font-extrabold text-slate-900 tracking-tight">
              Try<Text className="text-[#0052FF]">MonkMode</Text>
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="px-4 py-1.5 rounded-full bg-[#0052FF] shadow-xs active:scale-95 transition"
          >
            <Text className="text-xs font-bold text-white">
              {isLoading ? "..." : "Log In"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 60 }}
      >
        {/* ========================================================================= */}
        {/* SECTION 1: HERO SECTION (Exact Web Copy & Brush Design)                    */}
        {/* ========================================================================= */}
        <View className="pt-4 pb-10 items-center">
          {/* Main Headline */}
          <View style={{ alignItems: "center", width: "100%" }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 30,
                  fontWeight: "900",
                  color: "#090A0C",
                  letterSpacing: -0.5,
                }}
              >
                Master{" "}
              </Text>
              <BrushHighlight color="#0052FF" fontSize={24}>
                Deep Work
              </BrushHighlight>
              <Text
                style={{ fontSize: 30, fontWeight: "900", color: "#090A0C" }}
              >
                .
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                justifyContent: "center",
                marginTop: 2,
              }}
            >
              <Text
                style={{
                  fontSize: 26,
                  fontWeight: "900",
                  color: "#090A0C",
                  letterSpacing: -0.5,
                }}
              >
                Build High-Velocity{" "}
              </Text>
              <BrushHighlight color="#8B5CF6" fontSize={24}>
                Routines
              </BrushHighlight>
              <Text
                style={{ fontSize: 26, fontWeight: "900", color: "#090A0C" }}
              >
                .
              </Text>
            </View>
          </View>

          {/* Subtitle */}
          <Text className="text-xs sm:text-sm text-slate-600 text-center mt-3 leading-relaxed font-medium max-w-xs">
            The all-in-one productivity operating system for deep focus sprints,
            atomic habit streaks, priority matrix, and financial clarity. Zero
            clutter. Pure execution.
          </Text>

          {/* Primary Action Buttons */}
          <View className="w-full mt-5 space-y-2.5">
            <TouchableOpacity
              onPress={handleGoogleLogin}
              disabled={isLoading}
              className="w-full py-3.5 rounded-full bg-[#0052FF] items-center justify-center shadow-lg shadow-blue-500/35 flex-row gap-2 active:scale-95 transition"
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text className="text-sm font-bold text-white">
                    Enter Monk Mode Free
                  </Text>
                  <ArrowRight size={16} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleGoogleLogin}
              disabled={isLoading}
              className="w-full py-3 rounded-full bg-white border border-slate-300 items-center justify-center shadow-xs"
            >
              <Text className="text-xs font-bold text-slate-800">
                Sign In to Workspace
              </Text>
            </TouchableOpacity>
          </View>

          {/* Platform Badges */}
          <View className="flex-row flex-wrap items-center justify-center gap-2 mt-4">
            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 shadow-2xs">
              <Globe size={12} color="#0052FF" />
              <Text className="text-[10px] font-bold text-slate-600">
                Web Cloud
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 shadow-2xs">
              <Laptop size={12} color="#8B5CF6" />
              <Text className="text-[10px] font-bold text-slate-600">
                macOS & Windows
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 shadow-2xs">
              <Smartphone size={12} color="#10B981" />
              <Text className="text-[10px] font-bold text-slate-600">
                iOS & Android PWA
              </Text>
            </View>
          </View>

          {/* Sized Hero Artwork with Floating 3D Icons */}
          <View
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 22,
              position: "relative",
            }}
          >
            <Image
              source={require("../../assets/icons/rocket.png")}
              style={{
                position: "absolute",
                top: -12,
                left: 15,
                width: 38,
                height: 38,
                zIndex: 10,
                opacity: 0.85,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/trophy.png")}
              style={{
                position: "absolute",
                top: -12,
                right: 15,
                width: 40,
                height: 40,
                zIndex: 10,
                opacity: 0.85,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/target.png")}
              style={{
                position: "absolute",
                bottom: -6,
                left: 20,
                width: 32,
                height: 32,
                zIndex: 10,
                opacity: 0.85,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/brain.png")}
              style={{
                position: "absolute",
                bottom: -6,
                right: 20,
                width: 32,
                height: 32,
                zIndex: 10,
                opacity: 0.85,
              }}
              resizeMode="contain"
            />

            {/* Sized Hero Mockup */}
            <Image
              source={require("../../assets/landing/hero.png")}
              style={{
                width: 270,
                height: 230,
              }}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 2: TASKS & SPRINT MATRIX (Exact Web Copy & Design)                 */}
        {/* ========================================================================= */}
        <View className="pt-8 pb-10 border-t border-slate-200/70">
          {/* Badge */}
          <View className="flex-row items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 self-start mb-3 shadow-2xs">
            <CheckCircle2 size={13} color="#059669" />
            <Text className="text-xs font-bold text-emerald-800">
              Sprint Architecture & Matrix
            </Text>
          </View>

          {/* Headline */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 24,
                fontWeight: "900",
                color: "#090A0C",
                letterSpacing: -0.5,
              }}
            >
              Organize Every Task with{" "}
            </Text>
            <BrushHighlight color="#10B981" fontSize={22}>
              Ruthless Clarity
            </BrushHighlight>
            <Text style={{ fontSize: 24, fontWeight: "900", color: "#090A0C" }}>
              .
            </Text>
          </View>

          {/* Subtitle */}
          <Text className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium mt-3 mb-4">
            Prioritize with Eisenhower matrix (P1 to P4), break down goals into
            subtasks, and track due times effortlessly. Say goodbye to scattered
            to-do lists.
          </Text>

          {/* Stats Bento Grid (3 Cards) */}
          <View className="flex-row items-center gap-2 mb-5">
            <View className="flex-1 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <Text className="text-xl font-extrabold text-slate-900">83%</Text>
              <Text className="text-[10px] font-bold text-slate-500 mt-0.5">
                Less Procrastination
              </Text>
            </View>

            <View className="flex-1 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <Text className="text-xl font-extrabold text-[#0052FF]">
                4.8x
              </Text>
              <Text className="text-[10px] font-bold text-slate-500 mt-0.5">
                Execution Velocity
              </Text>
            </View>

            <View className="flex-1 p-2.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <Text className="text-xl font-extrabold text-[#10B981]">
                100%
              </Text>
              <Text className="text-[10px] font-bold text-slate-500 mt-0.5">
                Cloud Sync
              </Text>
            </View>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="self-start px-5 py-2.5 rounded-full bg-[#10B981] shadow-md shadow-emerald-500/30 flex-row items-center gap-1.5 mb-5 active:scale-95"
          >
            <Text className="text-xs font-bold text-white">
              Start Managing Tasks
            </Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Sized Task Mockup */}
          <View
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              marginTop: 10,
            }}
          >
            <Image
              source={require("../../assets/icons/clock.png")}
              style={{
                position: "absolute",
                top: -8,
                left: 20,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/timer.png")}
              style={{
                position: "absolute",
                bottom: -8,
                right: 20,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />

            <Image
              source={require("../../assets/landing/task.png")}
              style={{
                width: 260,
                height: 270,
              }}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 3: DAILY JOURNAL & MINDSET (Exact Web Copy & Design)              */}
        {/* ========================================================================= */}
        <View className="pt-8 pb-10 border-t border-slate-200/70">
          {/* Badge */}
          <View className="flex-row items-center gap-2 px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200 self-start mb-3 shadow-2xs">
            <BookOpen size={13} color="#7C3AED" />
            <Text className="text-xs font-bold text-purple-800">
              Daily Reflection & Mindset Log
            </Text>
          </View>

          {/* Headline */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 24,
                fontWeight: "900",
                color: "#090A0C",
                letterSpacing: -0.5,
              }}
            >
              Reflect & Grow with{" "}
            </Text>
            <BrushHighlight color="#8B5CF6" fontSize={22}>
              Daily Journaling
            </BrushHighlight>
            <Text style={{ fontSize: 24, fontWeight: "900", color: "#090A0C" }}>
              .
            </Text>
          </View>

          {/* Subtitle */}
          <Text className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium mt-3 mb-4">
            End each day with mental clarity and intentionality. Track daily
            mood ratings, answer curated thought prompts, and log your
            achievements in an aesthetic digital notebook.
          </Text>

          {/* Checklist Bullets */}
          <View className="space-y-2.5 mb-5">
            <View className="flex-row items-start gap-2.5">
              <View className="w-4 h-4 rounded-full bg-[#8B5CF6] items-center justify-center mt-0.5">
                <Check size={10} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text className="flex-1 text-xs font-semibold text-slate-700 leading-snug">
                Curated daily prompts to build stoic self-awareness
              </Text>
            </View>

            <View className="flex-row items-start gap-2.5">
              <View className="w-4 h-4 rounded-full bg-[#0052FF] items-center justify-center mt-0.5">
                <Check size={10} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text className="flex-1 text-xs font-semibold text-slate-700 leading-snug">
                Interactive mood emoji selector & 5-star day ratings
              </Text>
            </View>

            <View className="flex-row items-start gap-2.5">
              <View className="w-4 h-4 rounded-full bg-[#EC4899] items-center justify-center mt-0.5">
                <Check size={10} color="#FFFFFF" strokeWidth={3} />
              </View>
              <Text className="flex-1 text-xs font-semibold text-slate-700 leading-snug">
                Distraction-free lined stationary notebook layout
              </Text>
            </View>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="self-start px-5 py-2.5 rounded-full bg-[#8B5CF6] shadow-md shadow-purple-500/30 flex-row items-center gap-1.5 mb-5 active:scale-95"
          >
            <Text className="text-xs font-bold text-white">
              Start Daily Journaling
            </Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Sized Journal Mockup */}
          <View
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              marginTop: 10,
            }}
          >
            <Image
              source={require("../../assets/icons/notes.png")}
              style={{
                position: "absolute",
                top: -8,
                right: 35,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/books.png")}
              style={{
                position: "absolute",
                bottom: -8,
                left: 35,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />

            <Image
              source={require("../../assets/landing/journal.png")}
              style={{
                width: 230,
                height: 345,
              }}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 4: FINANCE & CASHFLOW (Exact Web Copy & Design)                   */}
        {/* ========================================================================= */}
        <View className="pt-8 pb-10 border-t border-slate-200/70">
          {/* Badge */}
          <View className="flex-row items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 self-start mb-3 shadow-2xs">
            <TrendingUp size={13} color="#D97706" />
            <Text className="text-xs font-bold text-amber-800">
              Cashflow & Realtime Wave Analytics
            </Text>
          </View>

          {/* Headline */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 24,
                fontWeight: "900",
                color: "#090A0C",
                letterSpacing: -0.5,
              }}
            >
              Total Peace of Mind with{" "}
            </Text>
            <BrushHighlight color="#F59E0B" fontSize={22}>
              Financial Clarity
            </BrushHighlight>
            <Text style={{ fontSize: 24, fontWeight: "900", color: "#090A0C" }}>
              .
            </Text>
          </View>

          {/* Subtitle */}
          <Text className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium mt-3 mb-4">
            Keep your income streams and recurring subscriptions in check.
            Visual balance indicators, dynamic wave charts, and budget health
            tracking all in one lightweight screen.
          </Text>

          {/* Stats Bento Grid (2 Cards) */}
          <View className="flex-row items-center gap-2.5 mb-5">
            <View className="flex-1 p-3 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                SAVINGS VELOCITY
              </Text>
              <Text className="text-base font-extrabold text-[#10B981] mt-0.5">
                +76.4% Goal Target
              </Text>
            </View>

            <View className="flex-1 p-3 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                BURN RATE SHIELD
              </Text>
              <Text className="text-base font-extrabold text-[#0052FF] mt-0.5">
                0% Overspend
              </Text>
            </View>
          </View>

          {/* Action Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="self-start px-5 py-2.5 rounded-full bg-[#F59E0B] shadow-md shadow-amber-500/30 flex-row items-center gap-1.5 mb-5 active:scale-95"
          >
            <Text className="text-xs font-bold text-white">
              Track Your Finances
            </Text>
            <ArrowRight size={13} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Sized Finance Mockup */}
          <View
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              marginTop: 10,
            }}
          >
            <Image
              source={require("../../assets/icons/laptop.png")}
              style={{
                position: "absolute",
                top: -8,
                left: 35,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/icons/mug.png")}
              style={{
                position: "absolute",
                bottom: -8,
                right: 35,
                width: 34,
                height: 34,
                zIndex: 10,
                opacity: 0.8,
              }}
              resizeMode="contain"
            />

            <Image
              source={require("../../assets/landing/finance.png")}
              style={{
                width: 230,
                height: 345,
              }}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 5: PROVEN FRAMEWORKS / MONK JOURNAL (Exact Web Match)             */}
        {/* ========================================================================= */}
        <View className="pt-8 pb-10 border-t border-slate-200/70">
          {/* Badge */}
          <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 self-center mb-2.5">
            <Sparkles size={12} color="#0052FF" />
            <Text className="text-[10px] font-bold text-[#0052FF] tracking-wide">
              PROVEN FRAMEWORKS
            </Text>
          </View>

          {/* Headline */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: "900",
                color: "#090A0C",
                letterSpacing: -0.5,
              }}
            >
              Latest from the{" "}
            </Text>
            <BrushHighlight color="#0052FF" fontSize={20}>
              Monk Journal
            </BrushHighlight>
          </View>

          <Text className="text-xs text-slate-600 text-center mt-2 leading-relaxed max-w-xs self-center mb-5">
            Actionable blueprints, neurochemical insights, and science-backed
            systems to maximize your daily flow state.
          </Text>

          {/* Framework Cards */}
          <View className="space-y-3">
            <View className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="px-2 py-0.5 rounded-full bg-[#0052FF]/10">
                  <Text className="text-[9px] font-bold text-[#0052FF]">
                    DEEP WORK PROTOCOL
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Clock size={10} color="#94A3B8" />
                  <Text className="text-[9px] text-slate-400 font-medium">
                    5 min read
                  </Text>
                </View>
              </View>
              <Text className="text-xs font-bold text-slate-900 leading-snug">
                The 90-Minute Focus Block: How Elite Engineers Architect Flow
                State
              </Text>
            </View>

            <View className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="px-2 py-0.5 rounded-full bg-purple-500/10">
                  <Text className="text-[9px] font-bold text-purple-600">
                    STOIC REFLECTION
                  </Text>
                </View>
                <View className="flex-row items-center gap-1">
                  <Clock size={10} color="#94A3B8" />
                  <Text className="text-[9px] text-slate-400 font-medium">
                    4 min read
                  </Text>
                </View>
              </View>
              <Text className="text-xs font-bold text-slate-900 leading-snug">
                Evening Decompression & Cognitive Clearing for High-Stress
                Founders
              </Text>
            </View>
          </View>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 6: READY TO RECLAIM YOUR FOCUS (Dark CTA Card)                    */}
        {/* ========================================================================= */}
        <View className="mt-2 p-5 rounded-3xl bg-[#070B14] items-center text-center border border-slate-800 shadow-xl">
          <View className="w-10 h-10 rounded-2xl bg-[#0052FF] items-center justify-center shadow-lg shadow-blue-500/30 mb-2.5">
            <Sparkles size={20} color="#FFFFFF" />
          </View>

          <Text className="text-xl font-extrabold text-white text-center tracking-tight">
            Ready to reclaim your focus?
          </Text>

          <Text className="text-xs text-slate-400 text-center mt-1.5 max-w-xs leading-relaxed">
            Join thousands of founders and engineers building unbroken momentum
            in Monk Mode.
          </Text>

          {/* Primary CTA Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="w-full mt-4 py-3.5 rounded-full bg-[#0052FF] items-center justify-center shadow-lg shadow-blue-500/35 flex-row gap-2 active:scale-95"
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text className="text-sm font-bold text-white">
                  Get Started with Google
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ========================================================================= */}
        {/* SECTION 7: FOOTER BRAND & STATS (Exact Web Match)                         */}
        {/* ========================================================================= */}
        <View className="mt-6 pt-5 border-t border-slate-200/80 items-center space-y-3">
          <View className="flex-row items-center gap-2">
            <View className="w-5 h-5 rounded-lg bg-[#0052FF] items-center justify-center shadow-xs">
              <Sparkles size={11} color="#FFFFFF" />
            </View>
            <Text className="text-xs font-extrabold text-slate-900 tracking-tight">
              Try<Text className="text-[#0052FF]">MonkMode</Text>
            </Text>
          </View>

          <Text className="text-[11px] text-slate-500 text-center max-w-xs leading-relaxed">
            The all-in-one productivity operating system for deep focus, atomic
            habits, sprint matrix, and financial clarity.
          </Text>

          <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80">
            <View className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <Text className="text-[10px] font-bold text-emerald-700">
              All Cloud Systems Operational
            </Text>
          </View>

          <Text className="text-[10px] text-slate-400 font-medium pt-1">
            © 2026 TryMonkMode Technologies. All rights reserved.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
