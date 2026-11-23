// Each opted-in header owns a preview only while focused. Root NotificationSync owns count/socket refresh.
import BellIcon from "@/assets/icons/onboarding/solar_bell-linear.svg";
import ScalePressable from "@/components/ui/ScalePressable";
import { useInbox } from "@/hooks/useInbox";
import { useAuth } from "@/providers/AuthContexProvider";
import {
  notificationPanelFrame,
  type NotificationAnchor,
} from "@/utils/notificationPanel";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import NotificationPanel from "./NotificationPanel";

export default function NotificationBell({
  light = false,
}: {
  light?: boolean;
}) {
  const trigger = useRef<View>(null);
  const [anchor, setAnchor] = useState<
    (NotificationAnchor & { account: string }) | null
  >(null);
  const generation = useRef(0);
  const navigating = useRef(false);
  const { user } = useAuth();
  const account = user?.userId;
  const viewport = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const data = useInbox({
    enabled: !!anchor && anchor.account === account,
    poll: false,
    countEnabled: false,
  });
  const open = !!anchor && anchor.account === account && data.available;
  const close = () => {
    generation.current++;
    setAnchor(null);
  };
  useEffect(() => {
    // This is a cancellation counter, not a native node. Cleanup invalidates the latest request.
    const pendingMeasurement = generation;
    pendingMeasurement.current++;
    setAnchor(null);
    navigating.current = false;
    return () => {
      pendingMeasurement.current++;
    };
  }, [
    account,
    data.available,
    viewport.width,
    viewport.height,
    insets.top,
    insets.bottom,
    insets.left,
    insets.right,
  ]);
  useEffect(() => {
    const subscriptions = (["keyboardDidShow", "keyboardDidHide"] as const).map(
      (event) =>
        Keyboard.addListener(event, () => {
          generation.current++;
          setAnchor(null);
        }),
    );
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  const toggle = () => {
    if (open) return close();
    if (!account || !data.available) return;
    Keyboard.dismiss();
    navigating.current = false;
    const request = ++generation.current;
    trigger.current?.measureInWindow((x, y, width, height) => {
      if (request === generation.current && width > 0 && height > 0)
        setAnchor({ x, y, width, height, account });
    });
  };
  const viewAll = () => {
    if (navigating.current) return;
    navigating.current = true;
    close();
    if (pathname === "/notification") router.setParams({ expandRecent: "1" });
    else
      router.push({ pathname: "/notification", params: { expandRecent: "1" } });
  };
  return (
    <View ref={trigger} collapsable={false}>
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`Notifications${data.unread === undefined ? "" : `, ${data.unread} unread`}`}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        className="h-11 w-11 items-center justify-center rounded-full"
      >
        {({ pressed }) => (
          <>
            <BellIcon
              width={24}
              height={24}
              color={
                pressed || open ? "#00A46B" : light ? "#FFFFFF" : "#545454"
              }
            />
            {!!data.unread && (
              <View
                pointerEvents="none"
                className="absolute right-0 top-0 min-w-4 items-center rounded-full bg-primaryGreen px-1"
              >
                <Text className="font-PlusJakartaSans-SemiBold text-[10px] text-white">
                  {data.unread > 99 ? "99+" : data.unread}
                </Text>
              </View>
            )}
          </>
        )}
      </ScalePressable>
      {open && anchor && (
        <NotificationPanel
          data={data}
          frame={notificationPanelFrame(anchor, viewport, insets)}
          onClose={close}
          onMessage={(row) => {
            if (navigating.current) return;
            if (!row.isRead) void data.mark(row);
            viewAll();
          }}
          onViewAll={viewAll}
        />
      )}
    </View>
  );
}
