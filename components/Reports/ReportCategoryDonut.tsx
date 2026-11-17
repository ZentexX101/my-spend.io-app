// UI-thread sweep and independent slice movement; financial values stay in helpers.
import { useNavigation, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);
export interface ReportDonutSlice {
  id: string;
  amount: number;
  color: string;
}
const SWEEP_DURATION = 700;

// Closed annular sectors give SVG a real hole and exact touch boundaries.
function sectorPath(
  center: number,
  inner: number,
  outer: number,
  start: number,
  sweep: number,
  dx: number,
  dy: number,
) {
  "worklet";
  if (sweep <= 0.00001) return "M 0 0";
  const cx = center + dx;
  const cy = center + dy;
  const end = start + sweep;
  const mid = start + sweep / 2;
  const point = (r: number, angle: number) =>
    `${cx + r * Math.cos(angle)} ${cy + r * Math.sin(angle)}`;
  // Two arcs also support the single-category full-circle case.
  return `M ${point(outer, start)} A ${outer} ${outer} 0 0 1 ${point(outer, mid)} A ${outer} ${outer} 0 0 1 ${point(outer, end)} L ${point(inner, end)} A ${inner} ${inner} 0 0 0 ${point(inner, mid)} A ${inner} ${inner} 0 0 0 ${point(inner, start)} Z`;
}

function Slice({
  row,
  start,
  fraction,
  radius,
  innerRatio,
  center,
  selected,
  reveal,
  active,
  onSelect,
}: {
  row: ReportDonutSlice;
  start: number;
  fraction: number;
  radius: number;
  innerRatio: number;
  center: number;
  selected: boolean;
  reveal: SharedValue<number>;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const lift = useSharedValue(0);
  const angle = (start + fraction / 2) * Math.PI * 2 - Math.PI / 2;
  const gap = fraction < 1 ? Math.min(0.018, fraction * Math.PI * 0.15) : 0;
  useEffect(() => {
    lift.value = withTiming(selected ? 1 : 0, {
      duration: 320,
      easing: Easing.inOut(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
    return () => cancelAnimation(lift);
  }, [selected, lift, reduceMotion]);
  const arcProps = useAnimatedProps(() => {
    const visible = Math.max(0, Math.min(fraction, reveal.value - start));
    const sweep = Math.max(0, visible * Math.PI * 2 - gap);
    return {
      d: sectorPath(
        center,
        radius * innerRatio,
        radius + lift.value * 8,
        start * Math.PI * 2 - Math.PI / 2 + gap / 2,
        sweep,
        Math.cos(angle) * lift.value * 3,
        Math.sin(angle) * lift.value * 3,
      ),
      opacity: sweep > 0 ? 1 : 0,
    };
  });
  return (
    <AnimatedPath
      animatedProps={arcProps}
      fill={row.color}
      onPress={() => {
        if (active) onSelect(row.id);
      }}
    />
  );
}

export default function ReportCategoryDonut({
  rows,
  radius,
  selectedId,
  active,
  onSelect,
  children,
  onReady,
  preparing = false,
  innerRatio = 0.79,
}: {
  rows: ReportDonutSlice[];
  radius: number;
  selectedId: string | null;
  active: boolean;
  onSelect: (id: string) => void;
  children: ReactNode;
  onReady?: () => void;
  preparing?: boolean;
  innerRatio?: number;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const [laidOut, setLaidOut] = useState(false);
  const hasPlayed = useRef(false);
  const reduceMotion = useReducedMotion();
  const reveal = useSharedValue(
    !preparing && (reduceMotion || !active) ? 1 : 0,
  );
  // The centre and first visible arc arrive in the same UI frame, without a
  // separate React state update partway through the reveal.
  const presentationStyle = useAnimatedStyle(() => ({
    opacity: reveal.value > 0 ? 1 : 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const center = radius + 12;
  useLayoutEffect(() => {
    if (preparing) {
      cancelAnimation(reveal);
      reveal.value = 0;
      return;
    }
    if (!active || reduceMotion || !rows.length) {
      cancelAnimation(reveal);
      reveal.value = 1;
      return;
    }
    if (!laidOut) return;
    // A revisited page was already visible during the swipe. Restarting its
    // sweep at settle would flash from a full ring back to an empty one.
    // Filter/data changes remount the keyed body and still get a fresh sweep.
    if (hasPlayed.current) {
      reveal.value = 1;
      return;
    }
    hasPlayed.current = true;
    reveal.value = 0;
    let running = true;
    let transitioning = false;
    const stop = () => cancelAnimation(reveal);
    const start = () => {
      stop();
      if (!running || transitioning || !navigation.isFocused()) return;
      reveal.value = 0;
      reveal.value = withTiming(1, {
        duration: SWEEP_DURATION,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.System,
      });
    };
    const unsubscribeStart = navigation.addListener("transitionStart", () => {
      transitioning = true;
      stop();
    });
    const unsubscribeEnd = navigation.addListener(
      "transitionEnd",
      ({ data }) => {
        if (data.closing) return;
        transitioning = false;
        start();
      },
    );
    const unsubscribeBlur = navigation.addListener("blur", stop);
    start();
    return () => {
      running = false;
      stop();
      unsubscribeStart();
      unsubscribeEnd();
      unsubscribeBlur();
    };
  }, [
    active,
    laidOut,
    preparing,
    navigation,
    reduceMotion,
    rows.length,
    reveal,
  ]);
  let start = 0;
  const slices = rows.map((row) => {
    const fraction = total > 0 ? row.amount / total : 0;
    const offset = start;
    start += fraction;
    return { row, fraction, offset };
  });
  // SVG paints later siblings on top. Keep stable keys and angles when reordering.
  const paintOrder = [
    ...slices.filter(({ row }) => row.id !== selectedId),
    ...slices.filter(({ row }) => row.id === selectedId),
  ];
  return (
    <View
      style={{ width: center * 2, height: center * 2 }}
      onLayout={() => {
        setLaidOut(true);
        onReady?.();
      }}
    >
      <Animated.View style={presentationStyle}>
        <Svg width={center * 2} height={center * 2}>
          {!rows.length && (
            <Circle
              cx={center}
              cy={center}
              r={(radius * (1 + innerRatio)) / 2}
              stroke="#E9E9E9"
              strokeWidth={radius * (1 - innerRatio)}
              fill="none"
            />
          )}
          {paintOrder.map(({ row, fraction, offset }) => {
            return (
              <Slice
                key={row.id}
                row={row}
                start={offset}
                fraction={fraction}
                radius={radius}
                innerRatio={innerRatio}
                center={center}
                selected={row.id === selectedId}
                reveal={reveal}
                active={active}
                onSelect={onSelect}
              />
            );
          })}
        </Svg>
        {children}
      </Animated.View>
    </View>
  );
}
