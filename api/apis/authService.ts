import api from "@/utils/api";
import { handleError } from "@/utils/utils";
import * as SecureStore from "expo-secure-store";

//Register user
export const register = async (userData) => {
  try {
    const response = await api.post("/auth/register", JSON.stringify(userData));
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { success: false, message: handleError(error).message };
  }
};

//Google login
export const googleLogin = async (code: string | null) => {
  if (!code) {
    return { success: false, message: "No Authorization code found" };
  }
  try {
    const { data } = await api.get("/auth/google", { params: { code } });
    if (data?.token || data?.data?.token) {
      await SecureStore.setItemAsync("token", data.token || data.data.token);
    }
    return { success: true, data };
  } catch (error: any) {
    return handleError(error);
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
