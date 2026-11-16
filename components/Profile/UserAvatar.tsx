// Shares the authenticated user's avatar across Home, Settings and Profile.
// Uses the existing picture URL; no separate API request is made here.
import type { User } from "@/types/User";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  user: User | null;
  size?: number;
}

function AvatarContent({
  picture,
  initial,
  size,
}: {
  picture: string | null;
  initial: string;
  size: number;
}) {
  // If the remote photo fails, keep showing the user's initial.
  const [failed, setFailed] = useState(false);

  return (
    <View
      accessible={false}
      className="items-center justify-center overflow-hidden bg-lightPrimaryGreen"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      {/* The initial remains underneath the photo while it loads */}
      <Text
        accessible={false}
        className="font-PlusJakartaSans-Bold-700 text-primaryGreen"
        style={{ fontSize: Math.max(12, size * 0.4) }}
      >
        {initial}
      </Text>

      {picture && !failed && (
        <Image
          accessible={false}
          source={{ uri: picture }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={0}
          style={StyleSheet.absoluteFillObject}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

export default function UserAvatar({ user, size = 44 }: Props) {
  const name =
    user?.firstName?.trim() ||
    user?.lastName?.trim() ||
    user?.email?.trim() ||
    "User";

  const picture = user?.picture?.trim() || null;

  return (
    // Remount when the photo/name changes so an earlier image failure can reset.
    <AvatarContent
      key={`${picture ?? "initial"}:${name}`}
      picture={picture}
      initial={name.charAt(0).toUpperCase()}
      size={size}
    />
  );
}
