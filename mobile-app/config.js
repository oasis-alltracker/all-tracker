// Set EXPO_PUBLIC_BASE_URL in mobile-app/.env (gitignored) to point at another
// stage, e.g. dev. Falls back to production when unset.
export const EXPO_PUBLIC_BASE_URL =
  process.env.EXPO_PUBLIC_BASE_URL ??
  "https://pc42o3mjj7.execute-api.ca-central-1.amazonaws.com/production/v1/";

// FatSecret food search and barcode lookup. The values live in .env too, so
// they stay out of git.
export const FATSECRET_KEYS = {
  client_ID: process.env.EXPO_PUBLIC_FATSECRET_CLIENT_ID,
  client_secret: process.env.EXPO_PUBLIC_FATSECRET_CLIENT_SECRET,
};

export const FATSECRET_BASE_URL = "https://platform.fatsecret.com/rest/";
