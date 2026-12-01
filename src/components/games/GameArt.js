import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";

import { colorFor } from "../../games/stack/logic";
import Mascot from "../Mascot";
import { MORE_SCENES } from "./scenes";

/*
 * Each game's art: a little scene of how the game plays, drawn on a 160×120
 * board, with the game's buddy placed inside it. Scenes use the game's own
 * shapes and colours so a child can tell games apart without reading.
 * `buddy` places the mascot: x is its centre and y its feet (0–1 of the
 * board), size is its width as a share of the board's height.
 */

const DROP = ["#FF4D6D", "#3F8CFF", "#2BD67B", "#FFB800"];

/** A Color Catch drop: a circle with one pointed corner, tipped so it falls point first. */
const Drop = ({ x, y, r, c, a = 1 }) => (
  <G opacity={a} transform={`translate(${x} ${y}) rotate(45)`}>
    <Path d={`M${-r} ${-r} H0 A${r} ${r} 0 1 1 ${-r} 0 Z`} fill={c} />
    <Ellipse cx={-r * 0.2} cy={-r * 0.2} rx={r * 0.32} ry={r * 0.2} fill="#FFFFFF" opacity={0.6} />
  </G>
);

/** A Tap Rush orb with its closing timer ring. */
const Orb = ({ x, y, r, c, ring }) => (
  <G>
    <Circle cx={x} cy={y} r={r * ring} fill="none" stroke={c} strokeWidth={2.6} opacity={0.9} />
    <Circle cx={x} cy={y} r={r * 0.64} fill={c} />
    <Ellipse
      cx={x - r * 0.2}
      cy={y - r * 0.26}
      rx={r * 0.18}
      ry={r * 0.1}
      fill="#FFFFFF"
      opacity={0.65}
    />
  </G>
);

const Pad = ({ x, y, w }) => (
  <G>
    <Ellipse cx={x} cy={y + 1.5} rx={w / 2} ry={w * 0.25} fill="#1F9E5A" />
    <Path
      d={`M${x} ${y} L${x + w * 0.06} ${y - w * 0.25} A${w / 2} ${w * 0.25} 0 1 1 ${x - w * 0.04} ${y - w * 0.25} Z`}
      fill="#37C46F"
    />
  </G>
);

const FIRST_SCENES = {
  "tap-rush": {
    buddy: { x: 0.26, y: 1.04, size: 0.72 },
    draw: () => (
      <G>
        <Orb x={112} y={34} r={22} c="#FF3D8B" ring={1} />
        <Orb x={138} y={82} r={17} c="#3F6DFF" ring={0.8} />
        <Orb x={78} y={88} r={14} c="#1FBF7A" ring={0.9} />
        <Orb x={54} y={30} r={12} c="#FFB800" ring={0.75} />
        <SvgText x={126} y={64} fontSize={13} fontWeight="900" fill="#FFFFFF">
          +2
        </SvgText>
      </G>
    ),
  },
  stack: {
    buddy: { x: 0.79, y: 1.02, size: 0.62 },
    draw: () => (
      <G>
        {[0, 1, 2, 3, 4].map((i) => {
          const c = colorFor(i * 2);
          const w = 70 - i * 6;
          const x = 22 + [0, 4, 1, 6, 3][i];
          const y = 104 - i * 15;
          return (
            <G key={i}>
              <Rect x={x} y={y} width={w} height={14} rx={3.5} fill={c.face} />
              <Rect x={x} y={y} width={w} height={4} rx={2} fill={c.top} />
            </G>
          );
        })}
        {/* the sliding block, about to drop */}
        <Rect x={46} y={14} width={46} height={14} rx={3.5} fill={colorFor(10).face} />
        <Rect x={46} y={14} width={46} height={4} rx={2} fill={colorFor(10).top} />
        <Path
          d="M98 21 H112 M100 15 H108 M100 27 H108"
          stroke="#FFFFFF"
          strokeWidth={2.4}
          strokeLinecap="round"
          opacity={0.8}
        />
      </G>
    ),
  },
  "color-catch": {
    buddy: { x: 0.5, y: 1.02, size: 0.58 },
    draw: () => (
      <G>
        <Drop x={36} y={30} r={9} c={DROP[0]} />
        <Drop x={80} y={18} r={8} c={DROP[1]} />
        <Drop x={122} y={36} r={9} c={DROP[2]} />
        <Drop x={58} y={62} r={7} c={DROP[3]} a={0.9} />
        <Drop x={104} y={66} r={7} c={DROP[0]} a={0.9} />
      </G>
    ),
    // The basket the buddy holds sits in front of the buddy.
    front: () => (
      <Path
        d="M52 96 H108 Q106 116 80 116 Q54 116 52 96 Z"
        fill={DROP[0]}
        stroke="#FFFFFF"
        strokeWidth={2.4}
      />
    ),
  },
  "hop-across": {
    buddy: { x: 0.36, y: 0.97, size: 0.56 },
    draw: () => (
      <G>
        <Rect x={0} y={0} width={160} height={120} fill="#3DB6E6" opacity={0.55} />
        <Path
          d="M14 46 H34 M118 24 H136 M96 76 H114"
          stroke="#FFFFFF"
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={0.55}
        />
        {/* a log, a turtle and pads drifting across the river */}
        <Rect
          x={84}
          y={8}
          width={70}
          height={16}
          rx={8}
          fill="#9C5F33"
          stroke="#7A4524"
          strokeWidth={2}
        />
        <Circle cx={145} cy={16} r={5} fill="#D9A066" stroke="#B97A47" strokeWidth={1.6} />
        <Ellipse cx={30} cy={60} rx={18} ry={11} fill="#8A5A2B" />
        <Ellipse cx={30} cy={59} rx={14} ry={8} fill="#B07A3E" />
        <Circle cx={49} cy={60} r={4} fill="#5DBB63" />
        <Pad x={124} y={58} w={34} />
        <Pad x={58} y={108} w={46} />
      </G>
    ),
  },
  slider: {
    buddy: { x: 0.84, y: 1.03, size: 0.5 },
    draw: () => (
      <G>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          if (i === 5) return null; // the gap
          const col = i % 3;
          const row = Math.floor(i / 3);
          const shift = i === 4 ? 10 : 0; // this tile is sliding into the gap
          return (
            <G key={i}>
              <Rect
                x={20 + col * 32 + shift}
                y={10 + row * 34}
                width={29}
                height={31}
                rx={6}
                fill={["#FFFFFF", "#FFE7C2", "#FFD39A"][(i + row) % 3]}
                opacity={0.95}
              />
              <SvgText
                x={28 + col * 32 + shift}
                y={31 + row * 34}
                fontSize={12}
                fontWeight="900"
                fill="#C8642B"
              >
                {i + 1}
              </SvgText>
            </G>
          );
        })}
        <Path
          d="M93 61 L101 61 M97 57 L101 61 L97 65"
          stroke="#FFFFFF"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>
    ),
  },
};

