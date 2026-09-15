import { resetPassword } from "@/api/apis/authService";
import { getErrorMessage } from "@/utils/errrorHandler";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useAlertDialog } from "./useAlertDialog";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const useResetPassword = () => {
  const router = useRouter();
  const { showError, showSuccess } = useAlertDialog();

  return useMutation({
    mutationFn: resetPassword,

    onSuccess: async (responseData) => {
      const isSuccess =
        responseData?.success === true || responseData?.data?.success === true;

      if (!isSuccess) {
        showError(
          responseData?.message ||
            "Failed to reset password. Please try again.",
          "Reset Password Failed",
        );
        return;
      }
      await AsyncStorage.removeItem("reset_email");

      showSuccess(
        "Password reset successfully. Please sign in with your new password.",
        "Success",
      );

      setTimeout(() => {
        router.replace("/sign-in");
      }, 1500);
    },

    onError: (error: unknown) => {
      showError(
        getErrorMessage(error, "Failed to reset password. Please try again."),
        "Reset Password Failed",
      );
    },
  });
};
