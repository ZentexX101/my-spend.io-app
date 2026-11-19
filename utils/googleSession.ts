// Validates the Google exchange envelope before credentials or routing are used.
import type { User } from "@/types/User";

export interface GoogleSession {
  token: string;
  refreshToken: string | null;
  user: User;
  alreadyExists: boolean;
}

export function parseGoogleSession(body: unknown): GoogleSession {
  const envelope = body as { success?: boolean; data?: Partial<GoogleSession> };
  const payload = envelope?.data;
  if (envelope?.success !== true || !payload ||
      typeof payload.token !== "string" || !payload.token.trim() ||
      typeof payload.user?.userId !== "string" || !payload.user.userId ||
      typeof payload.user.email !== "string" || !payload.user.email ||
      (payload.alreadyExists !== undefined && typeof payload.alreadyExists !== "boolean") ||
      (payload.refreshToken != null && typeof payload.refreshToken !== "string")) {
    throw new Error("Invalid Google sign-in response. Please try again.");
  }
  return {
    token: payload.token,
    refreshToken: payload.refreshToken || null,
    user: payload.user,
    alreadyExists: payload.alreadyExists === true,
  };
}
