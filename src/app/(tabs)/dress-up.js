import { Ionicons } from "@expo/vector-icons";
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GLASS, MUTED } from "../../components/BuddyPage";
import Swatch from "../../components/dressup/Swatch";
import Mascot, { MASCOTS } from "../../components/Mascot";
import BuddyField, {
  auraColour,
  BUDDY_ORDER,
  introPose,
  TAGLINES,
} from "../../components/onboarding/BuddyField";
import Podium from "../../components/Podium";
import PressableScale from "../../components/PressableScale";
import { StageButton } from "../../components/stage/StageHud";
import useOutfit from "../../games/useOutfit";
import { isUnlocked, itemById, ITEMS, needText, progressTo, SLOTS } from "../../games/wardrobe";
import { haptic } from "../../lib/haptics";
import { DURATION, settle } from "../../lib/motion";
import { sfx } from "../../lib/sound";
import { useGameStore } from "../../store/useGameStore";
import { display, FONTS } from "../../theme";
import useScrollTopOnFocus from "../../lib/useScrollTopOnFocus";

const GAP = 10;
const LAST = BUDDY_ORDER.length - 1;
const TRY_ON_MS = 2600; // how long a locked item stays on for a look
const GOLD = "#FFD84D";
// Saving the buddy redraws every screen that shows it (Home stays mounted, the
// tab bar, the backdrop), so it waits until the stage has settled on one.
const SAVE_AFTER_MS = 450;
const KICKER = {
  fontFamily: FONTS.black,
  fontSize: 12,
  letterSpacing: 1.4,
  textTransform: "uppercase",
};

/** A worn item as a glass chip; tapping it takes the item off. */
function WornChip({ item, onRemove }) {
  return (
    <PressableScale
      onPress={onRemove}
      accessibilityRole="button"
      accessibilityLabel={`Take off ${item.name}`}
    >
      <View
        style={{ ...GLASS, borderRadius: 999 }}
        className="flex-row items-center py-1.5 pl-3 pr-2"
      >
        <Text className="font-body-bold text-xs text-white">{item.name}</Text>
        <View
          className="ml-1.5 h-5 w-5 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
        >
          <Ionicons name="close" size={12} color="#FFFFFF" />
        </View>
      </View>
    </PressableScale>
  );
}

/** Round white button at the stage's edge: steps to the previous / next buddy (as in the intro). */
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
          style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
        >
          <Ionicons name={dir < 0 ? "chevron-back" : "chevron-forward"} size={22} color="#FFFFFF" />
        </View>
      </PressableScale>
    </View>
  );
}

/** One buddy on its podium (drawn only near the one on show). Memoised so a buddy change redraws only the pages it touches. */
const StagePage = memo(function StagePage({
  k,
  here,
  near,
  cheering,
  outfit,
  size,
  width,
  stageH,
}) {
  return (
    <View
      style={{ width, height: stageH, alignItems: "center", justifyContent: "flex-end" }}
      accessibilityElementsHidden={!here}
      importantForAccessibility={here ? "auto" : "no-hide-descendants"}
    >
      {/* Only the buddy on show and its neighbours (what a swipe can reveal) are drawn. */}
      {near ? (
        <>
          <Podium size={size} colour={auraColour(k)} id={k} />
          <View style={{ marginBottom: size * 0.12 }}>
            <Mascot
              variant={k}
              size={size}
              // Its own fixed pose, as in the intro: trying things on only changes its face.
              pose={introPose(k).pose}
              mood={here && cheering ? "cheer" : introPose(k).mood}
              outfit={outfit}
              animated={here}
            />
          </View>
        </>
      ) : null}
    </View>
  );
});

/**
 * The fitting room's stage, like the intro: swipe (or tap the arrows or dots)
 * to meet each buddy on the podium, already wearing your outfit. The screen
 * floods to that buddy's colour as you swipe; landing on one makes it yours.
 */
