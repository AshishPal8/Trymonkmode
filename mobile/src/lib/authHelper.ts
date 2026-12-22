import * as Linking from "expo-linking";
import { safeStorage } from "./storage";
import { useUserStore, INITIAL_USER } from "../stores/userStore";
import { authApi } from "./api";

export function extractAuthTokens(urlStr: string): {
  token: string;
  refresh: string;
} {
  let token = "";
  let refresh = "";

  try {
    const parsed = Linking.parse(urlStr);
    if (parsed.queryParams) {
      token =
        (parsed.queryParams.token as string) ||
        (parsed.queryParams.accessToken as string) ||
        (parsed.queryParams.access_token as string) ||
        "";
      refresh =
        (parsed.queryParams.refresh as string) ||
        (parsed.queryParams.refreshToken as string) ||
        (parsed.queryParams.refresh_token as string) ||
        "";
    }
  } catch {}

  if (!token) {
    const tokenMatch = urlStr.match(
      /[?&#](?:token|accessToken|access_token)=([^&#]+)/i,
    );
    if (tokenMatch) {
      token = decodeURIComponent(tokenMatch[1]);
    }
  }

  if (!refresh) {
    const refreshMatch = urlStr.match(
      /[?&#](?:refresh|refreshToken|refresh_token)=([^&#]+)/i,
    );
    if (refreshMatch) {
      refresh = decodeURIComponent(refreshMatch[1]);
    }
  }

  return { token, refresh };
}

export async function processAuthSuccess(urlStr: string): Promise<boolean> {
  try {
    const { token, refresh } = extractAuthTokens(urlStr);
    if (!token) {
      console.warn("No token found in callback URL:", urlStr);
      return false;
    }

    // Save tokens immediately
    await safeStorage.setItem("auth_access_token", token);
    if (refresh) {
      await safeStorage.setItem("auth_refresh_token", refresh);
    }

    // Attempt to fetch fresh profile from backend
    try {
      const res = await authApi.getMe();
      if (res.data?.data) {
        await useUserStore
          .getState()
          .loginWithTokens(res.data.data, token, refresh);
        return true;
      }
    } catch (err) {
      console.warn("authApi.getMe() error during auth callback:", err);
    }

    // If getMe is slow or fails, log in immediately with default profile
    await useUserStore.getState().loginWithTokens(INITIAL_USER, token, refresh);
    return true;
  } catch (err) {
    console.warn("Error in processAuthSuccess:", err);
    return false;
  }
}

/**
 * Google sign-in in the system browser. The server sends us back to
 * trymonkmode://auth-callback (or exp://… in Expo Go) with the tokens.
 */
export async function signInWithGoogle(): Promise<boolean> {
  const WebBrowser = await import("expo-web-browser");
  const redirectUrl = Linking.createURL("auth-callback");
  const result = await WebBrowser.openAuthSessionAsync(
    authApi.getGoogleAuthUrl(redirectUrl),
    redirectUrl,
  );
  if (result.type === "success" && result.url) {
    if (result.url.includes("error=")) return false;
    return processAuthSuccess(result.url);
  }
  return false;
}
