// Short-lived flow memory only: never put reset tokens/OTP/passwords in URLs, AsyncStorage or persisted queries.
let generation = 0;
let flow: {
  email: string;
  token: string;
  owner: string | null;
  generation: number;
} | null = null;
export function clearPasswordReset() {
  generation++;
  flow = null;
}
export function beginPasswordReset(email: string, owner: string | null = null) {
  generation++;
  flow = { email: email.trim().toLowerCase(), token: "", owner, generation };
  return generation;
}
export function getPasswordReset() {
  return flow ? { ...flow } : null;
}
export function invalidateResetToken() {
  if (flow) {
    flow.token = "";
    flow.generation = ++generation;
  }
}
export function acceptResetToken(
  email: string,
  token: string,
  version: number,
) {
  if (
    !flow ||
    flow.generation !== version ||
    flow.email !== email.trim().toLowerCase() ||
    !token
  )
    throw Error("Password reset session changed. Please start again.");
  flow.token = token;
}
