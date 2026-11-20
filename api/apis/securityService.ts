// Password/deletion authorization are separate OTP purposes. Sensitive mutation results are reduced before entering UI/cache.
import api from "@/utils/api";
function confirmed(body: { success?: boolean; message?: string }) {
  if (body?.success !== true)
    throw Error(body?.message || "The request could not be confirmed.");
}
export async function requestPasswordOtp(email: string) {
  const response = await api.post("/auth/forgot-password", { email });
  confirmed(response.data);
  return true;
}
export async function verifyPasswordOtp(email: string, otp: string) {
  const response = await api.post("/auth/verify-otp", { email, otp });
  confirmed(response.data);
  const data = response.data.data;
  if (!data?.resetToken || data.email?.toLowerCase() !== email.toLowerCase())
    throw Error("Password reset authorization was not returned.");
  return { resetToken: data.resetToken as string };
}
export async function changePassword(resetToken: string, newPassword: string) {
  if (!resetToken) throw Error("Please verify your email again.");
  const response = await api.put("/auth/reset-password", {
    resetToken,
    newPassword,
  });
  confirmed(response.data);
  return true;
}
export async function sendDeletionOtp(email: string) {
  const response = await api.post("/auth/send-otp-user-deletion", { email });
  confirmed(response.data);
  return true;
}
export async function verifyDeletionOtp(email: string, otp: string) {
  const response = await api.post("/auth/verify-otp-user-deletion", {
    email,
    otp,
  });
  confirmed(response.data);
  return true;
}
export async function scheduleAccountDeletion(otp: string, account: string) {
  const response = await api.delete("/user/delete-profile", { data: { otp } });
  confirmed(response.data);
  if (
    response.data.data?.userId !== account ||
    response.data.data?.isDeleted !== true
  )
    throw Error("Account deletion result could not be confirmed.");
  return true;
}
