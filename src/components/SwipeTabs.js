import { createStandardRouterNavigator, TabRouter } from "expo-router";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import PagerView from "react-native-pager-view";

import { MASCOTS } from "../games/buddies";
import { useGameStore } from "../store/useGameStore";
import TabBar from "./TabBar";

// Lets a sideways scroller inside a tab pause the page swipe while a finger is on it.
const PagerHold = createContext(null);
const NO_HOLD = {};

/**
 * Touch props for a horizontal ScrollView inside a tab (game shelves, carousels,
 * the buddy picker). On Android the pager claims a sideways drag before a nested
 * row can, so the row never scrolled; while a finger is down on the row, the
 * pager's own swipe is paused, and it comes back as soon as the finger lifts.
 * Outside the tabs this returns no props.
 */
export function usePagerHold() {
  return useContext(PagerHold) ?? NO_HOLD;
}

/**
 * The three main screens side by side, like WhatsApp: swipe left or right and
 * the next screen follows your finger; the floating TabBar sits on top and a
 * tap on it slides the pager to that screen. Every screen stays mounted.
 *
 * Built on Expo Router's custom navigator API (`createStandardRouterNavigator`
 * with `TabRouter`, SDK 58+): the router owns which tab is open, the pager
 * just shows it.
 */
function SwipeTabsContent({ state, descriptors, actions, emitter, preload }) {
  // Behind the pages: the player's buddy colour, never a stray default.
  const avatar = useGameStore((st) => st.avatar);
  const backdrop = MASCOTS[avatar]?.base ?? "#B08CFF";
  const pager = useRef(null);
  // The page the pager is on (or gliding to), so router and pager never echo each other.
  const page = useRef(state.index);

  // Tab routes join the router's state only once visited; pages not opened yet
  // arrive as placeholders. Preload them so every page is a real, mounted screen
  // you can swipe onto (the same thing Expo Router's own tab navigators do).
  useEffect(() => {
    for (const route of state.routes) {
      if (descriptors[route.key]?.route?.key === undefined) preload(route.name);
    }
  }, [state.routes, descriptors, preload]);

  // A tab tap (or any navigate) moves the router first: slide the pager to match.
  useEffect(() => {
    if (page.current !== state.index) {
      page.current = state.index;
      pager.current?.setPage(state.index);
    }
  }, [state.index]);

  // See usePagerHold: rows pause the page swipe from touch down to lift.
  const hold = useMemo(() => {
    const set = (on) => pager.current?.setScrollEnabled(on);
    return {
      onTouchStart: () => set(false),
      onTouchEnd: () => set(true),
      onTouchCancel: () => set(true),
      onScrollEndDrag: () => set(true),
    };
  }, []);

  const navigateToTab = (key) => {
    const route = state.routes.find((r) => r.key === key);
    if (route) actions.navigate(route.name);
  };

  return (
    <PagerHold.Provider value={hold}>
      <View style={{ flex: 1, backgroundColor: backdrop }}>
        <PagerView
          ref={pager}
          style={{ flex: 1 }}
          initialPage={state.index}
          offscreenPageLimit={state.routes.length}
          // A finished swipe: tell the router which screen is open now.
          onPageSelected={(e) => {
            const i = e.nativeEvent.position;
            page.current = i;
            if (i !== state.index) actions.navigate(state.routes[i].name);
          }}
        >
          {state.routes.map((route, i) => {
            const descriptor = descriptors[route.key];
            const placeholder = descriptor?.route?.key === undefined;
            return (
              // Keyed by position: a placeholder page turns into its real screen in place.
              <View key={i} style={{ flex: 1 }} collapsable={false}>
                {placeholder ? null : descriptor.render()}
              </View>
            );
          })}
        </PagerView>
        <TabBar state={state} emitter={emitter} navigateToTab={navigateToTab} />
      </View>
    </PagerHold.Provider>
  );
}

/**
 * Every declared tab, in the declared order: routes not visited yet stand in as
 * placeholders. Routes join the state in the order they were visited (opening
 * the app on Games put Games first), so they are always re-sorted here.
 */
function withAllTabs(state, descriptors) {
  const inOrder =
    state.routes.length === state.routeNames.length &&
    state.routeNames.every((name, i) => state.routes[i].name === name);
  if (inOrder) return state;
  const focusedKey = state.routes[state.index]?.key;
  const routes = state.routeNames.map(
    (name) =>
      state.routes.find((r) => r.name === name) ?? { ...descriptors[name].route, key: name, name },
  );
  const index = Math.max(
    0,
    routes.findIndex((r) => r.key === focusedKey),
  );
  return { ...state, index, routes };
}

/** A descriptor for each placeholder route, so the tab bar and pager can show it. */
function withAllDescriptors(descriptors, state, describe) {
  const missing = state.routeNames.filter((name) => !state.routes.some((r) => r.name === name));
  if (missing.length === 0) return descriptors;
  const extra = {};
  for (const name of missing) extra[name] = describe({ key: undefined, name });
  return { ...descriptors, ...extra };
}

const SwipeTabs = createStandardRouterNavigator(SwipeTabsContent, TabRouter, {
  processDescriptors: withAllDescriptors,
  processState: withAllTabs,
  createProps: ({ dispatch }) => ({
    preload: (name) => dispatch({ type: "PRELOAD", payload: { name } }),
  }),
});

export default SwipeTabs;
