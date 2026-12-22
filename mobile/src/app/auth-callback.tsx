import { Redirect } from "expo-router";

// Google sign-in returns here (trymonkmode://auth-callback?token=…).
// The root layout reads the tokens from the link; this just opens the app.
export default function AuthCallback() {
  return <Redirect href="/(tabs)" />;
}
