import React, { Dispatch, RefObject, SetStateAction } from "react";
import { ReturnKeyTypeOptions, Text, TextInput, View } from "react-native";

export interface UnverifiedUserData {
  token: string;
  user: any;
}
interface EmailFieldProps {
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  unverifiedUserData?: UnverifiedUserData | null;
  setUnverifiedUserData?: Dispatch<SetStateAction<UnverifiedUserData | null>>;
  passwordInputRef?: RefObject<TextInput | null>;
  isLoading?: boolean;
  isResending?: boolean;
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  containerClassName?: string;
}

const EmailField: React.FC<EmailFieldProps> = ({
  email,
  setEmail,
  unverifiedUserData,
  setUnverifiedUserData,
  passwordInputRef,
  isLoading = false,
  isResending = false,
  returnKeyType = "next",
  onSubmitEditing,
  containerClassName = "mb-3",
}) => {
  return (
    <View className={containerClassName}>
      <Text className="text-[12px] font-PlusJakartaSans-medium-500 text-inputFieldLabel mb-[6px] ">
        Email Address
      </Text>
      <TextInput
        className="rounded-md  font-PlusJakartaSans-medium-500 text-[12px] bg-inputField h-12 border border-inputFieldBorder"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          //clear unverified state when email changes
          if (unverifiedUserData && setUnverifiedUserData)
            setUnverifiedUserData(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        returnKeyType={returnKeyType}
        submitBehavior="submit"
        onSubmitEditing={() => {
          if (onSubmitEditing) {
            onSubmitEditing();
          } else if (passwordInputRef?.current) {
            passwordInputRef.current.focus();
          }
        }}
        editable={!isLoading && !isResending}
      />
    </View>
  );
};

export default EmailField;
