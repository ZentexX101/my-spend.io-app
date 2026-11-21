import Ionicons from "@expo/vector-icons/Ionicons";
import React, { Dispatch, RefObject, SetStateAction } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";

interface PasswordFieldProps {
  label?: string;
  password: string;
  setPassword: Dispatch<SetStateAction<string>>;
  showPassword: boolean;
  isLoading: boolean;
  isResending?: boolean;
  passwordInputRef: RefObject<TextInput | null>;
  confirmPasswordInputRef?: RefObject<TextInput | null>;
  unverifiedEmail?: string | null;
  setUnverifiedEmail?: Dispatch<SetStateAction<string | null>>;
  setShowPassWord: Dispatch<SetStateAction<boolean>>;
}

const PasswordField: React.FC<PasswordFieldProps> = ({
  password,
  setPassword,
  showPassword,
  isLoading,
  isResending,
  passwordInputRef,
  unverifiedEmail,
  setUnverifiedEmail,
  setShowPassWord,
  confirmPasswordInputRef,
  label = "Password",
}) => {
  return (
    <View>
      <Text className="text-[12px] font-PlusJakartaSans-medium-500 text-inputFieldLabel mb-[6px] ">
        {label}
      </Text>
      <View style={{ position: "relative" }}>
        <TextInput
          className="rounded-md font-PlusJakartaSans-medium-500 text-[12px] bg-inputField h-12 border border-inputFieldBorder mb-2 text-primaryBlack"
          value={password}
          editable={!isLoading && !isResending}
          ref={passwordInputRef}
          secureTextEntry={!showPassword}
          onChangeText={(text) => {
            setPassword(text);
            //clear unverified state when email changes
            if (unverifiedEmail && setUnverifiedEmail) setUnverifiedEmail(null);
          }}
          onSubmitEditing={() => confirmPasswordInputRef?.current?.focus()}
          returnKeyType={confirmPasswordInputRef ? "next" : "done"}
        />
        <TouchableOpacity
          onPress={() => setShowPassWord(!showPassword)}
          style={{ position: "absolute", right: 16, top: 10 }}
        >
          <Ionicons
            name={showPassword ? "eye-off-outline" : "eye-outline"}
            size={22}
            color="#374151"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default PasswordField;
