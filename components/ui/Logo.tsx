// Reusable app logo that supports the default and Home header variants.
import HomeLogo from "@/assets/icons/home/myspend-logo.svg";
import { Image } from "expo-image";
import React from "react";
import { scale } from "react-native-size-matters";

interface LogoProps {
  logoWidth?: number;
  logoHeight?: number;
  variant?: "default" | "home";
}

const Logo = ({
  logoWidth = 153,
  logoHeight = 36,
  variant = "default",
}: LogoProps) => {
  if (variant === "home") {
    return <HomeLogo width={logoWidth} height={logoHeight} />;
  }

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