const SCENES = { ...FIRST_SCENES, ...MORE_SCENES };

/**
 * The art window for a game: its gradient, its scene, and its buddy in the
 * scene. Games without a scene yet show the buddy alone, as before.
 */
export default function GameArt({
  game,
  width,
  height,
  radius = 20,
  animated = false,
  fit: fitProp,
}) {
  const scene = SCENES[game.id];
  const buddy = scene?.buddy ?? { x: 0.5, y: 1.04, size: 0.74 };
  // Near-square windows show the whole scene, resting on the bottom (which also
  // leaves the top band clear for the "NEW" tag); wide windows fill edge to edge.
  // Round windows fit the scene inside the circle, centred.
  const fit = fitProp ?? (width / height < 1.25 ? "meet" : "slice");
  const round = radius * 2 >= Math.min(width, height);
  const boxW = round ? width * 0.84 : width;
  const boxH = round ? height * 0.84 : height;
  const k = fit === "meet" ? Math.min(boxW / 160, boxH / 120) : Math.max(boxW / 160, boxH / 120);
  const rw = 160 * k;
  const rh = 120 * k;
  const rx = (width - rw) / 2;
  const ry = fit === "meet" && !round ? height - rh : (height - rh) / 2;
  // Without a scene the buddy fills the window as before.
  const size = scene ? rh * buddy.size : height * buddy.size;
  const left = scene ? rx + rw * buddy.x - size / 2 : width * buddy.x - size / 2;
  const top = scene ? ry + rh * buddy.y - size * 1.1 : height * buddy.y - size * 1.1;
  // "meet" draws the scene in its own box; "slice" fills the window and crops.
  const layer = (draw) => (
    <Svg
      width={fit === "meet" ? rw : width}
      height={fit === "meet" ? rh : height}
      viewBox="0 0 160 120"
      preserveAspectRatio={fit === "meet" ? "xMidYMid meet" : "xMidYMid slice"}
      style={{ position: "absolute", left: fit === "meet" ? rx : 0, top: fit === "meet" ? ry : 0 }}
      pointerEvents="none"
    >
      {draw()}
    </Svg>
  );
  return (
    <LinearGradient
      colors={game.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width, height, borderRadius: radius, overflow: "hidden" }}
    >
      {!scene && (
        <View
          style={{
            position: "absolute",
            right: -height * 0.2,
            top: -height * 0.2,
            width: height * 0.75,
            height: height * 0.75,
            borderRadius: height,
            backgroundColor: "rgba(255,255,255,0.22)",
          }}
        />
      )}
      {scene && layer(scene.draw)}
      <View pointerEvents="none" style={{ position: "absolute", left, top }}>
        <Mascot variant={game.mascot} size={size} animated={animated} />
      </View>
      {scene?.front && layer(scene.front)}
    </LinearGradient>
  );
}
