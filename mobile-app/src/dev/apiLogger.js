import axios from "axios";
import { EXPO_PUBLIC_BASE_URL } from "../../config";

// DEV ONLY: logs which backend the app talks to, in the Metro terminal:
//   [API] Backend: 🔴 PROD https://…/production/v1/
//   [API] 🔴 PROD GET /production/v1/user → 200
// Never logs bodies, headers (tokens) or query strings.
function label(url) {
  if (!url.startsWith("https://") || !url.includes(".execute-api.")) {
    return "⚪ OTHER";
  }
  if (url.includes("/production/")) return "🔴 PROD";
  if (url.includes("/dev/")) return "🟢 DEV";
  return "⚪ OTHER";
}

function log(config, outcome) {
  const url = String(config?.url ?? "").split("?")[0];
  const path = url.replace(/^https?:\/\/[^/]+/, "");
  const method = (config?.method ?? "get").toUpperCase();
  console.log(`[API] ${label(url)} ${method} ${path} → ${outcome}`);
}

if (__DEV__) {
  console.log(`[API] Backend: ${label(EXPO_PUBLIC_BASE_URL)} ${EXPO_PUBLIC_BASE_URL}`);

  axios.interceptors.response.use(
    (response) => {
      log(response.config, response.status);
      return response;
    },
    (error) => {
      log(error?.config, error?.response?.status ?? error?.code ?? "failed");
      return Promise.reject(error);
    },
  );
}
