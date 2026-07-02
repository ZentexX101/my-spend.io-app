/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primaryGreen: "#00A46B",
      },
      fontFamily: {
        "HelveticaNeue-Bold": ["HelveticaNeue-Bold"],
        "PlusJakartaSans-Regular": ["PlusJakartaSans-Regular"],
        "PlusJakartaSans-SemiBold": ["PlusJakartaSans-SemiBold"],
      },
    },
  },
  plugins: [],
};
