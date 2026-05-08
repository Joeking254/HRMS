const firstNonEmpty = (...values: Array<string | undefined>) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return "";
};

const parseBoolean = (
  value: string | undefined,
  defaultValue: boolean
): boolean => {
  if (typeof value !== "string") return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return defaultValue;
};

export const ENV = {
  appId: firstNonEmpty(process.env.VITE_APP_ID, process.env.APP_ID, "local-dev-app"),
  cookieSecret: firstNonEmpty(process.env.JWT_SECRET, "local-dev-secret"),
  databaseUrl: firstNonEmpty(process.env.DATABASE_URL),
  oAuthServerUrl: firstNonEmpty(process.env.OAUTH_SERVER_URL),
  ownerOpenId: firstNonEmpty(process.env.OWNER_OPEN_ID),
  authMode: firstNonEmpty(process.env.AUTH_MODE, process.env.VITE_AUTH_MODE, "oauth").toLowerCase(),
  allowLocalSelfSignup: parseBoolean(
    firstNonEmpty(
      process.env.LOCAL_SELF_SIGNUP_ENABLED,
      process.env.VITE_LOCAL_SELF_SIGNUP_ENABLED
    ),
    false
  ),
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: firstNonEmpty(process.env.BUILT_IN_FORGE_API_URL),
  forgeApiKey: firstNonEmpty(process.env.BUILT_IN_FORGE_API_KEY),
};
