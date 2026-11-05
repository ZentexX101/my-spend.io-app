/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primaryGreen: "#00A46B",
        primaryBlack: "#212121",
        primaryGray: "#545454",
        inputFieldLabel: "#363636",
        inputField: "#F0F5F4",
        inputFieldBorder: "#ECECEC",
        dividerLine: "#C8C8C8",
        lightPrimaryGreen: "#EAFFF5",
        validationError: "#EF4444",
        destructive: "#DC4540",
        destructiveLight: "#FFE8E8",
        dialogSurface: "#F9FAFB",
        subtleSurface: "#F8F8F8",
        incomeTotalBackground: "#F0FFDE",
        incomeTotalText: "#69B700",
        incomeAverageBackground: "#E5F9FF",
        incomeAverageText: "#16A7D9",
      },
      fontFamily: {
        "HelveticaNeue-Bold": ["HelveticaNeue-Bold"],
        "PlusJakartaSans-Regular": ["PlusJakartaSans-Regular"],
        "PlusJakartaSans-SemiBold": ["PlusJakartaSans-SemiBold"],
        // "Manrope-Bold": ["Manrope-Bold"],
        "PlusJakartaSans-medium-500": ["PlusJakartaSans-medium-500"],
        "Inter-Regular-400": ["Inter-Regular-400"],
        "PlusJakartaSans-Bold-700": ["PlusJakartaSans-Bold-700"],
      },
    },
  },
  plugins: [],
};
