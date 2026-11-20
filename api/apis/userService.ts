// Authenticated profile read/update. Only the backend-supported profile whitelist crosses this boundary.
import type { User } from "@/types/User";
import api from "@/utils/api";
import { unpack } from "./catalogService";
export type ProfileUpdate = Partial<
  Pick<
    User,
    | "firstName"
    | "lastName"
    | "country"
    | "phone"
    | "occupation"
    | "userTimeZone"
    | "currency"
  >
> & { isTourCompleted?: boolean };
export function validUser(user: User) {
  if (!user?.userId || !user.email) throw Error("Invalid profile response.");
  return user;
}
export async function getUserProfile(signal?: AbortSignal): Promise<User> {
  return validUser(
    unpack<User>((await api.get("/user/profile", { signal })).data),
  );
}
export async function updateUserProfile(payload: ProfileUpdate): Promise<User> {
  const allowed = [
    "firstName",
    "lastName",
    "country",
    "phone",
    "occupation",
    "userTimeZone",
    "currency",
    "isTourCompleted",
  ] as const;
  const body = Object.fromEntries(
    allowed
      .filter((key) => payload[key] !== undefined)
      .map((key) => [key, payload[key]]),
  );
  const saved = validUser(
    unpack<User>((await api.patch("/user/update-profile", body)).data),
  );
  for (const [key, value] of Object.entries(body)) {
    if ((saved as unknown as Record<string, unknown>)[key] !== value)
      throw Error(
        "The profile response did not confirm your changes. Refresh before saving again.",
      );
  }
  return saved;
}
// user email verification result
type VerificationResult =
  | { isVerified: false }
  | {
      isVerified: true;
      token: string;
      refreshToken: string;
      user: User;
    };

export const checkUserVerification = async (
  email: string,
): Promise<VerificationResult> => {
  const response = await api.get(
    `/user/isVerified/${encodeURIComponent(email)}`,
    {
      headers: {
        "x-myspend-client": process.env.EXPO_PUBLIC_APP_CLIENT_NAME,
        "x-myspend-app-secret": process.env.EXPO_PUBLIC_APP_ACCESS_SECRET,
      },
    },
  );

  const data = response.data?.data ?? response.data;

  if (!data?.isVerified) {
    return { isVerified: false };
  }

  const token = data.token ?? data.accessToken;
  const refreshToken = data.refreshToken;
  const user = data.user;

  if (!token || !refreshToken || !user) {
    throw new Error("Verified response is missing session data.");
  }

  return {
    isVerified: true,
    token,
    refreshToken,
    user,
  };
};
