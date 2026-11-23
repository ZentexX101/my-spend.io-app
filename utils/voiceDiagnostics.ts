// Return only fixed categories and status; never expose payloads or credentials.
export function voiceFailureDiagnostic(failure: unknown) {
  const error = failure as {
    code?: unknown;
    response?: { status?: unknown; data?: { message?: unknown } };
  } | null;
  const status = typeof error?.response?.status === "number"
    ? error.response.status
    : null;
  const message = error?.response?.data?.message;
  const appAuthMessages = [
    "No token provided",
    "Invalid token format",
    "Failed to authenticate token",
    "Session expired",
  ];
  let category = "local_or_response_error";
  if (error?.code === "ERR_CANCELED") category = "cancelled";
  else if (status === 401) {
    category = typeof message === "string" && appAuthMessages.includes(message)
      ? "app_auth_rejected"
      : "http_401_unclassified";
  } else if (
    status !== null && status >= 500 &&
    message === "Request failed with status code 401"
  ) category = "backend_reports_upstream_401";
  else if (status === 403) category = "access_forbidden";
  else if (status !== null && status >= 500) category = "server_error";
  else if (status !== null) category = "http_error";
  else if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT")
    category = "timeout";
  else if (error?.code === "ERR_NETWORK") category = "network_error";
  return { status, category };
}
