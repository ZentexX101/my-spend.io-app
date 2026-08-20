// otp 6 text input
import React, { RefObject, useState } from "react";
import { Text, TextInput, View } from "react-native";

interface OtpInputProps {
  otp: string[];
  inputRefs: RefObject<(TextInput | null)[]>;
  onChange: (text: string, index: number) => void;
  onKeyPress: (event: any, index: number) => void;
  disabled?: boolean;
}

const OtpInput: React.FC<OtpInputProps> = ({
  otp,
  inputRefs,
  onChange,
  onKeyPress,
  disabled = false,
}) => {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  return (
    <View className="flex ">
      <Text className="text-inputFieldLabel mb-2 font-PlusJakartaSans-Regular text-[12px]">
        Code
      </Text>
      {/* otp boxes */}
      <View className="flex-row items-center justify-between  w-full mb-2">
        {otp.map((digit, index) => (
          <React.Fragment key={index}>
            <TextInput
              ref={(ref) => {
                inputRefs.current[index] = ref;
              }}
              value={digit}
              onChangeText={(text) => onChange(text, index)}
              onKeyPress={(event) => onKeyPress(event, index)}
              onFocus={() => setFocusedIndex(index)}
              onBlur={() => setFocusedIndex(null)}
              keyboardType="numeric"
              maxLength={6}
              editable={!disabled}
              selectTextOnFocus
              className={`
              aspect-square rounded-[4px] text-center text-[14px] text-primaryBlack font-PlusJakartaSans-Regular bg-inputField
              ${
                focusedIndex === index
                  ? "border-2 border-primaryBlack"
                  : "border border-transparent"
              }
            `}
              style={{
                height: 40.33,
                maxWidth: 40.33,
                paddingHorizontal: 14,
                paddingVertical: 10,
              }}
            />

            {index === 2 && (
              <Text className="text-[12px] font-PlusJakartaSans-Regular text-primaryBlack">
                -
              </Text>
            )}
          </React.Fragment>
        ))}
      </View>
      <Text className="text-primaryGray text-[10px] font-PlusJakartaSans-Regular">
        This field is required
      </Text>
    </View>
  );
};

export default OtpInput;
