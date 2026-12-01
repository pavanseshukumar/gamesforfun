import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { PrimaryButton, TextButton } from "../../components/Buttons";
import Mascot, { MASCOTS } from "../../components/Mascot";
import BuddyField, {
  BUDDY_ORDER,
  stageLayout,
  TAGLINES,
  toneFor,
  useToneStyle,
} from "../../components/onboarding/BuddyField";
import { Steps, Wordmark } from "../../components/onboarding/OnboardingScreen";
import PressableScale from "../../components/PressableScale";
import { haptic } from "../../lib/haptics";
import { useLaunch } from "../../lib/launch";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS, INK } from "../../theme";

const LAST = BUDDY_ORDER.length - 1;

/** Round white button at the stage's edge: steps to the previous / next buddy. */
function Arrow({ dir, onPress, hidden }) {
  return (
    <View
      pointerEvents={hidden ? "none" : "auto"}
      style={{ position: "absolute", opacity: hidden ? 0 : 1, [dir < 0 ? "left" : "right"]: 14 }}
    >
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? "Previous buddy" : "Next buddy"}
      >
        <View
          className="h-12 w-12 items-center justify-center rounded-full"
          style={{
            backgroundColor: "rgba(255,255,255,0.88)",
            shadowColor: "#1A1A40",
            shadowOpacity: 0.12,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 3,
          }}
        >
          <Ionicons name={dir < 0 ? "chevron-back" : "chevron-forward"} size={22} color={INK} />
        </View>
      </PressableScale>
    </View>
  );
}

/**
 * First intro screen: meet the cast one buddy at a time. Swiping floods the
 * whole screen from one buddy's colour to the next; the splash hands off here
 * with its buddy already standing where this one stands.
 */
export default function MeetYourBuddy() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const stage = stageLayout(width, height, insets.top, insets.bottom);
  const revealed = useLaunch((st) => st.revealed);
  const storedAvatar = useGameStore((s) => s.avatar);
  const setAvatar = useGameStore((s) => s.setAvatar);

  const [start] = useState(() => Math.max(0, BUDDY_ORDER.indexOf(storedAvatar)));
  const [index, setIndex] = useState(start);
  const progress = useSharedValue(start);
  const scroller = useAnimatedRef();
  const toneStyle = useToneStyle(progress);

  const onScroll = useAnimatedScrollHandler((e) => {
    progress.set(Math.min(LAST, Math.max(0, e.contentOffset.x / width)));
  });
  // The page the swipe has crossed into drives the name, line and dots.
  useAnimatedReaction(
    () => Math.round(progress.value),
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(setIndex, now);
    },
  );

  const goTo = (i) => {
    const next = Math.min(LAST, Math.max(0, i));
    haptic.select();
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  const key = BUDDY_ORDER[index];
  const tone = toneFor(key);
  const dark = tone !== INK;
  const lightTop = `${Math.round(((stage.top + stage.height / 2) / height) * 100)}%`;

  const choose = () => {
    setAvatar(key);
    router.push("/onboarding/name");
  };

  return (
    <BuddyField progress={progress} lightTop={lightTop}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <View className="h-16 flex-row items-center justify-between px-5">
          <Wordmark tone={tone} />
          <Steps step={0} tone={tone} />
        </View>

        <View style={{ height: stage.height, justifyContent: "center" }}>
          <Animated.ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
            contentOffset={{ x: start * width, y: 0 }}
            // Layout can fire again (rotation, returning to this screen): stay on the buddy shown.
            onLayout={() =>
              scroller.current?.scrollTo({ x: Math.round(progress.get()) * width, animated: false })
            }
          >
            {BUDDY_ORDER.map((k, i) => (
              <View
                key={k}
                style={{
                  width,
                  height: stage.height,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                accessibilityElementsHidden={i !== index}
                importantForAccessibility={i === index ? "auto" : "no-hide-descendants"}
              >
                <Mascot
                  variant={k}
                  size={stage.size}
                  mood={i === index ? "cheer" : "happy"}
                  animated={Math.abs(i - index) <= 1}
                />
              </View>
            ))}
          </Animated.ScrollView>
          <Arrow dir={-1} onPress={() => goTo(index - 1)} hidden={index === 0} />
          <Arrow dir={1} onPress={() => goTo(index + 1)} hidden={index === LAST} />
        </View>

        {/* Keyed on the splash: the words arrive as it fades, the buddy is already here. */}
        <View
          key={revealed ? "shown" : "waiting"}
          style={{ flex: 1, alignItems: "center", paddingHorizontal: 24 }}
        >
          <Animated.View key={key} entering={FadeIn.duration(220)} style={{ alignItems: "center" }}>
            <Animated.Text
              style={[display(Math.min(60, Math.round(width * 0.15))), toneStyle]}
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
            >
              {MASCOTS[key].name}
            </Animated.Text>
            <Animated.Text
              style={[
                {
                  fontFamily: FONTS.semi,
                  fontSize: 17,
                  lineHeight: 24,
                  textAlign: "center",
                  opacity: 0.8,
                },
                toneStyle,
              ]}
            >
              {TAGLINES[key]}
            </Animated.Text>
          </Animated.View>
        </View>

        <View className="px-6 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
          <PrimaryButton title="This is my buddy!" icon="heart" onPress={choose} inverse={dark} />
          <TextButton
            title="I already have an account"
            color={tone}
            onPress={() =>
              router.push({ pathname: "/onboarding/sign-in", params: { mode: "back", buddy: key } })
            }
            style={{ marginTop: 4 }}
          />
        </View>
      </View>
    </BuddyField>
  );
}
