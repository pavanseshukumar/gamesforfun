import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { dayKey } from "../../lib/progress";
import useScreenActive from "../../lib/useScreenActive";
import { INK } from "../../theme";

const GOLD = "#FFD84D";

/** Time left until tomorrow's puzzle, as hh:mm:ss, ticking every second. */
export function useCountdownToMidnight() {
  const calc = () => {
    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    const secs = Math.max(0, Math.floor((next - now) / 1000));
    const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
    const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const ss = String(secs % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  };
  const [left, setLeft] = useState(calc);
  // Ticks only while its screen is on show (Home stays mounted under every game).
  const active = useScreenActive();
  useEffect(() => {
    if (!active) return;
    const tick = () => setLeft(calc());
    const now = setTimeout(tick, 0); // catch up straight away on coming back
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(now);
      clearInterval(id);
    };
  }, [active]);
  return left;
}

/** The last 7 days with a gold tick for each solved daily. */
export function WeekStrip({ daily, today }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: dayKey(d), label: d.toLocaleDateString(undefined, { weekday: "narrow" }) };
  });
  return (
    <View className="flex-row justify-between">
      {days.map((d) => {
        const done = daily[d.key] != null;
        const isToday = d.key === today;
        return (
          <View key={d.key} className="items-center">
            <Text className="mb-1 font-body-bold text-[11px] text-white/55">{d.label}</Text>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done ? GOLD : "rgba(255,255,255,0.08)",
                borderWidth: isToday ? 2 : 0,
                borderColor: done ? "#FFFFFF" : GOLD,
              }}
            >
              {done ? (
                <Ionicons name="checkmark" size={18} color={INK} />
              ) : (
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: "rgba(255,255,255,0.35)",
                  }}
                />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The puzzle's own streak: days in a row solved (alive until tomorrow if today isn't solved yet). */
export function PuzzleStreak({ streak }) {
  const on = streak > 0;
  return (
    <View
      className="flex-row items-center self-start rounded-full px-3 py-1.5"
      style={{
        backgroundColor: on ? "rgba(255,216,77,0.16)" : "rgba(255,255,255,0.08)",
        borderWidth: 1,
        borderColor: on ? "rgba(255,216,77,0.35)" : "rgba(255,255,255,0.1)",
      }}
      accessible
      accessibilityLabel={on ? `${streak}-day puzzle streak` : "No puzzle streak yet"}
    >
      <Ionicons
        name={on ? "flame" : "flame-outline"}
        size={15}
        color={on ? GOLD : "rgba(255,255,255,0.55)"}
      />
      <Text className="ml-1 font-body-black text-sm text-white">
        {on ? `${streak}-day puzzle streak` : "Start a puzzle streak"}
      </Text>
    </View>
  );
}
