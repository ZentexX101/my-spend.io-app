import api from "@/utils/api";
import { getErrorMessage } from "@/utils/errrorHandler";
import { parseGoogleSession } from "@/utils/googleSession";

// Revoke the server refresh session before native credentials are removed.
export async function revokeSession(): Promise<void> {
  const response = await api.post("/auth/refresh-token-remove", {});
  if (response.data?.success !== true) {
    throw new Error(response.data?.message || "Unable to log out. Please try again.");
  }
  // data:null is the documented successful response, not a missing login payload.
}

//Register user
export const register = async (userData: any) => {
  try {
    const response = await api.post("/auth/register", JSON.stringify(userData));
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
};

//Google login
export const googleLogin = async (code: string | null) => {
  if (!code) {
    return { success: false, message: "No Authorization code found" };
  }
  try {
    const { data } = await api.get("/auth/google", {
      params: { code },
    });

    // Keep backend account-existence metadata beside the normalized native session.
    return { success: true as const, data: parseGoogleSession(data) };
  } catch (error: any) {
    return { success: false, message: getErrorMessage(error) };
  }
};

// ..................
// otp page api calls
// ..................

export const verifyOtp = async (data: { email: string; otp: string }) => {
  const response = await api.post("/auth/verify-otp", data);
  return response.data;
};

export const resendOtp = async (email: string) => {
  const response = await api.post("/auth/forgot-password", {
    email,
  });

  return response.data;
};

// ..................
// reset passoword page api calls
// ..................

export const resetPassword = async (data: {
  email: string;
  newPassword: string;
}) => {
  const response = await api.put("/auth/reset-password", data);
  return response.data;
};
