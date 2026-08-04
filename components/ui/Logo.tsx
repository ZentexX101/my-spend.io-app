import { Image } from "expo-image";
import React from "react";
import { scale } from "react-native-size-matters";

interface LogoProps {
  logoWidth?: number;
  logoHeight?: number;
}

const Logo = ({ logoWidth = 153, logoHeight = 36 }: LogoProps) => {
  return (
    <Image
      source={require("@/assets/logo2.png")}
      style={{
        width: scale(logoWidth),
        height: scale(logoHeight),
        alignSelf: "center",
      }}
      contentFit="contain"
    />
  );
};

export default Logo;
