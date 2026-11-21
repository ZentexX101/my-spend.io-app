import Ionicons from "@expo/vector-icons/Ionicons";
import React, { Dispatch, RefObject, SetStateAction } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
interface ConfirmPasswordFieldProps {
  confirmPassword: string;
  setConfirmPassword: Dispatch<SetStateAction<string>>;
  showConfirmPassword: boolean;
  isLoading: boolean;
  setShowConfirmPassword: Dispatch<SetStateAction<boolean>>;
  confirmPasswordInputRef: RefObject<TextInput | null>;
  onFocus?: () => void;
}

const ConfirmPasswordField: React.FC<ConfirmPasswordFieldProps> = ({
  confirmPassword,
  setConfirmPassword,
  showConfirmPassword,
  isLoading,
  setShowConfirmPassword,
  confirmPasswordInputRef,
  onFocus,
}) => {
  return (
    <View>
      <Text className="text-[12px] font-PlusJakartaSans-medium-500 text-inputFieldLabel mb-[6px]">
        Confirm Password
      </Text>
      <View style={{ position: "relative" }}>
        <TextInput
          className="rounded-md font-PlusJakartaSans-medium-500 text-[12px] bg-inputField h-12 border  border-inputFieldBorder mb-2 text-primaryBlack"
          value={confirmPassword}
          editable={!isLoading}
          ref={confirmPasswordInputRef}
          secureTextEntry={!showConfirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
          }}
          onFocus={onFocus}
          returnKeyType="done"
        />
        <TouchableOpacity
          onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          style={{ position: "absolute", right: 16, top: 10 }}
        >
          <Ionicons
            name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
            size={22}
            color="#374151"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default ConfirmPasswordField;
