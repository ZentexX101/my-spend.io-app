import { isAxiosError } from "axios";
import { User } from "../../types/User";
import api from "../../utils/api";

// get user profile
export const getUserProfile = async (): Promise<User> => {
  try {
    const response = await api.get<{ data: User }>("/user/profile");
    if (!response.data.data?.userId) throw new Error("Invalid profile response.");
    return response.data.data;
  } catch (error) {
    console.error(
      "Error fetching user profile:",
      isAxiosError(error) ? error.response?.data : error,
    );
    // Re-throw the original error to preserve .response property for proper handling
    throw error;
  }
};

// Updates the authenticated user's profile.
export const updateUserProfile = async (
  payload: Partial<User>,
): Promise<User> => {
  try {
    const response = await api.patch<{
      success?: boolean;
      message?: string;
      data?: User;
    }>("/user/update-profile", payload);

    // Converts a backend success:false response into a mutation error.
    if (response.data.success === false) {
      throw new Error(
        response.data.message || "Failed to update onboarding information.",
      );
    }

    if (!response.data.data) {
      throw new Error("Updated user data was not returned by the server.");
    }

    return response.data.data;
  } catch (error) {
    console.error(
      "Error updating profile:",
      isAxiosError(error) ? error.response?.data : error,
    );

    throw error;
  }
};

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