function BuddyPager({
  index,
  outfit,
  trial,
  stats,
  cheer,
  width,
  size,
  progress,
  committed, // index of the buddy the player has
  onIndex,
}) {
  const scroller = useAnimatedRef();
  const dragging = useRef(false);
  // Keep the stage on the saved buddy whenever it changes.
  useEffect(() => {
    scroller.current?.scrollTo({ x: committed * width, animated: true });
  }, [committed, width, scroller]);
  const onScroll = useAnimatedScrollHandler((e) => {
    progress.set(Math.min(LAST, Math.max(0, e.contentOffset.x / width)));
  });
  const pending = useRef(null); // where an arrow is taking the stage
  const [target, setTarget] = useState(null); // shown at once, before the buddy is saved
  const landTimer = useRef(null);
  useEffect(() => () => clearTimeout(landTimer.current), []);
  const goTo = (step) => {
    const from = pending.current ?? index;
    const next = Math.min(LAST, Math.max(0, from + step));
    if (next === from) return;
    haptic.select();
    pending.current = next;
    setTarget(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
    clearTimeout(landTimer.current);
    landTimer.current = setTimeout(() => {
      pending.current = null;
      onIndex(next); // save first, so the old name never flashes back
      setTarget(null);
    }, 360);
  };
  // The name and tagline follow an arrow straight away; the save follows the glide.
  const key = BUDDY_ORDER[target ?? index];
  const stageH = size * 1.32;

  return (
    <View>
      <View style={{ height: stageH, justifyContent: "center" }}>
        <Animated.ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          // Only a finished swipe changes the buddy, never a scroll during layout.
          // Only a finger swipe changes the buddy: layout and programmatic scrolls never do.
          onScrollBeginDrag={() => {
            dragging.current = true;
          }}
          onMomentumScrollEnd={(e) => {
            if (!dragging.current) return;
            dragging.current = false;
            const x = e.nativeEvent.contentOffset.x;
            // A vertical scroll that brushes the stage barely moves it: only a real
            // swipe (half a page or more) picks a new buddy; anything less snaps back.
            if (Math.abs(x - committed * width) < width * 0.5) {
              scroller.current?.scrollTo({ x: committed * width, animated: true });
              return;
            }
            onIndex(Math.min(LAST, Math.max(0, Math.round(x / width))));
          }}
          scrollEventThrottle={16}
          contentOffset={{ x: committed * width, y: 0 }}
          // After any layout pass, show the player's own buddy.
          onLayout={() => scroller.current?.scrollTo({ x: committed * width, animated: false })}
        >
          {BUDDY_ORDER.map((k, i) => (
            <StagePage
              key={k}
              k={k}
              here={i === index}
              near={Math.abs(i - index) <= 1}
              cheering={i === index && !!(cheer || trial)}
              outfit={outfit}
              size={size}
              width={width}
              stageH={stageH}
            />
          ))}
        </Animated.ScrollView>
        <Arrow dir={-1} onPress={() => goTo(-1)} hidden={index === 0} />
        <Arrow dir={1} onPress={() => goTo(1)} hidden={index === LAST} />
      </View>

      <View style={{ alignItems: "center", paddingHorizontal: 24, marginTop: 8 }}>
        <Animated.View key={key} entering={FadeIn.duration(220)} style={{ alignItems: "center" }}>
          <Text style={[KICKER, { color: auraColour(key) }]}>
            Buddy {BUDDY_ORDER.indexOf(key) + 1} of {BUDDY_ORDER.length}
          </Text>
          <Text style={[display(40), { color: "#FFFFFF" }]} accessibilityLiveRegion="polite">
            {MASCOTS[key].name}
          </Text>
        </Animated.View>
        <View style={{ minHeight: 48, justifyContent: "center" }}>
          {trial ? (
            <Animated.View
              key={trial.id}
              entering={FadeInDown.duration(220)}
              exiting={FadeOut.duration(180)}
            >
              <View
                className="flex-row items-center px-4 py-2.5"
                style={{ ...GLASS, borderRadius: 18, borderColor: "rgba(255,216,77,0.3)" }}
              >
                <Ionicons name="lock-closed" size={14} color={GOLD} />
                <View className="ml-2">
                  <Text className="font-body-black text-sm text-white">Trying on {trial.name}</Text>
                  <Text className="font-body-semi text-xs" style={{ color: MUTED }}>
                    Unlocks at {needText(trial.need)} · {Math.round(progressTo(trial, stats) * 100)}
                    % there
                  </Text>
                </View>
              </View>
            </Animated.View>
          ) : (
            <Text className="text-center font-body-semi text-base" style={{ color: MUTED }}>
              {TAGLINES[key]}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

export default function DressUp() {
  const { width } = useWindowDimensions();
  const savedAvatar = useGameStore((s) => s.avatar);
  // The buddy on show: a picked one shows at once and is saved a moment later.
  const [picked, setPicked] = useState(null);
  const avatar = picked ?? savedAvatar;
  const pickedRef = useRef(null);
  const saveTimer = useRef(null);
  // The wardrobe draws ten buddies; it follows a change in a pass React can pause.
  const drawerBuddy = useDeferredValue(avatar);
  const insets = useSafeAreaInsets();
  const scroller = useScrollTopOnFocus(); // back at the top on every visit
  const setAvatar = useGameStore((s) => s.setAvatar);
  const setOutfitItem = useGameStore((s) => s.setOutfitItem);
  const { outfit, stats } = useOutfit();

  const [slot, setSlot] = useState("hat");
  const [cheer, setCheer] = useState(0); // bumps on every change: the buddy cheers briefly
  const [trial, setTrial] = useState(null); // a locked item being tried on for a moment
  const trialTimer = useRef(null);

  useEffect(() => {
    if (!cheer) return undefined;
    const id = setTimeout(() => setCheer(0), 1300);
    return () => clearTimeout(id);
  }, [cheer]);
  useEffect(() => () => clearTimeout(trialTimer.current), []);
  // Leaving before the save: save now.
  useEffect(
    () => () => {
      clearTimeout(saveTimer.current);
      if (pickedRef.current) useGameStore.getState().setAvatar(pickedRef.current);
    },
    [],
  );

  const unlockedCount = useMemo(() => ITEMS.filter((i) => isUnlocked(i, stats)).length, [stats]);
  const shown = useMemo(
    () => (trial ? { ...outfit, [trial.slot]: trial.id } : outfit),
    [trial, outfit],
  );
  const worn = SLOTS.map((s) => itemById(outfit[s.id])).filter(Boolean);
  const items = [null, ...ITEMS.filter((i) => i.slot === slot)];

  // Phones: three swatches across. Tablets: a wider drawer with five across.
  const columns = width >= 700 ? 5 : 3;
  const inner = Math.min(width, columns === 5 ? 820 : 560) - 40;
  const swatchW = Math.floor((inner - GAP * (columns - 1)) / columns);
  const buddySize = Math.min(230, width * 0.54);

  // The stage pages through the cast; the field floods between buddy colours.
  const index = Math.max(0, BUDDY_ORDER.indexOf(avatar));
  const progress = useSharedValue(index);
  const accent = auraColour(BUDDY_ORDER[index]);
  const drawerAccent = auraColour(drawerBuddy);

  const endTrial = () => {
    clearTimeout(trialTimer.current);
    setTrial(null);
  };

  const wear = (s, id) => {
    endTrial();
    setOutfitItem(s, id);
    haptic.success();
    sfx(id ? "star" : "select");
    setCheer((c) => c + 1);
  };

  // The saved buddy is the one truth: name, dots and colour follow it.
  const onIndex = (i) => {
    progress.set(settle(i, DURATION.base));
    if (BUDDY_ORDER[i] === avatar) return;
    endTrial();
    const key = BUDDY_ORDER[i];
    pickedRef.current = key;
    setPicked(key);
    setCheer((c) => c + 1);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      pickedRef.current = null;
      setAvatar(key);
      setPicked(null);
    }, SAVE_AFTER_MS);
  };

  const choose = (item) => {
    if (item && !isUnlocked(item, stats)) {
      // Try it on for a moment, so the child sees what they're playing for.
      clearTimeout(trialTimer.current);
      setTrial(item);
      haptic.select();
      sfx("whoosh");
      trialTimer.current = setTimeout(() => setTrial(null), TRY_ON_MS);
      return;
    }
    const id = item?.id ?? null;
    // Tapping what's worn takes it off again.
    wear(slot, outfit[slot] === id ? null : id);
  };

  const chooseRef = useRef(choose);
  useLayoutEffect(() => {
    chooseRef.current = choose;
  });
  const onPick = useCallback((item) => chooseRef.current(item), []);

  return (
    <BuddyField progress={progress} around={index} lightTop="24%">
      <ScrollView
        ref={scroller}
        style={{ paddingTop: insets.top }}
        // Room for the floating tab bar, so the drawer's last row ends clear of it.
        contentContainerStyle={{ paddingBottom: insets.bottom + 150 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(400)}>
          <View className="flex-row items-end justify-between px-5 pt-3">
            <View>
              <Text style={[KICKER, { color: GOLD }]}>The fitting room</Text>
              <Text style={[display(44), { color: "#FFFFFF" }]} accessibilityRole="header">
                Dress up
              </Text>
            </View>
            <View className="mb-2 flex-row items-center gap-2">
              <View
                style={{ ...GLASS, borderRadius: 999 }}
                className="flex-row items-center px-3.5 py-2"
                accessibilityLabel={`${unlockedCount} of ${ITEMS.length} items unlocked`}
              >
                <Ionicons name="shirt" size={15} color={GOLD} />
                <Text className="ml-1.5 font-body-black text-sm text-white">
                  {unlockedCount}
                  <Text className="font-body-bold" style={{ color: MUTED }}>
                    {" "}
                    / {ITEMS.length}
                  </Text>
                </Text>
              </View>
              <StageButton
                icon="refresh"
                label="Take everything off"
                onPress={() => {
                  endTrial();
                  for (const s of SLOTS) setOutfitItem(s.id, null);
                  setCheer((c) => c + 1);
                }}
              />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeIn.duration(450).delay(80)}>
          <BuddyPager
            index={index}
            outfit={shown}
            trial={trial}
            stats={stats}
            cheer={cheer}
            width={width}
            size={buddySize}
            progress={progress}
            committed={index}
            onIndex={onIndex}
          />
        </Animated.View>

        <View className="mt-3 flex-row flex-wrap justify-center gap-2 px-5">
          {worn.length
            ? worn.map((item) => (
                <WornChip key={item.id} item={item} onRemove={() => wear(item.slot, null)} />
              ))
            : null}
        </View>

        {/* The wardrobe drawer */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(160)}
          style={{ alignItems: "center" }}
        >
          <View style={{ width: inner, marginTop: 22 }}>
            <Text
              style={[KICKER, { color: "rgba(255,255,255,0.5)", marginLeft: 4, marginBottom: 10 }]}
            >
              Wardrobe
            </Text>
            {/* Inline radii: NativeWind classes that change with state can drop on device. */}
            <View
              style={{
                flexDirection: "row",
                padding: 5,
                borderRadius: 999,
                ...GLASS,
              }}
            >
              {SLOTS.map((s) => {
                const on = s.id === slot;
                const all = ITEMS.filter((i) => i.slot === s.id);
                const open = all.filter((i) => isUnlocked(i, stats)).length;
                return (
                  <PressableScale
                    key={s.id}
                    onPress={() => setSlot(s.id)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={{ flex: 1 }}
                  >
                    <View style={{ alignItems: "center", paddingVertical: 9 }}>
                      {/* The selected pill is its own layer, mounted only when selected:
                          Android drops the corner radius when a view that was drawn
                          without a background gains one later. */}
                      {on && (
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: 0,
                            right: 0,
                            borderRadius: 999,
                            backgroundColor: `${accent}33`,
                            borderWidth: 1,
                            borderColor: `${accent}88`,
                          }}
                        />
                      )}
                      <Text
                        className="font-body-black text-sm"
                        style={{ color: on ? "#FFFFFF" : "rgba(255,255,255,0.65)" }}
                      >
                        {s.label}
                      </Text>
                      <Text
                        className="font-body-bold text-[11px]"
                        style={{ color: on ? "#FFD84D" : "rgba(255,255,255,0.45)" }}
                      >
                        {open}/{all.length}
                      </Text>
                    </View>
                  </PressableScale>
                );
              })}
            </View>

            <View
              key={slot}
              style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, marginTop: 14 }}
            >
              {items.map((item, i) => (
                <Animated.View
                  key={item?.id ?? "none"}
                  entering={FadeIn.duration(220).delay(30 * i)}
                >
                  <Swatch
                    item={item}
                    slot={slot}
                    avatar={drawerBuddy}
                    width={swatchW}
                    worn={(outfit[slot] ?? null) === (item?.id ?? null)}
                    unlocked={!item || isUnlocked(item, stats)}
                    progress={item ? progressTo(item, stats) : 1}
                    onPick={onPick}
                    accent={drawerAccent}
                  />
                </Animated.View>
              ))}
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </BuddyField>
  );
}
