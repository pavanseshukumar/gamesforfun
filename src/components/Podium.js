import { View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";

/**
 * The glass podium each buddy stands on: a soft pool of the buddy's colour,
 * a thin lit rim, and a small shadow under its feet. Drawn inside its own box
 * so nothing is clipped at the stage's edge.
 */
export default function Podium({ size, colour, id }) {
  const w = size * 1.5;
  const h = size * 0.34;
  return (
    <Svg width={w} height={h} style={{ position: "absolute", bottom: 0 }} pointerEvents="none">
      <Defs>
        <RadialGradient id={`pod-${id}`} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={colour} stopOpacity="0.45" />
          <Stop offset="0.6" stopColor={colour} stopOpacity="0.14" />
          <Stop offset="1" stopColor={colour} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={`url(#pod-${id})`} />
      <Ellipse
        cx={w / 2}
        cy={h / 2}
        rx={size * 0.56}
        ry={h * 0.3}
        fill="rgba(255,255,255,0.06)"
        stroke={colour}
        strokeOpacity={0.7}
        strokeWidth={1.5}
      />
      <Ellipse cx={w / 2} cy={h * 0.47} rx={size * 0.3} ry={h * 0.1} fill="rgba(0,0,0,0.28)" />
    </Svg>
  );
}

/** A buddy standing on its podium; feet sit where Dress up's do. */
export function Stand({ size, colour, id, children }) {
  return (
    <View style={{ width: size * 1.5, alignItems: "center", justifyContent: "flex-end" }}>
      <Podium size={size} colour={colour} id={id} />
      <View style={{ marginBottom: size * 0.12 }}>{children}</View>
    </View>
  );
}
