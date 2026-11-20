// Agent endpoints are explicitly configured, never taken from an AI reply/CDN link.
export function trustedApiRequest(
  url: string,
  base: string | undefined,
  main: string | undefined,
  agent: string | undefined,
) {
  try {
    const target = new URL(url, base || main);
    return [main, agent].some((value) => {
      if (!value) return false;
      const trusted = new URL(value);
      return (
        target.origin === trusted.origin &&
        ["https:", "http:"].includes(target.protocol)
      );
    });
  } catch {
    return false;
  }
}
export function agentEndpoint(path: string) {
  const base = process.env.EXPO_PUBLIC_AGENT_URL?.trim().replace(/\/$/, "");
  if (!base || !/^https?:\/\//.test(base))
    throw Error(
      "AI server is not configured. Set EXPO_PUBLIC_AGENT_URL and restart Metro.",
    );
  // The configured value is the server root, matching website VITE_AGENT_BASE_URL.
  return `${base}/api/v1/${path}`;
}
