// utils/api.ts
// axios interceptor
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { InternalAxiosRequestConfig } from "axios";
import * as SecureStore from "expo-secure-store";
import { notifySessionExpired } from "./authEvent";
import { trustedApiRequest } from "./aiTransport";

declare module "axios" {
  interface AxiosRequestConfig {
    skipSessionAuth?: boolean;
    noAuthReplay?: boolean;
    sessionGuard?: () => void;
  }
}

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// These endpoints work before a user has an access token.
const PUBLIC_AUTH_ENDPOINTS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/forgot-password",
  "/auth/verify-otp",
  "/auth/resend-email-verification",
  "/auth/refresh-token",
  "/auth/reset-password",
]);

const getRequestPath = (url?: string) => (url ?? "").split("?")[0];

const isPublicAuthRequest = (url?: string) => {
  const path = getRequestPath(url);
  return (
    PUBLIC_AUTH_ENDPOINTS.has(path) || path.startsWith("/user/isVerified/")
  );
};

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

// Add token only to protected API calls.
api.interceptors.request.use(async (config) => {
  if (
    !trustedApiRequest(
      config.url || "",
      config.baseURL,
      API_BASE_URL,
      process.env.EXPO_PUBLIC_AGENT_URL,
    )
  )
    throw new Error("Untrusted API destination.");
  config.sessionGuard?.();
  if (config.skipSessionAuth) {
    config.headers.delete("Authorization");
    return config;
  }
  if (isPublicAuthRequest(config.url)) {
    return config;
  }

  const token = await SecureStore.getItemAsync("token");
  config.sessionGuard?.();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Refresh only when a protected API rejects an expired access token.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const isProtectedRequest =
      originalRequest && !isPublicAuthRequest(originalRequest.url);

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      !isProtectedRequest ||
      originalRequest.skipSessionAuth ||
      originalRequest.noAuthReplay ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const refreshToken = await SecureStore.getItemAsync("refreshToken");

    // No refresh token means this session cannot be renewed.
    if (!refreshToken) {
      await Promise.all([
        SecureStore.deleteItemAsync("token"),
        SecureStore.deleteItemAsync("refreshToken"),
        AsyncStorage.removeItem("user"),
      ]);
      notifySessionExpired();
      return Promise.reject(error);
    }

    try {
      // Raw axios prevents this request from entering this interceptor again.
      const refreshResponse = await axios.post(
        `${API_BASE_URL}/auth/refresh-token`,
        { refreshToken },
        { headers: { "Content-Type": "application/json" } },
      );

      const newAccessToken = refreshResponse.data?.data?.accessToken;

      if (!newAccessToken) {
        throw new Error("Refresh response has no access token");
      }

      await SecureStore.setItemAsync("token", newAccessToken);
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      // Retry the original protected request once with the new token.
      return api(originalRequest);
    } catch (refreshError: any) {
      const refreshStatus = refreshError.response?.status;

      if (refreshStatus === 401 || refreshStatus === 403) {
        await Promise.all([
          SecureStore.deleteItemAsync("token"),
          SecureStore.deleteItemAsync("refreshToken"),
          AsyncStorage.removeItem("user"),
        ]);
        notifySessionExpired();
      }

      // Return the original request's error, not the refresh-request error.
      return Promise.reject(error);
    }
  },
);

export default api;
