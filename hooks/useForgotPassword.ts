import api from "@/utils/api";
import { getErrorMessage } from "@/utils/errrorHandler";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useAlertDialog } from "./useAlertDialog";

export const useForgotPassword = () => {
  const router = useRouter();
  const { showError } = useAlertDialog();

  return useMutation({
    mutationFn: async (data: { email: string }) => {
      const response = await api.post("/auth/forgot-password", data);
      return response.data;
    },
    onSuccess: async (responseData, variables) => {
      if (responseData?.success) {
        await AsyncStorage.setItem("reset_email", variables.email);
        setTimeout(() => {
          router.push("/otp");
        }, 500);
      } else {
        //// Prioritize message from backend
        const message =
          responseData?.message ||
          responseData?.error ||
          JSON.stringify(responseData);
        showError(message);
      }
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error);
      showError(message);
    },
  });
};
