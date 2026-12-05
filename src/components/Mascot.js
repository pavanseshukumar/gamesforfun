import { memo, useEffect, useId } from "react";
import { Platform, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  FeColorMatrix,
  Filter,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { LEGACY_BUDDIES, MASCOTS } from "../games/buddies";
import useScreenActive from "../lib/useScreenActive";

/**
 * The game's buddy cast: fifteen round, squishy animals drawn in SVG with soft
 * 3D shading. Each has its own colour and features (ears, a tail, a beak…).
 */

export { LEGACY_BUDDIES, MASCOTS };

const W = 200;
const H = 220;
const EYE_Y = 112;

const BODY =
  "M100 50 C150 50 176 88 176 128 C176 170 144 196 100 196 C56 196 24 170 24 128 C24 88 50 50 100 50 Z";

/** Birds have a beak instead of a mouth, and orange feet. */
const BIRDS = new Set(["pengu", "peep", "hoot"]);

/** Ears, crests and tufts: drawn behind the body and hidden under a hat. */
function HeadParts({ variant, c }) {
  switch (variant) {
    case "mochi":
      return (
        <G>
          <Path d="M52 82 L58 32 L92 58 Z" fill={c.dark} />
          <Path d="M148 82 L142 32 L108 58 Z" fill={c.dark} />
          <Path d="M60 70 L63 44 L82 58 Z" fill="#FFB8D9" />
          <Path d="M140 70 L137 44 L118 58 Z" fill="#FFB8D9" />
        </G>
      );
    case "bun":
      return (
        <G>
          <Ellipse cx={74} cy={36} rx={16} ry={38} fill={c.base} rotation={-10} origin="74,36" />
          <Ellipse cx={126} cy={36} rx={16} ry={38} fill={c.base} rotation={10} origin="126,36" />
          <Ellipse
            cx={74}
            cy={40}
            rx={7}
            ry={26}
            fill="#FFFFFF"
            opacity={0.7}
            rotation={-10}
            origin="74,40"
          />
          <Ellipse
            cx={126}
            cy={40}
            rx={7}
            ry={26}
            fill="#FFFFFF"
            opacity={0.7}
            rotation={10}
            origin="126,40"
          />
        </G>
      );
    case "rex":
      return <Path d="M64 62 L72 36 L84 56 L96 30 L108 54 L122 34 L134 62 Z" fill="#FFD23F" />;
    case "pom":
      return (
        <G>
          <Circle cx={56} cy={64} r={22} fill={c.dark} />
          <Circle cx={144} cy={64} r={22} fill={c.dark} />
          <Circle cx={56} cy={64} r={11} fill="#F7C9A0" />
          <Circle cx={144} cy={64} r={11} fill="#F7C9A0" />
        </G>
      );
    case "kit":
      return (
        <G>
          <Path d="M46 90 L50 24 L98 58 Z" fill={c.dark} />
          <Path d="M154 90 L150 24 L102 58 Z" fill={c.dark} />
          <Path d="M56 76 L58 42 L82 60 Z" fill="#FFF1E0" />
          <Path d="M144 76 L142 42 L118 60 Z" fill="#FFF1E0" />
          <Path d="M50 24 L46 40 L60 34 Z" fill="#3A2318" />
          <Path d="M150 24 L154 40 L140 34 Z" fill="#3A2318" />
        </G>
      );
    case "peep":
      return (
        <G>
          <Path d="M98 54 Q84 26 70 30 Q86 38 90 56 Z" fill={c.dark} />
          <Path d="M100 54 Q100 18 110 14 Q106 34 108 54 Z" fill={c.dark} />
          <Path d="M104 56 Q118 30 132 34 Q116 42 112 58 Z" fill={c.dark} />
        </G>
      );
    case "koko":
      return (
        <G>
          <Circle cx={42} cy={76} r={32} fill={c.base} />
          <Circle cx={158} cy={76} r={32} fill={c.base} />
          <Circle cx={44} cy={78} r={18} fill="#F7E3EC" />
          <Circle cx={156} cy={78} r={18} fill="#F7E3EC" />
        </G>
      );
    case "hop":
      return (
        <G>
          <Circle cx={70} cy={70} r={28} fill={c.base} />
          <Circle cx={130} cy={70} r={28} fill={c.base} />
          <Circle cx={62} cy={60} r={8} fill="#FFFFFF" opacity={0.45} />
        </G>
      );
    case "hoot":
      return (
        <G>
          <Path d="M48 84 L36 30 L86 60 Z" fill={c.dark} />
          <Path d="M152 84 L164 30 L114 60 Z" fill={c.dark} />
        </G>
      );
    case "bao":
      return (
        <G>
          <Circle cx={58} cy={64} r={21} fill={PANDA_BLACK} />
          <Circle cx={142} cy={64} r={21} fill={PANDA_BLACK} />
          <Circle cx={58} cy={64} r={10} fill="#4A4A55" />
          <Circle cx={142} cy={64} r={10} fill="#4A4A55" />
        </G>
      );
    case "ziggy":
      return (
        <G>
          <Path d="M54 84 L40 28 L88 58 Z" fill={c.base} />
          <Path d="M146 84 L160 28 L112 58 Z" fill={c.base} />
          <Path d="M58 74 L49 42 L77 60 Z" fill="#F5B8C8" />
          <Path d="M142 74 L151 42 L123 60 Z" fill="#F5B8C8" />
          {/* a spiky mane */}
          <Path
            d="M70 62 L74 30 L86 50 L94 20 L102 48 L110 22 L118 50 L128 30 L132 62 Z"
            fill={PANDA_BLACK}
          />
        </G>
      );
    case "nova":
      // Pointed ears and a gold spiral horn.
      return (
        <G>
          <Path d="M62 72 L56 32 L88 56 Z" fill={c.base} />
          <Path d="M138 72 L144 32 L112 56 Z" fill={c.base} />
          <Path d="M66 63 L62 42 L80 56 Z" fill="#FFC2DC" />
          <Path d="M134 63 L138 42 L120 56 Z" fill="#FFC2DC" />
          <Path d="M100 4 L113 56 Q100 62 87 56 Z" fill="#FFD15C" />
          <Path
            d="M90 46 L109 39 M93 33 L106 28 M96 21 L103 18"
            stroke="#E0A92E"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </G>
      );
    default:
      return null;
  }
}

/** Ink for the panda's patches and the zebra's stripes and hooves. */
const PANDA_BLACK = "#2B2B33";

/** Arms, hands and feet that differ from the body colour. */
const LIMBS = {
  bao: { arm: PANDA_BLACK, hand: "#4A4A55", foot: PANDA_BLACK },
  ziggy: { foot: PANDA_BLACK },
};

/** Ollie's curly tentacles, drawn where the others have feet. */
const TENTACLES = [
  "M54 176 Q38 198 22 196 Q10 194 14 184",
  "M82 186 Q80 206 64 208 Q54 208 56 200",
  "M118 186 Q120 206 136 208 Q146 208 144 200",
  "M146 176 Q162 198 178 196 Q190 194 186 184",
];

/** Bao's bamboo: his accent colour (see accentOf), drawn on him. */
const BAMBOO = { stalk: "#5DC983", light: "#B5EFC8", dark: "#2F9A57" };

/** Nova's rainbow, top to bottom. */
const RAINBOW = ["#FF8FC4", "#FFD866", "#7FE6C4", "#7FC8FF", "#B79CFF"];

/** Parts behind the body that stay on with a hat: tails, manes, side ears, Bao's bamboo. */
function BackParts({ variant, c }) {
  if (variant === "rex") {
    return <Path d="M168 170 Q196 176 192 150 Q184 166 166 160 Z" fill={c.dark} />;
  }
  if (variant === "kit") {
    return (
      <G>
        <Path d="M150 178 Q206 176 198 110 Q194 92 180 96 Q186 150 150 156 Z" fill={c.base} />
        <Path d="M198 110 Q194 92 180 96 Q182 112 197 120 Z" fill="#FFF4E6" />
      </G>
    );
  }
  if (variant === "ellie") {
    // Big floppy ears at the sides of the head: a hat never covers them.
    return (
      <G>
        <Ellipse cx={36} cy={118} rx={34} ry={48} fill={c.base} rotation={-12} origin="36,118" />
        <Ellipse cx={164} cy={118} rx={34} ry={48} fill={c.base} rotation={12} origin="164,118" />
        <Ellipse cx={34} cy={120} rx={20} ry={32} fill="#F4B8DC" rotation={-12} origin="34,120" />
        <Ellipse cx={166} cy={120} rx={20} ry={32} fill="#F4B8DC" rotation={12} origin="166,120" />
      </G>
    );
  }
  if (variant === "nova") {
    return (
      <G>
        {/* a tail on the left with a rainbow tip */}
        <Path
          d="M42 176 Q12 182 14 152"
          stroke={c.dark}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
        />
        <Circle cx={16} cy={150} r={9} fill={RAINBOW[4]} />
        <Circle cx={12} cy={140} r={9} fill={RAINBOW[2]} />
        <Circle cx={16} cy={130} r={8} fill={RAINBOW[0]} />
        {/* a rainbow mane flowing down the right side of the head */}
        <Circle cx={158} cy={70} r={15} fill={RAINBOW[0]} />
        <Circle cx={173} cy={89} r={15} fill={RAINBOW[1]} />
        <Circle cx={182} cy={111} r={14} fill={RAINBOW[2]} />
        <Circle cx={185} cy={133} r={13} fill={RAINBOW[3]} />
        <Circle cx={182} cy={154} r={12} fill={RAINBOW[4]} />
      </G>
    );
  }
  if (variant === "ziggy") {
    // A thin tail with a dark tuft.
    return (
      <G>
        <Path
          d="M160 176 Q186 178 188 150"
          stroke={c.dark}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <Ellipse cx={189} cy={144} rx={8} ry={11} fill={PANDA_BLACK} />
      </G>
    );
  }
  if (variant === "bao") {
    // A bamboo sprig carried on his back, poking up over his right shoulder.
    return (
      <G>
        <Path
          d="M158 170 L186 40"
          stroke={BAMBOO.stalk}
          strokeWidth={11}
          strokeLinecap="round"
        />
        <Path
          d="M174 92 L186 94.5 M179 68 L191 70.5"
          stroke={BAMBOO.dark}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Path d="M185 50 Q193 34 199 30 Q196 46 185 50 Z" fill={BAMBOO.stalk} />
        <Path d="M182 60 Q166 42 156 42 Q164 58 182 60 Z" fill={BAMBOO.dark} />
        <Path d="M186 42 Q186 22 194 12 Q196 32 186 42 Z" fill={BAMBOO.light} />
      </G>
    );
  }
  return null;
}

/** Face and body details drawn over the body, under the mouth and eyes. */
function FrontParts({ variant, c, face, clip }) {
  switch (variant) {
    case "mochi":
      return (
        <G>
          <Path
            d="M40 132 L64 136 M40 144 L64 142 M160 132 L136 136 M160 144 L136 142"
            stroke="#5A3A8A"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Path d="M95 136 L105 136 L100 142 Z" fill="#FF6FB1" />
        </G>
      );
    case "bun":
      return <Ellipse cx={100} cy={137} rx={7} ry={5} fill="#E5487F" />;
    case "rex":
      return (
        <G>
          <Circle cx={64} cy={168} r={6} fill={c.dark} opacity={0.5} />
          <Circle cx={136} cy={172} r={5} fill={c.dark} opacity={0.5} />
        </G>
      );
    case "pom":
      return (
        <G>
          <Ellipse cx={100} cy={150} rx={30} ry={22} fill="#F7D8B8" />
          <Ellipse cx={100} cy={137} rx={10} ry={7} fill="#3A2110" />
        </G>
      );
    case "pengu":
      return (
        <Path
          d="M100 74 C140 74 156 104 156 136 C156 172 132 190 100 190 C68 190 44 172 44 136 C44 104 60 74 100 74 Z"
          fill="#FFFFFF"
        />
      );
    case "kit":
      return (
        <G>
          <Path
            d="M30 128 Q66 118 100 138 Q134 118 170 128 Q164 190 100 194 Q36 190 30 128 Z"
            fill="#FFF4E6"
          />
          <Ellipse cx={100} cy={137} rx={9} ry={6.5} fill="#2A1A14" />
        </G>
      );
    case "peep":
      return (
        <G>
          <Ellipse cx={100} cy={170} rx={38} ry={20} fill={c.light} opacity={0.8} />
        </G>
      );
    case "koko":
      return (
        <G>
          <Ellipse cx={100} cy={172} rx={34} ry={18} fill="#FFFFFF" opacity={0.6} />
          <Ellipse cx={100} cy={132} rx={12} ry={14} fill="#3A3F52" />
          <Ellipse cx={96} cy={126} rx={4} ry={3} fill="#FFFFFF" opacity={0.5} />
        </G>
      );
    case "hop":
      return (
        <G>
          <Ellipse cx={100} cy={174} rx={42} ry={18} fill={c.light} opacity={0.85} />
          <Circle cx={44} cy={150} r={6} fill={c.dark} opacity={0.45} />
          <Circle cx={158} cy={156} r={5} fill={c.dark} opacity={0.45} />
          <Circle cx={94} cy={136} r={2.5} fill={c.dark} />
          <Circle cx={106} cy={136} r={2.5} fill={c.dark} />
        </G>
      );
    case "hoot":
      return (
        <G>
          {!face && <Circle cx={78} cy={112} r={29} fill={c.light} />}
          {!face && <Circle cx={122} cy={112} r={29} fill={c.light} />}
          <Ellipse cx={100} cy={172} rx={40} ry={20} fill="#E8FBFC" />
          <Path
            d="M80 164 L86 169 L92 164 M108 164 L114 169 L120 164 M94 176 L100 181 L106 176"
            stroke={c.dark}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      );
    case "ollie":
      return (
        <G>
          <Circle cx={66} cy={72} r={7} fill={c.dark} opacity={0.4} />
          <Circle cx={134} cy={68} r={9} fill={c.dark} opacity={0.4} />
          <Circle cx={152} cy={96} r={5} fill={c.dark} opacity={0.4} />
          <Circle cx={48} cy={100} r={5} fill={c.dark} opacity={0.4} />
        </G>
      );
    case "bao":
      return (
        <G>
          <Ellipse cx={76} cy={116} rx={23} ry={28} fill={PANDA_BLACK} rotation={25} origin="76,116" />
          <Ellipse
            cx={124}
            cy={116}
            rx={23}
            ry={28}
            fill={PANDA_BLACK}
            rotation={-25}
            origin="124,116"
          />
          <Path d="M91 132 Q100 127 109 132 Q105 141 100 141 Q95 141 91 132 Z" fill={PANDA_BLACK} />
        </G>
      );
    case "ellie":
      // A little trunk between the eyes, ending just above the mouth.
      return (
        <G>
          <Path
            d="M90 120 C88 130 89 138 95 143 L105 143 C111 138 112 130 110 120"
            fill={c.light}
            stroke={c.dark}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Path
            d="M92 128 Q100 131 108 128 M93 135 Q100 138 107 135"
            stroke={c.dark}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
          />
          <Ellipse cx={97} cy={140} rx={2.2} ry={1.6} fill={c.dark} />
          <Ellipse cx={103} cy={140} rx={2.2} ry={1.6} fill={c.dark} />
        </G>
      );
    case "ziggy":
      return (
        <G>
          {/* stripes, kept inside the body outline */}
          <G clipPath={`url(#${clip})`} fill={PANDA_BLACK}>
            <Path d="M70 40 Q78 62 86 74 Q84 58 84 40 Z" />
            <Path d="M94 40 Q98 64 100 80 Q102 64 106 40 Z" />
            <Path d="M116 40 Q116 58 114 74 Q122 62 130 40 Z" />
            <Path d="M10 102 Q40 106 56 116 Q38 122 10 124 Z" />
            <Path d="M10 138 Q42 140 58 150 Q40 156 10 160 Z" />
            <Path d="M14 172 Q46 172 64 184 Q44 192 14 198 Z" />
            <Path d="M190 102 Q160 106 144 116 Q162 122 190 124 Z" />
            <Path d="M190 138 Q158 140 142 150 Q160 156 190 160 Z" />
            <Path d="M186 172 Q154 172 136 184 Q156 192 186 198 Z" />
          </G>
          <Ellipse cx={100} cy={150} rx={32} ry={24} fill="#D9DCE6" />
          <Circle cx={90} cy={139} r={3.5} fill={PANDA_BLACK} />
          <Circle cx={110} cy={139} r={3.5} fill={PANDA_BLACK} />
        </G>
      );
    case "nova":
      // A rainbow forelock swept over her forehead, and a soft muzzle.
      return (
        <G>
          {RAINBOW.slice(0, 3).map((colour, i) => (
            <Path
              key={colour}
              d={`M${100 + i * 8} ${52 + i * 2} Q${80 + i * 8} ${58 + i * 3} ${72 + i * 10} ${84 + i}`}
              stroke={colour}
              strokeWidth={9}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          <Ellipse cx={100} cy={147} rx={28} ry={17} fill={c.light} />
          <Ellipse cx={91} cy={141} rx={3} ry={2} fill={c.dark} />
          <Ellipse cx={109} cy={141} rx={3} ry={2} fill={c.dark} />
        </G>
      );
    default:
      return null;
  }
}

/** Five-point star centred on (cx, cy). */
function starPath(cx, cy, R, r) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    d += `${i ? "L" : "M"}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Heart centred on (cx, cy), about 2s wide. */
const heartPath = (cx, cy, s) =>
  `M${cx} ${cy + s * 0.9} C${cx - s * 1.6} ${cy - s * 0.1} ${cx - s * 0.7} ${cy - s * 1.2} ${cx} ${cy - s * 0.35} ` +
  `C${cx + s * 0.7} ${cy - s * 1.2} ${cx + s * 1.6} ${cy - s * 0.1} ${cx} ${cy + s * 0.9}Z`;

/** Dress-Up hats, drawn on the head in the body's 200×220 space. */
function Hat({ id }) {
  switch (id) {
    case "party":
      return (
        <G>
          <Path d="M100 8 L132 64 Q100 74 68 64 Z" fill="#FF5C8A" />
          <Path d="M89 27 L111 27 L116 36 L84 36 Z" fill="#FFE14D" />
          <Path d="M78 46 L122 46 L127 55 L73 55 Z" fill="#FFE14D" />
          <Circle cx={100} cy={9} r={9} fill="#4DD9FF" />
        </G>
      );
    case "cap":
      return (
        <G>
          <Path d="M120 62 Q168 56 184 72 Q152 80 120 72 Z" fill="#C81E3A" />
          <Path d="M50 70 Q52 30 100 28 Q148 30 150 70 Q100 60 50 70 Z" fill="#FF3B5C" />
          <Path d="M100 28 L100 64" stroke="#C81E3A" strokeWidth={3} />
          <Circle cx={100} cy={29} r={6} fill="#C81E3A" />
        </G>
      );
    case "beanie":
      return (
        <G>
          <Path d="M48 72 Q50 26 100 24 Q150 26 152 72 Z" fill="#22B8A7" />
          <Path
            d="M74 30 L74 66 M100 26 L100 64 M126 30 L126 66"
            stroke="#1A9486"
            strokeWidth={4}
          />
          <Rect x={42} y={60} width={116} height={20} rx={10} fill="#1A9486" />
          <Circle cx={100} cy={20} r={13} fill="#FFFFFF" />
        </G>
      );
    case "flowers":
      return (
        <G>
          {[
            [50, 76, "#FF6FB1"],
            [68, 60, "#FFD43B"],
            [100, 54, "#7A6CFF"],
            [132, 60, "#FF8A3D"],
            [150, 76, "#FF6FB1"],
          ].map(([x, y, col]) => (
            <G key={`${x}`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <Circle
                  key={a}
                  cx={x + 8 * Math.cos((a * Math.PI) / 180)}
                  cy={y + 8 * Math.sin((a * Math.PI) / 180)}
                  r={6.5}
                  fill={col}
                />
              ))}
              <Circle cx={x} cy={y} r={5} fill="#FFF3B0" />
            </G>
          ))}
          <Path
            d="M58 66 L64 62 M84 54 L90 54 M112 54 L118 56 M138 64 L144 68"
            stroke="#2BC46E"
            strokeWidth={4}
            strokeLinecap="round"
          />
        </G>
      );
    case "tophat":
      return (
        <G>
          <Rect x={68} y={6} width={64} height={54} rx={6} fill="#22223A" />
          <Rect x={68} y={42} width={64} height={11} fill="#FF3B5C" />
          <Ellipse cx={100} cy={60} rx={54} ry={10} fill="#22223A" />
          <Rect x={76} y={12} width={8} height={26} rx={4} fill="#FFFFFF" opacity={0.18} />
        </G>
      );
    case "wizard":
      return (
        <G>
          <Path d="M108 4 Q100 30 142 64 Q100 74 58 64 Q90 40 108 4 Z" fill="#6C4DFF" />
          <Ellipse cx={100} cy={64} rx={58} ry={9} fill="#4B2FD6" />
          <Path d={starPath(96, 36, 9, 4)} fill="#FFE14D" />
          <Path d={starPath(118, 52, 6, 2.6)} fill="#FFE14D" />
          <Path d={starPath(80, 56, 5, 2.2)} fill="#FFE14D" />
        </G>
      );
    case "propeller":
      return (
        <G>
          <Path d="M52 70 Q54 30 100 28 Q146 30 148 70 Q100 60 52 70 Z" fill="#4D8CFF" />
          <Path d="M76 32 Q100 26 124 32 L124 66 Q100 60 76 66 Z" fill="#FF4D4D" />
          <Rect x={97} y={10} width={6} height={20} rx={3} fill="#22223A" />
          <Path d="M100 12 Q74 2 60 12 Q76 20 100 12 Z" fill="#FFD43B" />
          <Path d="M100 12 Q126 2 140 12 Q124 20 100 12 Z" fill="#2BD67B" />
          <Circle cx={100} cy={12} r={5} fill="#22223A" />
        </G>
      );
    case "bunny":
      return (
        <G>
          <Ellipse cx={74} cy={34} rx={15} ry={34} fill="#FFFFFF" rotation={-14} origin="74,34" />
          <Ellipse cx={126} cy={34} rx={15} ry={34} fill="#FFFFFF" rotation={14} origin="126,34" />
          <Ellipse cx={74} cy={36} rx={7} ry={24} fill="#FFB8D9" rotation={-14} origin="74,36" />
          <Ellipse cx={126} cy={36} rx={7} ry={24} fill="#FFB8D9" rotation={14} origin="126,36" />
          <Path
            d="M58 64 Q100 46 142 64"
            stroke="#FF6FB1"
            strokeWidth={8}
            fill="none"
            strokeLinecap="round"
          />
        </G>
      );
    case "crown":
      return (
        <G>
          <Path d="M58 68 L56 28 L79 48 L100 18 L121 48 L144 28 L142 68 Z" fill="#FFC300" />
          <Rect x={56} y={58} width={88} height={12} rx={4} fill="#E0A100" />
          <Circle cx={56} cy={28} r={6} fill="#FFE14D" />
          <Circle cx={100} cy={18} r={6} fill="#FFE14D" />
          <Circle cx={144} cy={28} r={6} fill="#FFE14D" />
          <Circle cx={78} cy={64} r={4.5} fill="#FF3B5C" />
          <Circle cx={100} cy={64} r={4.5} fill="#4D8CFF" />
          <Circle cx={122} cy={64} r={4.5} fill="#2BD67B" />
        </G>
      );
    default:
      return null;
  }
}

/** Dress-Up neckwear, under the mouth. */
function Neckwear({ id }) {
  switch (id) {
    case "bowtie":
      return (
        <G>
          <Path d="M100 180 L76 168 Q72 180 76 192 Z" fill="#FF3B5C" />
          <Path d="M100 180 L124 168 Q128 180 124 192 Z" fill="#FF3B5C" />
          <Rect x={93} y={173} width={14} height={14} rx={5} fill="#C81E3A" />
        </G>
      );
    case "scarf":
      return (
        <G>
          <Path d="M124 182 L136 214 L118 216 L112 186 Z" fill="#3F6DFF" />
          <Path d="M40 166 Q100 196 160 166 L162 180 Q100 212 38 180 Z" fill="#4D8CFF" />
          <Path
            d="M64 180 L68 192 M100 186 L100 198 M136 180 L132 192"
            stroke="#FFFFFF"
            strokeWidth={4}
            opacity={0.75}
          />
        </G>
      );
    case "bandana":
      return (
        <G>
          <Path d="M46 168 Q100 186 154 168 L100 208 Z" fill="#FF4D4D" />
          {[
            [86, 184],
            [114, 184],
            [100, 196],
            [72, 176],
            [128, 176],
          ].map(([x, y]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={3} fill="#FFFFFF" />
          ))}
        </G>
      );
    case "lei":
      return (
        <G>
          {[44, 60, 78, 100, 122, 140, 156].map((x, i) => {
            const y = 166 + Math.sin((i / 6) * Math.PI) * 18;
            const colour = ["#FF6FB1", "#FFD43B", "#FF8A3D", "#B97AFF"][i % 4];
            return (
              <G key={x}>
                {[0, 72, 144, 216, 288].map((a) => (
                  <Circle
                    key={a}
                    cx={x + 6 * Math.cos((a * Math.PI) / 180)}
                    cy={y + 6 * Math.sin((a * Math.PI) / 180)}
                    r={5}
                    fill={colour}
                  />
                ))}
                <Circle cx={x} cy={y} r={3.5} fill="#FFF3B0" />
              </G>
            );
          })}
        </G>
      );
    case "medal":
      return (
        <G>
          <Path
            d="M78 166 L96 186 M122 166 L104 186"
            stroke="#3F6DFF"
            strokeWidth={9}
            strokeLinecap="round"
          />
          <Circle cx={100} cy={192} r={14} fill="#FFC300" />
          <Circle cx={100} cy={192} r={9} fill="#FFE14D" />
          <Path d={starPath(100, 192, 6, 2.6)} fill="#E0A100" />
        </G>
      );
    default:
      return null;
  }
}

/** Dress-Up eyewear. Drawn above the blinking eyes so it doesn't blink with them. */
function Eyewear({ id }) {
  // Each lens covers its eye's white (17×20 around x 78 / 122, y 112). The eyes
  // sit close together, so the two lenses meet in the middle rather than overlap.
  switch (id) {
    case "specs":
      return (
        <G>
          <Rect x={56} y={88} width={42} height={48} rx={18} fill="#FFFFFF" fillOpacity={0.2} />
          <Rect x={102} y={88} width={42} height={48} rx={18} fill="#FFFFFF" fillOpacity={0.2} />
          <Rect
            x={56}
            y={88}
            width={42}
            height={48}
            rx={18}
            stroke="#7A3CFF"
            strokeWidth={6}
            fill="none"
          />
          <Rect
            x={102}
            y={88}
            width={42}
            height={48}
            rx={18}
            stroke="#7A3CFF"
            strokeWidth={6}
            fill="none"
          />
          <Path d="M98 106 L102 106" stroke="#7A3CFF" strokeWidth={6} />
          <Path
            d="M56 102 L40 96 M144 102 L160 96"
            stroke="#7A3CFF"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Ellipse cx={68} cy={97} rx={6} ry={3.5} fill="#FFFFFF" opacity={0.6} />
          <Ellipse cx={114} cy={97} rx={6} ry={3.5} fill="#FFFFFF" opacity={0.6} />
        </G>
      );
    case "shades":
      // One wraparound visor across both eyes (they're hidden behind it).
      return (
        <G>
          <Path
            d="M48 98 Q48 84 64 84 L136 84 Q152 84 152 98 L150 118 Q146 140 124 140 Q108 140 104 124 Q100 116 96 124 Q92 140 76 140 Q54 140 50 118 Z"
            fill="#141414"
          />
          <Path
            d="M48 96 L36 90 M152 96 L164 90"
            stroke="#141414"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Path
            d="M62 96 Q72 90 84 93"
            stroke="#FFFFFF"
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
            opacity={0.55}
          />
          <Path
            d="M116 96 Q126 90 138 93"
            stroke="#FFFFFF"
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
            opacity={0.35}
          />
        </G>
      );
    case "hearts":
      // Heart eyes stand in for the eyes (see coversEyes).
      return (
        <G>
          <Path d={heartPath(78, EYE_Y + 1, 21)} fill="#FF3B6B" />
          <Path d={heartPath(122, EYE_Y + 1, 21)} fill="#FF3B6B" />
          <Ellipse cx={70} cy={EYE_Y - 6} rx={5} ry={3.5} fill="#FFFFFF" opacity={0.75} />
          <Ellipse cx={114} cy={EYE_Y - 6} rx={5} ry={3.5} fill="#FFFFFF" opacity={0.75} />
        </G>
      );
    case "monocle":
      return (
        <G>
          <Circle cx={122} cy={EYE_Y} r={25} fill="#FFFFFF" fillOpacity={0.2} />
          <Circle cx={122} cy={EYE_Y} r={25} stroke="#E0A100" strokeWidth={6} fill="none" />
          <Ellipse cx={112} cy={99} rx={6} ry={3.5} fill="#FFFFFF" opacity={0.6} />
          <Path d="M146 122 Q160 150 142 176" stroke="#E0A100" strokeWidth={3} fill="none" />
        </G>
      );
    case "starry":
      // Star-shaped shades with dark lenses; they stand in for the eyes (see coversEyes).
      return (
        <G>
          <Path d={starPath(78, EYE_Y + 2, 27, 16)} fill="#FFC300" />
          <Path d={starPath(122, EYE_Y + 2, 27, 16)} fill="#FFC300" />
          <Circle cx={78} cy={EYE_Y + 3} r={14} fill="#141414" />
          <Circle cx={122} cy={EYE_Y + 3} r={14} fill="#141414" />
          <Ellipse cx={72} cy={EYE_Y - 2} rx={4.5} ry={3} fill="#FFFFFF" opacity={0.6} />
          <Ellipse cx={116} cy={EYE_Y - 2} rx={4.5} ry={3} fill="#FFFFFF" opacity={0.6} />
        </G>
      );
    default:
      return null;
  }
}

/** Face items that stand in for the eyes rather than sit in front of them. */
const coversEyes = (face) => face === "hearts" || face === "starry" || face === "shades";

function TwoEyes({ y = EYE_Y }) {
  return (
    <G>
      <Ellipse cx={78} cy={y} rx={17} ry={20} fill="#FFFFFF" />
      <Ellipse cx={122} cy={y} rx={17} ry={20} fill="#FFFFFF" />
      <Circle cx={82} cy={y + 3} r={10} fill="#141414" />
      <Circle cx={118} cy={y + 3} r={10} fill="#141414" />
      <Circle cx={86} cy={y - 2} r={3.5} fill="#FFFFFF" />
      <Circle cx={122} cy={y - 2} r={3.5} fill="#FFFFFF" />
    </G>
  );
}

function Shades() {
  return (
    <G>
      <Rect x={52} y={98} width={44} height={28} rx={12} fill="#141414" />
      <Rect x={104} y={98} width={44} height={28} rx={12} fill="#141414" />
      <Rect x={94} y={106} width={12} height={5} fill="#141414" />
      <Rect x={60} y={103} width={14} height={5} rx={2.5} fill="#FFFFFF" opacity={0.6} />
      <Rect x={112} y={103} width={14} height={5} rx={2.5} fill="#FFFFFF" opacity={0.6} />
    </G>
  );
}

/** The buddies' eyes (they blink as one layer). */
function Eyes({ mood }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      {mood === "cool" ? <Shades /> : <TwoEyes />}
    </Svg>
  );
}

/** Birds have a beak instead of a mouth; it opens when cheering or amazed. */
function Beak({ mood }) {
  if (mood === "cheer" || mood === "wow") {
    return (
      <G>
        <Path d="M86 136 L114 136 L100 146 Z" fill="#FFB020" />
        <Path d="M90 150 L110 150 L100 158 Z" fill="#F29A00" />
        <Ellipse cx={100} cy={148} rx={7} ry={3} fill="#FF6B81" />
      </G>
    );
  }
  return <Path d="M88 134 L112 134 L100 150 Z" fill="#FFB020" />;
}

function Mouth({ mood }) {
  if (mood === "wow") {
    return <Ellipse cx={100} cy={152} rx={11} ry={13} fill="#5A1A1A" />;
  }
  if (mood === "cheer") {
    return (
      <G>
        <Path d="M76 144 Q100 178 124 144 Z" fill="#5A1A1A" />
        <Path d="M88 158 Q100 170 112 158 Q100 152 88 158 Z" fill="#FF6B81" />
      </G>
    );
  }
  return (
    <Path
      d="M84 146 Q100 162 116 146"
      stroke="#5A1A1A"
      strokeWidth={5}
      fill="none"
      strokeLinecap="round"
    />
  );
}

/** One raised arm, flung up and out, with a little round hand (side -1 left, 1 right). */
function RaisedArm({ side, c }) {
  const x = 100 + side * 75;
  return (
    <G>
      <Ellipse
        cx={x}
        cy={104}
        rx={12}
        ry={24}
        fill={c.base}
        rotation={side * 38}
        origin={`${x},104`}
      />
      <Circle cx={100 + side * 86} cy={86} r={11} fill={c.light} />
    </G>
  );
}

/** One arm resting at the buddy's side. */
function RestingArm({ side, c }) {
  const x = 100 + side * 70;
  return (
    <Ellipse
      cx={x}
      cy={140}
      rx={13}
      ry={22}
      fill={c.dark}
      rotation={-side * 20}
      origin={`${x},140`}
    />
  );
}

/**
 * The arm poses: "down" (both resting), "up" (both raised), "wave" (right arm
 * up) and "hi" (left arm up).
 */
export const POSES = ["down", "up", "wave", "hi"];

function Arms({ pose, c }) {
  const leftUp = pose === "up" || pose === "hi";
  const rightUp = pose === "up" || pose === "wave";
  return (
    <G>
      {leftUp ? <RaisedArm side={-1} c={c} /> : <RestingArm side={-1} c={c} />}
      {rightUp ? <RaisedArm side={1} c={c} /> : <RestingArm side={1} c={c} />}
    </G>
  );
}

/** Colour matrix that paints everything one colour, keeping its alpha. */
function inkMatrix(hex) {
  const n = parseInt(hex.slice(1), 16);
  // Browsers run SVG filters in linear light, so convert the colour there first.
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    (Platform.OS === "web" ? toLinear(v / 255) : v / 255).toFixed(3),
  );
  return `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 1 0`;
}

/**
 * @param {object} props
 * @param {keyof MASCOTS} props.variant
 * @param {number} props.size   width in px (height is 1.1×)
 * @param {"happy"|"cheer"|"wow"|"cool"} [props.mood]
 * @param {"down"|"up"|"wave"|"hi"} [props.pose]  arms (see POSES); by default "up" when cheering, else "down"
 * @param {boolean} [props.animated]  idle bob + blink
 * @param {boolean} [props.bob]       with `animated`: false keeps only the blink (the intro's calm buddies)
 * @param {number} [props.delay]      offsets the idle loop so groups don't move in sync
 * @param {{hat?: string|null, face?: string|null, neck?: string|null}} [props.outfit]
 *        Dress-Up items (see games/wardrobe.js). A hat replaces ears, crests and tufts.
 * @param {string} [props.silhouette] a "#rrggbb" colour: draw the buddy (and outfit) as a
 *        solid shadow of that colour, with no face (Shadow Match).
 */
export default memo(function Mascot({
  variant = "mochi",
  size = 120,
  mood = "happy",
  pose: armPose = null,
  animated = true,
  bob: bobs = true,
  delay = 0,
  outfit = null,
  silhouette = null,
}) {
  const kind = MASCOTS[variant] ? variant : (LEGACY_BUDDIES[variant] ?? "mochi");
  const c = MASCOTS[kind];
  const bird = BIRDS.has(kind);
  const limb = LIMBS[kind];
  const footColour = limb?.foot ?? (bird ? "#FF9F1C" : c.dark);
  const armColours = limb?.arm ? { ...c, base: limb.arm, dark: limb.arm, light: limb.hand } : c;
  const bob = useSharedValue(0);
  const blink = useSharedValue(1);
  const pose = armPose ?? (mood === "cheer" ? "up" : "down");
  const hat = outfit?.hat ?? null;
  const face = outfit?.face ?? null;
  const neck = outfit?.neck ?? null;
  // Eyewear replaces the "cool" mood's built-in shades.
  const eyeMood = face && mood === "cool" ? "happy" : mood;

  // Idle only while its screen is on show: tab screens stay mounted and games
  // cover Home, and every looping buddy costs work on each frame.
  const active = useScreenActive();
  const live = animated && active;

  useEffect(() => {
    if (!live) {
      cancelAnimation(bob);
      cancelAnimation(blink);
      bob.set(0);
      blink.set(1);
      return;
    }
    if (bobs) {
      bob.set(
        withDelay(
          delay,
          withRepeat(
            withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }),
            -1,
            true,
          ),
        ),
      );
    } else {
      cancelAnimation(bob);
      bob.set(0); // standing still: only the eyes move
    }
    blink.set(
      withDelay(
        delay + 800,
        withRepeat(
          withSequence(
            withDelay(2600 + (delay % 900), withTiming(0.1, { duration: 70 })),
            withTiming(1, { duration: 90 }),
          ),
          -1,
        ),
      ),
    );
  }, [live, bobs, bob, blink, delay]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size * 0.05 * bob.value },
      { scaleX: 1 + 0.025 * (1 - bob.value) },
      { scaleY: 1 - 0.025 * (1 - bob.value) },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - 0.16 * bob.value }],
    opacity: 1 - 0.35 * bob.value,
  }));
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));

  // Unique per drawing: on web, SVG ids are page-global, and a duplicate id
  // inside a hidden screen would make this gradient resolve to nothing.
  const gid = `g-${kind}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const height = size * (H / W);

  return (
    <View style={{ width: size, height }}>
      {/* Soft ground shadow: a blurred-edged pool that fades out, never a hard disc. */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            bottom: -height * 0.03,
            left: size * 0.12,
            width: size * 0.76,
            height: size * 0.14,
          },
          shadowStyle,
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={`${gid}-shadow`} cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#1A1A40" stopOpacity="0.26" />
              <Stop offset="0.55" stopColor="#1A1A40" stopOpacity="0.12" />
              <Stop offset="1" stopColor="#1A1A40" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50" cy="10" rx="50" ry="10" fill={`url(#${gid}-shadow)`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ width: size, height }, bodyStyle]}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <RadialGradient id={gid} cx="38%" cy="30%" r="75%">
              <Stop offset="0" stopColor={c.light} />
              <Stop offset="0.55" stopColor={c.base} />
              <Stop offset="1" stopColor={c.dark} />
            </RadialGradient>
            <ClipPath id={`${gid}-body`}>
              <Path d={BODY} />
            </ClipPath>
            {silhouette && (
              <Filter id={`${gid}-sil`}>
                <FeColorMatrix type="matrix" values={inkMatrix(silhouette)} />
              </Filter>
            )}
          </Defs>
          <G filter={silhouette ? `url(#${gid}-sil)` : undefined}>
            {/* ears, horns and antennae hide under a hat */}
            {!hat && <HeadParts variant={kind} c={c} />}
            <BackParts variant={kind} c={c} />
            {/* feet (birds' are orange; Ollie has tentacles instead) */}
            {kind === "ollie" ? (
              <G>
                {TENTACLES.map((d) => (
                  <Path
                    key={d}
                    d={d}
                    stroke={c.base}
                    strokeWidth={18}
                    strokeLinecap="round"
                    fill="none"
                  />
                ))}
              </G>
            ) : (
              <G>
                <Ellipse cx={74} cy={196} rx={22} ry={12} fill={footColour} />
                <Ellipse cx={126} cy={196} rx={22} ry={12} fill={footColour} />
              </G>
            )}
            {/* arms */}
            <Arms pose={pose} c={armColours} />
            {/* body */}
            <Path d={BODY} fill={`url(#${gid})`} />
            {/* gloss */}
            <Ellipse
              cx={70}
              cy={80}
              rx={20}
              ry={11}
              fill="#FFFFFF"
              opacity={0.5}
              rotation={-25}
              origin="70,80"
            />
            <FrontParts variant={kind} c={c} face={face} clip={`${gid}-body`} />
            {/* cheeks */}
            <Ellipse cx={56} cy={140} rx={12} ry={7} fill="#FF5C8A" opacity={0.35} />
            <Ellipse cx={144} cy={140} rx={12} ry={7} fill="#FF5C8A" opacity={0.35} />
            {bird ? <Beak mood={mood} /> : <Mouth mood={mood} />}
            {neck && <Neckwear id={neck} />}
            {hat && <Hat id={hat} />}
            {/* a shadow has no eyes, but its glasses still change its outline */}
            {silhouette && face && <Eyewear id={face} />}
          </G>
        </Svg>
        {!silhouette && !coversEyes(face) && (
          <Animated.View
            style={[
              { position: "absolute", top: 0, left: 0, width: size, height },
              { transformOrigin: `50% ${(EYE_Y / H) * 100}%` },
              eyeStyle,
            ]}
          >
            <Eyes mood={eyeMood} />
          </Animated.View>
        )}
        {face && !silhouette && (
          <Svg
            width={size}
            height={height}
            viewBox={`0 0 ${W} ${H}`}
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            <Eyewear id={face} />
          </Svg>
        )}
      </Animated.View>
    </View>
  );
});
