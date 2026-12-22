import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { signInWithGoogle } from "../../lib/authHelper";
import { useUserStore } from "../../stores/userStore";
import { authApi } from "../../lib/api";
import { hapticFeedback } from "../../lib/haptics";
import {
  Sparkles,
  Mail,
  Lock,
  X,
  ArrowRight,
  CheckCircle2,
  Shield,
} from "lucide-react-native";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "login" | "signup";
}

export function AuthModal({
  isOpen,
  onClose,
  initialMode = "login",
}: AuthModalProps) {
  const { loginWithTokens } = useUserStore();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [step, setStep] = useState<"form" | "otp">("form");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [testOtpNotice, setTestOtpNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      const ok = await signInWithGoogle();
      if (ok) onClose();
    } catch {
      Alert.alert("Google Sign-In", "Could not complete Google Sign-In.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!email || !email.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      Alert.alert("Name Required", "Please enter your name.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.sendOtp(
        email.trim(),
        name.trim() || undefined,
        mode,
      );
      if (res.data?.test_otp) {
        setTestOtpNotice(res.data.test_otp);
        setOtp(res.data.test_otp);
      }
      setStep("otp");
      hapticFeedback.success();
    } catch (err: any) {
      Alert.alert(
        "Couldn't send the code",
        err?.response?.data?.message ||
          "Check your email address and internet, then try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      Alert.alert(
        "OTP Required",
        "Please enter the 6-digit verification code.",
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.verifyOtp(email.trim(), otp.trim());
      const { user, accessToken, refreshToken } = res.data.data;
      await loginWithTokens(user, accessToken, refreshToken);
      onClose();
    } catch (err: any) {
      Alert.alert(
        "Wrong code",
        err?.response?.data?.message ||
          "That code is wrong or expired. Try again or send a new one.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/80 justify-end">
        <View className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl p-6 space-y-5 pb-10">
          {/* Modal Header */}
          <View className="flex-row items-center justify-between pb-3 border-b border-zinc-900">
            <View className="flex-row items-center gap-2">
              <View className="w-7 h-7 rounded-lg bg-[#0052FF] items-center justify-center">
                <Sparkles size={16} color="#FFFFFF" />
              </View>
              <Text className="text-base font-bold text-white tracking-tight">
                Try Monk Mode
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              className="p-1.5 rounded-full bg-zinc-900 border border-zinc-800"
            >
              <X size={16} color="#A1A1AA" />
            </TouchableOpacity>
          </View>

          {/* Mode Tabs */}
          <View className="flex-row items-center p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
            <TouchableOpacity
              onPress={() => {
                setMode("login");
                setStep("form");
              }}
              className={`flex-1 py-2 rounded-xl items-center ${
                mode === "login" ? "bg-[#0052FF]" : "bg-transparent"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  mode === "login" ? "text-white" : "text-zinc-400"
                }`}
              >
                Sign In
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setMode("signup");
                setStep("form");
              }}
              className={`flex-1 py-2 rounded-xl items-center ${
                mode === "signup" ? "bg-[#0052FF]" : "bg-transparent"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  mode === "signup" ? "text-white" : "text-zinc-400"
                }`}
              >
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {/* Google Sign-in Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className="w-full py-3.5 px-4 rounded-2xl bg-white flex-row items-center justify-center gap-3 active:scale-95 transition"
          >
            <Text className="text-sm font-bold text-black">
              Continue with Google
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View className="flex-row items-center gap-3">
            <View className="flex-1 h-px bg-zinc-800" />
            <Text className="text-[11px] text-zinc-500 font-medium uppercase font-mono">
              or email OTP
            </Text>
            <View className="flex-1 h-px bg-zinc-800" />
          </View>

          {/* Step 1: Form */}
          {step === "form" ? (
            <View className="space-y-3">
              {mode === "signup" && (
                <View>
                  <Text className="text-xs text-zinc-400 mb-1 font-medium">
                    Your Name
                  </Text>
                  <TextInput
                    placeholder="e.g. Ashish Pal"
                    placeholderTextColor="#71717A"
                    value={name}
                    onChangeText={setName}
                    className="h-12 px-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-sm text-white font-medium"
                  />
                </View>
              )}

              <View>
                <Text className="text-xs text-zinc-400 mb-1 font-medium">
                  Email Address
                </Text>
                <TextInput
                  placeholder="name@example.com"
                  placeholderTextColor="#71717A"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  className="h-12 px-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-sm text-white font-medium"
                />
              </View>

              <TouchableOpacity
                onPress={handleSendOtp}
                disabled={isLoading}
                className="w-full py-3.5 rounded-2xl bg-[#0052FF] items-center justify-center mt-2 flex-row gap-2"
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text className="text-sm font-bold text-white">
                      Send Verification Code
                    </Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            /* Step 2: OTP Verification */
            <View className="space-y-3">
              {testOtpNotice && (
                <View className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                  <Text className="text-xs text-blue-400 font-mono font-semibold text-center">
                    Demo OTP Code: {testOtpNotice}
                  </Text>
                </View>
              )}

              <View>
                <Text className="text-xs text-zinc-400 mb-1 font-medium">
                  Enter 6-Digit Code sent to {email}
                </Text>
                <TextInput
                  placeholder="123456"
                  placeholderTextColor="#71717A"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                  className="h-12 px-4 rounded-2xl bg-zinc-900 border border-zinc-800 text-lg font-mono text-white text-center font-bold tracking-widest"
                />
              </View>

              <TouchableOpacity
                onPress={handleVerifyOtp}
                disabled={isLoading}
                className="w-full py-3.5 rounded-2xl bg-[#0052FF] items-center justify-center mt-2 flex-row gap-2"
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text className="text-sm font-bold text-white">
                      Verify & Enter Monk Mode
                    </Text>
                    <CheckCircle2 size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
