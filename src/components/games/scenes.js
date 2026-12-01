import { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from "react-native-svg";

/*
 * Game scenes, part two: one little picture of how each game plays, drawn on
 * the same 160×120 board as GameArt's first scenes. The top-left corner
 * (about 50×30) stays clear for the "NEW" tag, and `buddy` leaves room for
 * the game's buddy (see GameArt for how it is placed).
 */

const W = "#FFFFFF";

/** Big rounded letter or number. */
const Label = ({ x, y, size = 13, fill = "#141414", children, anchor = "middle" }) => (
  <SvgText x={x} y={y} fontSize={size} fontWeight="900" fill={fill} textAnchor={anchor}>
    {children}
  </SvgText>
);

/** A glossy ball, used for bubbles, heads and lamps. */
const Ball = ({ x, y, r, c, gloss = 0.55 }) => (
  <G>
    <Circle cx={x} cy={y} r={r} fill={c} />
    <Ellipse
      cx={x - r * 0.32}
      cy={y - r * 0.38}
      rx={r * 0.32}
      ry={r * 0.18}
      fill={W}
      opacity={gloss}
    />
  </G>
);

/** A five-point star. */
const Star = ({ x, y, r, c = "#FFB800" }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(" ");
  return <Polygon points={pts} fill={c} />;
};

/** A tiny round buddy face (Where's Pom? crowds, Shadow Match). */
const Face = ({ x, y, r, c }) => (
  <G>
    <Circle cx={x - r * 0.62} cy={y - r * 0.72} r={r * 0.34} fill={c} />
    <Circle cx={x + r * 0.62} cy={y - r * 0.72} r={r * 0.34} fill={c} />
    <Circle cx={x} cy={y} r={r} fill={c} />
    <Circle cx={x - r * 0.33} cy={y - r * 0.1} r={r * 0.15} fill="#141414" />
    <Circle cx={x + r * 0.33} cy={y - r * 0.1} r={r * 0.15} fill="#141414" />
  </G>
);

export const MORE_SCENES = {
  // Pairs of cards: two face up and matching, the rest face down.
  memory: {
    buddy: { x: 0.2, y: 1.04, size: 0.6 },
    draw: () => (
      <G>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const x = 62 + col * 31;
          const y = 14 + row * 48;
          const up = i === 1 || i === 5;
          return (
            <G key={i} transform={`rotate(${[-4, 3, -2, 2, -3, 4][i]} ${x + 13} ${y + 20})`}>
              <Rect x={x} y={y} width={27} height={40} rx={6} fill={up ? W : "#3A4FD9"} />
              {up ? (
                <Star x={x + 13.5} y={y + 20} r={9} />
              ) : (
                <Rect
                  x={x + 5}
                  y={y + 5}
                  width={17}
                  height={30}
                  rx={4}
                  fill="none"
                  stroke={W}
                  strokeWidth={1.6}
                  opacity={0.5}
                />
              )}
            </G>
          );
        })}
      </G>
    ),
  },

  // Number tiles sliding together and fusing into a bigger one.
  fusion: {
    buddy: { x: 0.8, y: 1.04, size: 0.58 },
    draw: () => (
      <G>
        <Rect x={14} y={30} width={92} height={84} rx={12} fill={W} opacity={0.35} />
        {[
          [0, 0, "2", "#FFF4C2"],
          [1, 0, "4", "#FFD98A"],
          [0, 1, "8", "#FFB36B"],
          [1, 1, "8", "#FFB36B"],
          [2, 1, "16", "#FF8A5B"],
          [2, 0, "2", "#FFF4C2"],
        ].map(([c, r, n, f]) => (
          <G key={`${c}${r}`}>
            <Rect x={20 + c * 28} y={36 + r * 38} width={24} height={32} rx={6} fill={f} />
            <Label x={32 + c * 28} y={57 + r * 38} size={n.length > 1 ? 11 : 13} fill="#7A3B10">
              {n}
            </Label>
          </G>
        ))}
        <Path
          d="M28 71 H62 M57 67.5 L62 71 L57 74.5"
          stroke={W}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>
    ),
  },

  // Platforms climbing into the sky, with the hop arc to the next one.
  bounce: {
    buddy: { x: 0.34, y: 0.8, size: 0.46 },
    draw: () => (
      <G>
        <Ellipse cx={130} cy={24} rx={20} ry={7} fill={W} opacity={0.5} />
        <Rect x={22} y={96} width={56} height={11} rx={5.5} fill={W} />
        <Rect x={94} y={64} width={50} height={11} rx={5.5} fill={W} />
        <Rect x={98} y={64} width={42} height={4} rx={2} fill="#FFD84D" />
        <Rect x={52} y={30} width={44} height={11} rx={5.5} fill={W} opacity={0.85} />
        <Path
          d="M66 58 Q96 20 118 60"
          stroke={W}
          strokeWidth={2.4}
          strokeDasharray="3 5"
          strokeLinecap="round"
          fill="none"
        />
        <Star x={74} y={22} r={7} />
      </G>
    ),
  },

  // Letter bubbles rising, a word being spelled.
  "word-pop": {
    buddy: { x: 0.2, y: 1.04, size: 0.58 },
    draw: () => (
      <G>
        {[
          [70, 82, 13, "C"],
          [104, 62, 14, "A"],
          [136, 88, 12, "T"],
          [84, 34, 11, "S"],
          [128, 30, 10, "O"],
        ].map(([x, y, r, l]) => (
          <G key={l}>
            <Circle cx={x} cy={y} r={r} fill={W} opacity={0.9} />
            <Ellipse
              cx={x - r * 0.35}
              cy={y - r * 0.45}
              rx={r * 0.25}
              ry={r * 0.13}
              fill="#7FE3FF"
            />
            <Label x={x} y={y + 4.5} size={r * 1.05} fill="#0E6E96">
              {l}
            </Label>
          </G>
        ))}
        <Rect x={58} y={104} width={92} height={14} rx={7} fill="#0E6E96" opacity={0.85} />
        <Label x={104} y={115} size={10} fill={W}>
          C A T
        </Label>
      </G>
    ),
  },

  // A maze of paths, a dotted trail and the key to grab.
  maze: {
    buddy: { x: 0.17, y: 1.02, size: 0.46 },
    draw: () => (
      <G>
        <Path
          d="M40 104 H74 V74 H104 V44 H74 V14 M104 74 H140 V104 M134 44 H150 M134 14 V44"
          stroke={W}
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.9}
        />
        <Path
          d="M40 104 H74 V74 H104 V44"
          stroke="#1FA89A"
          strokeWidth={2.6}
          strokeDasharray="2 5"
          strokeLinecap="round"
          fill="none"
        />
        {/* the key */}
        <Circle cx={74} cy={20} r={7} fill="none" stroke="#FFB800" strokeWidth={4} />
        <Path
          d="M74 27 V40 M74 34 H80 M74 39 H79"
          stroke="#FFB800"
          strokeWidth={4}
          strokeLinecap="round"
        />
      </G>
    ),
  },

  // Jelly bubbles flying up, one sliced by a swipe, a Grump to avoid.
  slice: {
    buddy: { x: 0.82, y: 1.04, size: 0.56 },
    draw: () => (
      <G>
        <Ball x={58} y={70} r={14} c="#3F8CFF" />
        <Ball x={92} y={34} r={13} c="#2BD67B" />
        {/* the sliced bubble, falling apart in two halves */}
        <Path d="M30 52 A12 12 0 0 1 50 40 Z" fill="#FFB800" />
        <Path d="M33 58 A12 12 0 0 0 53 46 Z" fill="#FFB800" />
        <Path
          d="M18 66 Q60 40 116 18"
          stroke={W}
          strokeWidth={4}
          strokeLinecap="round"
          fill="none"
          opacity={0.9}
        />
        {/* a grumpy purple bubble */}
        <Circle cx={116} cy={66} r={12} fill="#8E6CE8" />
        <Path
          d="M109 61 L114 63 M123 61 L118 63"
          stroke="#2E1C66"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path
          d="M111 72 Q116 68 121 72"
          stroke="#2E1C66"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
      </G>
    ),
  },

  // A sum card and the true / false buttons.
  "quick-math": {
    buddy: { x: 0.18, y: 1.04, size: 0.54 },
    draw: () => (
      <G>
        <Rect x={56} y={14} width={90} height={50} rx={12} fill={W} />
        <Label x={101} y={46} size={19} fill="#2E7D3F">
          3+4=7
        </Label>
        <Circle cx={78} cy={92} r={16} fill="#2BD67B" />
        <Path
          d="M70 92 L76 98 L87 86"
          stroke={W}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Circle cx={124} cy={92} r={16} fill="#FF5C6C" />
        <Path
          d="M118 86 L130 98 M130 86 L118 98"
          stroke={W}
          strokeWidth={4}
          strokeLinecap="round"
        />
      </G>
    ),
  },

  // Pipes carrying water from a tap to a flower.
  pipes: {
    buddy: { x: 0.2, y: 1.04, size: 0.54 },
    draw: () => (
      <G>
        <Path
          d="M60 18 H96 V56 H124 V88"
          stroke={W}
          strokeWidth={14}
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M60 18 H96 V56 H124 V88"
          stroke="#2F9BFF"
          strokeWidth={6}
          strokeLinejoin="round"
          fill="none"
        />
        <Rect x={50} y={10} width={12} height={16} rx={3} fill="#6B7A99" />
        {/* the flower in its pot */}
        <Rect x={112} y={100} width={24} height={16} rx={4} fill="#E8743B" />
        <Path d="M124 100 V90" stroke="#3FBF5F" strokeWidth={3} />
        {[0, 72, 144, 216, 288].map((a) => (
          <Circle
            key={a}
            cx={124 + Math.cos((a * Math.PI) / 180) * 6}
            cy={84 + Math.sin((a * Math.PI) / 180) * 6}
            r={4.5}
            fill="#FF8FB1"
          />
        ))}
        <Circle cx={124} cy={84} r={3.5} fill="#FFD84D" />
      </G>
    ),
  },

  // A board of lamps, some glowing, some still dark.
  lights: {
    buddy: { x: 0.82, y: 1.04, size: 0.52 },
    draw: () => (
      <G>
        {Array.from({ length: 9 }, (_, i) => {
          const x = 32 + (i % 3) * 30;
          const y = 32 + Math.floor(i / 3) * 30;
          const on = [0, 2, 4, 5, 7].includes(i);
          return (
            <G key={i}>
              {on && <Circle cx={x} cy={y} r={14} fill="#FFE680" opacity={0.35} />}
              <Ball x={x} y={y} r={10} c={on ? "#FFD84D" : "#2A2370"} gloss={on ? 0.7 : 0.25} />
            </G>
          );
        })}
      </G>
    ),
  },

  // One rainbow line snaking through every square.
  paint: {
    buddy: { x: 0.84, y: 1.04, size: 0.48 },
    draw: () => {
      const cells = [
        [0, 2],
        [1, 2],
        [2, 2],
        [2, 1],
        [1, 1],
        [0, 1],
        [0, 0],
        [1, 0],
        [2, 0],
      ];
      const at = ([c, r]) => [34 + c * 28, 34 + r * 28];
      return (
        <G>
          {cells.map(([c, r], k) => (
            <Rect
              key={k}
              x={22 + c * 28}
              y={22 + r * 28}
              width={24}
              height={24}
              rx={6}
              fill={k < 7 ? `hsl(${k * 40}, 90%, 86%)` : W}
              opacity={k < 7 ? 1 : 0.6}
            />
          ))}
          {cells
            .slice(0, 7)
            .map((p, k) =>
              k === 0 ? null : (
                <Line
                  key={k}
                  x1={at(cells[k - 1])[0]}
                  y1={at(cells[k - 1])[1]}
                  x2={at(p)[0]}
                  y2={at(p)[1]}
                  stroke={`hsl(${k * 40}, 90%, 60%)`}
                  strokeWidth={8}
                  strokeLinecap="round"
                />
              ),
            )}
          <Circle cx={34} cy={90} r={5} fill="hsl(0, 90%, 60%)" />
        </G>
      );
    },
  },

  // A row of the same thing, and the odd one circled.
  odd: {
    buddy: { x: 0.18, y: 1.04, size: 0.54 },
    draw: () => (
      <G>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const x = 70 + (i % 3) * 30;
          const y = 34 + Math.floor(i / 3) * 40;
          return i === 4 ? (
            <G key={i}>
              <Star x={x} y={y} r={12} c="#3F8CFF" />
              <Circle cx={x} cy={y} r={17} fill="none" stroke={W} strokeWidth={3} />
            </G>
          ) : (
            <Star key={i} x={x} y={y} r={12} />
          );
        })}
      </G>
    ),
  },

  // Snacks waiting, one being carried to the hungry buddy.
  feed: {
    buddy: { x: 0.76, y: 1.04, size: 0.62 },
    draw: () => (
      <G>
        <Rect x={14} y={86} width={64} height={22} rx={11} fill={W} opacity={0.6} />
        {/* apple */}
        <Circle cx={30} cy={90} r={9} fill="#FF4D4D" />
        <Path
          d="M30 81 Q32 76 36 76"
          stroke="#5A8F2E"
          strokeWidth={2.4}
          strokeLinecap="round"
          fill="none"
        />
        {/* carrot */}
        <Path d="M50 82 L62 100 L44 88 Z" fill="#FF8A3D" />
        <Path
          d="M48 82 L46 76 M50 82 L52 75"
          stroke="#3FBF5F"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        {/* fish, being carried */}
        <G transform="translate(70 30) rotate(-14)">
          <Ellipse cx={0} cy={0} rx={13} ry={7.5} fill="#7FB2FF" />
          <Path d="M11 0 L21 -7 L21 7 Z" fill="#7FB2FF" />
          <Circle cx={-6} cy={-2} r={1.8} fill="#141414" />
        </G>
        <Path
          d="M40 66 Q50 40 66 40"
          stroke={W}
          strokeWidth={2.4}
          strokeDasharray="3 5"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M96 40 Q108 44 112 56"
          stroke={W}
          strokeWidth={2.4}
          strokeDasharray="3 5"
          strokeLinecap="round"
          fill="none"
        />
      </G>
    ),
  },

  // Coloured pads lighting up one after another, to copy.
  parade: {
    buddy: { x: 0.5, y: 1.04, size: 0.5 },
    draw: () => (
      <G>
        {[
          ["#FF5C8A", 1],
          ["#FFD84D", 3],
          ["#2BD67B", 2],
          ["#3F8CFF", 0],
        ].map(([c, n], i) => {
          const x = 26 + i * 36;
          return (
            <G key={c}>
              <Ellipse cx={x} cy={40} rx={15} ry={11} fill={c} opacity={n ? 1 : 0.45} />
              <Ellipse cx={x - 4} cy={36} rx={5} ry={2.6} fill={W} opacity={0.6} />
              {n > 0 && (
                <G>
                  <Circle cx={x} cy={16} r={7.5} fill={W} />
                  <Label x={x} y={20} size={10}>
                    {n}
                  </Label>
                </G>
              )}
            </G>
          );
        })}
        <Path d="M132 74 V58 L146 54 V70" stroke={W} strokeWidth={2.6} fill="none" />
        <Circle cx={129} cy={75} r={4} fill={W} />
        <Circle cx={143} cy={71} r={4} fill={W} />
      </G>
    ),
  },

  // Grass on top, dirt below, and letter tiles hidden in the tunnels.
  burrow: {
    buddy: { x: 0.8, y: 0.42, size: 0.36 },
    draw: () => (
      <G>
        <Rect x={0} y={44} width={160} height={76} fill="#8A4B22" opacity={0.75} />
        <Rect x={0} y={40} width={160} height={8} fill="#5BC274" />
        <Path
          d="M20 70 H112 V100 H40"
          stroke="#5E2F12"
          strokeWidth={16}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity={0.7}
        />
        {[
          [32, 70, "C"],
          [58, 70, "A"],
          [84, 70, "T"],
          [70, 100, "S"],
        ].map(([x, y, l]) => (
          <G key={`${x}${y}`}>
            <Rect x={x - 10} y={y - 10} width={20} height={20} rx={5} fill="#FFE4A8" />
            <Label x={x} y={y + 5} size={13} fill="#8A4B22">
              {l}
            </Label>
          </G>
        ))}
      </G>
    ),
  },

  // A spotlight on a mystery shadow: whose is it?
  shadow: {
    buddy: { x: 0.8, y: 1.04, size: 0.56 },
    draw: () => (
      <G>
        <Path d="M60 0 L20 112 H100 Z" fill="#FFF3B0" opacity={0.25} />
        <Ellipse cx={60} cy={110} rx={36} ry={6} fill="#141414" opacity={0.25} />
        <Face x={60} y={82} r={24} c="#141428" />
        <Circle cx={60} cy={82} r={24} fill="#141428" />
        <Label x={60} y={92} size={28} fill={W}>
          ?
        </Label>
      </G>
    ),
  },

  // A crowd of little buddies and a magnifier finding the right one.
  spot: {
    buddy: { x: 0.84, y: 1.04, size: 0.46 },
    draw: () => (
      <G>
        {[
          [30, 40, "#FF9BCB"],
          [58, 30, "#7FB2FF"],
          [86, 42, "#C9A8FF"],
          [114, 30, "#FFD84D"],
          [42, 72, "#8BE04E"],
          [70, 64, "#D9A066"],
          [98, 74, "#FF8A5B"],
          [24, 100, "#7FE3FF"],
          [56, 100, "#FFB3A7"],
        ].map(([x, y, c]) => (
          <Face key={`${x}${y}`} x={x} y={y} r={10} c={c} />
        ))}
        <Circle cx={70} cy={64} r={17} fill="none" stroke={W} strokeWidth={4} />
        <Path d="M82 77 L94 89" stroke={W} strokeWidth={6} strokeLinecap="round" />
      </G>
    ),
  },

  // Numbered houses linked by bridges.
  bridges: {
    buddy: { x: 0.18, y: 1.04, size: 0.52 },
    draw: () => {
      const isles = [
        [70, 26, 2],
        [134, 26, 3],
        [134, 92, 2],
        [76, 90, 1],
      ];
      return (
        <G>
          <Path
            d="M82 23 H122 M82 29 H122"
            stroke="#A9683C"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Path
            d="M131 38 V80 M137 38 V80"
            stroke="#A9683C"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <Path d="M88 90 H122" stroke="#A9683C" strokeWidth={3} strokeLinecap="round" />
          {isles.map(([x, y, n]) => (
            <G key={`${x}${y}`}>
              <Circle cx={x} cy={y} r={12} fill={W} />
              <Path
                d={`M${x - 7} ${y + 1} L${x} ${y - 7} L${x + 7} ${y + 1} V${y + 7} H${x - 7} Z`}
                fill="#FF8A5B"
                opacity={0.25}
              />
              <Label x={x} y={y + 5} size={13} fill="#1F5FB0">
                {n}
              </Label>
            </G>
          ))}
        </G>
      );
    },
  },

  // Pieces sliding into a picture's outline.
  shapes: {
    buddy: { x: 0.82, y: 1.04, size: 0.52 },
    draw: () => (
      <G>
        <Path
          d="M24 60 L60 26 L96 60 V104 H24 Z"
          fill="none"
          stroke={W}
          strokeWidth={2.6}
          strokeDasharray="5 5"
          strokeLinejoin="round"
        />
        <Polygon points="24,60 60,26 96,60" fill="#FF5C8A" />
        <Rect x={24} y={60} width={36} height={44} fill="#FFD84D" />
        {/* the last piece, on its way in */}
        <Rect x={70} y={74} width={34} height={42} fill="#3F8CFF" transform="rotate(-12 87 95)" />
        <Path
          d="M112 66 Q104 74 108 84"
          stroke={W}
          strokeWidth={2.4}
          strokeDasharray="3 5"
          strokeLinecap="round"
          fill="none"
        />
      </G>
    ),
  },

  // A torch beam bouncing off mirrors to wake a sleepy buddy.
  mirrors: {
    buddy: { x: 0.82, y: 1.04, size: 0.5 },
    draw: () => (
      <G>
        <Rect x={10} y={88} width={18} height={12} rx={3} fill="#3D2F9E" />
        <Path
          d="M28 94 H66 V30 H118 V62"
          stroke="#FFE680"
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M28 94 H66 V30 H118 V62"
          stroke={W}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Line x1={58} y1={102} x2={74} y2={86} stroke={W} strokeWidth={5} strokeLinecap="round" />
        <Line x1={58} y1={22} x2={74} y2={38} stroke={W} strokeWidth={5} strokeLinecap="round" />
        <Line x1={110} y1={38} x2={126} y2={22} stroke={W} strokeWidth={5} strokeLinecap="round" />
        <Label x={146} y={36} size={12} fill={W}>
          z
        </Label>
        <Label x={152} y={24} size={9} fill={W}>
          z
        </Label>
      </G>
    ),
  },
};
