import React, { Dispatch, RefObject, SetStateAction } from "react";
import { Text, TextInput, View } from "react-native";

export interface UnverifiedUserData {
  token: string;
  user: any;
}
interface EmailFieldProps {
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  unverifiedUserData?: UnverifiedUserData | null;
  setUnverifiedUserData?: Dispatch<SetStateAction<UnverifiedUserData | null>>;
  passwordInputRef: RefObject<TextInput | null>;
  isLoading: boolean;
  isResending?: boolean;
}

const EmailField: React.FC<EmailFieldProps> = ({
  email,
  setEmail,
  unverifiedUserData,
  setUnverifiedUserData,
  passwordInputRef,
  isLoading,
  isResending = false,
}) => {
  return (
    <View>
      <Text className="text-[12px] font-PlusJakartaSans-medium-500 text-inputFieldLabel mb-[6px]">
        Email Address
      </Text>
      <TextInput
        className="rounded-md font-PlusJakartaSans-medium-500 text-[12px] bg-inputField h-12 border border-inputFieldBorder mb-3"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          //clear unverified state when email changes
          if (unverifiedUserData && setUnverifiedUserData)
            setUnverifiedUserData(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInputRef.current?.focus()}
        editable={!isLoading && !isResending}
      />
    </View>
  );
};

export default EmailField;
