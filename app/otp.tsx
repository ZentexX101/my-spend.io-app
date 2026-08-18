import { useAlertDialog } from "@/hooks/useAlertDialog";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";

const OtpScreen = () => {
  const router = useRouter();
  const { showError, showSuccess } = useAlertDialog();
  const [email, setEmail] = useState("");
  const inputRefs = useRef<(TextInput | null)[]>([]);

  // fetching the stored email from forgot password page from local storage
  useEffect(() => {
    const getEmail = async () => {
      const storedEmail = await AsyncStorage.getItem("reset_email");
      if (storedEmail) {
        setEmail(storedEmail);
      } else {
        showError("Please enter your email first");
        router.replace("/forgot-password");
      }
    };
    getEmail();
  }, []);
  return (
    <View>
      <Text>OtpScreen</Text>
    </View>
  );
};

export default OtpScreen;
