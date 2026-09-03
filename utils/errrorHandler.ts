//helper function for getting the error message
import { isAxiosError } from "axios";

// html type error message handler
const extractHtmlErrorMessage = (html: string): string => {
  // If the server sends an Express-style HTML error page,
  // prefer the message inside the <pre> block.
  const preMatch = html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/i);
  const content = preMatch?.[1] ?? html;

  // Prefer text after "Error:" or "Message:".
  const labelledMessage = content.match(
    /(?:error|message)\s*:\s*([\s\S]*?)(?:<br\s*\/?>|\r?\n|$)/i,
  );

  const message = labelledMessage?.[1] ?? content;

  // Remove HTML tags and common HTML entities before showing the message.
  return message
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
};

// global errorMessage handler function
export const getErrorMessage = (
  error: unknown,
  fallbackMessage = "Something went wrong.",
): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data === "string") {
      const htmlMessage = extractHtmlErrorMessage(data);

      if (htmlMessage) {
        return htmlMessage;
      }

      return fallbackMessage;
    }

    if (data?.message) return data.message;
    if (data?.error) return data.error;

    if (!error.response) {
      return "Network error. Please check your internet connection.";
    }

    return fallbackMessage;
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
