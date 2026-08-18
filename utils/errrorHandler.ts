//helper function for getting the error message
import { isAxiosError } from "axios";

export const getErrorMessage = (
  error: unknown,
  fallbackMessage = "Something went wrong.",
): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data === "string") {
      if (data.includes("Error:")) {
        const match = data.match(/Error:\s*([^<.\n\r]+)/i);

        if (match?.[1]) {
          return match[1].trim();
        }
      }

      if (data.includes("<title>")) {
        const match = data.match(/<title>([^<]+)<\/title>/);

        if (match?.[1]) {
          return match[1].trim();
        }
      }

      return data;
    }

    if (data?.message) return data.message;
    if (data?.error) return data.error;

    if (!error.response) {
      return "Network error. Please check your internet connection.";
    }

    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return fallbackMessage;
};

// some extar helper function

export const isNetworkError = (error: unknown) => {
  return isAxiosError(error) && !error.response;
};

export const isUnauthorized = (error: unknown) => {
  return isAxiosError(error) && error.response?.status === 401;
};

export const isForbidden = (error: unknown) => {
  return isAxiosError(error) && error.response?.status === 403;
};
