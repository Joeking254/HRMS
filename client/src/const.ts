export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
export { resolveRoleHomePath } from "@shared/auth";

export const isLocalAuthMode = () => {
  const authMode = String(import.meta.env.VITE_AUTH_MODE ?? "")
    .trim()
    .toLowerCase();
  if (authMode === "local") return true;
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;
  return !oauthPortalUrl || !appId;
};

export const isLocalSelfSignupEnabled = () => {
  const flag = String(import.meta.env.VITE_LOCAL_SELF_SIGNUP_ENABLED ?? "")
    .trim()
    .toLowerCase();
  return ["1", "true", "yes", "on"].includes(flag);
};

// Generate login URL at runtime so redirect URI reflects the current origin.
export const getLoginUrl = () => {
  if (isLocalAuthMode()) {
    return "/login";
  }

  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;
  const missingVars: string[] = [];
  if (!oauthPortalUrl) missingVars.push("VITE_OAUTH_PORTAL_URL");
  if (!appId) missingVars.push("VITE_APP_ID");

  if (missingVars.length > 0) {
    console.warn(
      `[Auth] Missing required env var(s): ${missingVars.join(", ")}. Falling back to local login page.`
    );
    return "/login";
  }

  if (typeof window === "undefined") {
    return "/login";
  }

  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const state = window.btoa(redirectUri);

  try {
    const url = new URL("/app-auth", oauthPortalUrl);
    url.searchParams.set("appId", appId);
    url.searchParams.set("redirectUri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("type", "signIn");

    return url.toString();
  } catch (error) {
    console.warn(
      `[Auth] Invalid VITE_OAUTH_PORTAL_URL value: "${oauthPortalUrl}". Falling back to local login page.`,
      error
    );
    return "/login";
  }
};
