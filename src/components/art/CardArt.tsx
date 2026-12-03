"use client";

/**
 * The picture at the top of every card.
 *
 * Every card has one. If the data gives an `image` URL we show that;
 * otherwise we draw a small scene here. All scenes share one frame, one
 * ratio and one palette, so a grid of cards reads as one family.
 */
import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import type { IconName, ResultCard, Tint } from "@/ux/types";
import { Icon } from "@/components/Doodles";

export type ArtName =
  | "impression"
  | "message"
  | "website"
  | "found"
  | "reviews"
  | "paid"
  | "posts"
  | "ads"
  | "neighbours"
  | "standout"
  | "time"
  | "show"
  | "pick"
  | "done";

const TINTS: Record<Tint, { a: string; b: string; deep: string }> = {
  butter: { a: "#fdf0c4", b: "#fffaea", deep: "#f1cb55" },
  blush: { a: "#fde2dc", b: "#fff5f2", deep: "#f2a996" },
  sky: { a: "#d9eafd", b: "#f2f8ff", deep: "#9cc6f5" },
  mint: { a: "#d8f1e3", b: "#f2fbf6", deep: "#8fd4ae" },
  lilac: { a: "#e7e1fb", b: "#f7f4ff", deep: "#b9abef" },
  peach: { a: "#ffe6cf", b: "#fff7ee", deep: "#f7ba80" },
};

const INK = "#14171c";
const SOFT = "#5a6473";
const ACCENT = "#3b8af0";
const LEAF = "#17946a";
const GOLD = "#f2b93b";
const ROSE = "#e9705f";
const DEEP = "var(--art-deep)";
const SERIF = "var(--font-fraunces), Georgia, serif";

/* ---------- small building blocks ---------- */

/** A group that floats up a little when the card is hovered. Higher depth moves more. */
function Layer({ depth = 1, children }: { depth?: number; children: ReactNode }) {
  return (
    <motion.g
      variants={{ rest: { y: 0 }, hover: { y: -2.2 * depth } }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
      style={{ filter: "drop-shadow(0 7px 9px rgba(34, 64, 110, 0.13))" }}
    >
      {children}
    </motion.g>
  );
}

function Surface({
  x,
  y,
  w,
  h,
  r = 12,
  fill = "#fff",
  opacity,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  fill?: string;
  opacity?: number;
}) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} opacity={opacity} />;
}

/** A line of "text". Dark and thick for a title, pale and thin for body. */
function Bar({ x, y, w, h = 5, o = 0.13 }: { x: number; y: number; w: number; h?: number; o?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={INK} opacity={o} />;
}

function T({
  x,
  y,
  size = 8,
  weight = 600,
  fill = INK,
  anchor = "start",
  serif = false,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  weight?: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  serif?: boolean;
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      fill={fill}
      textAnchor={anchor}
      fontFamily={serif ? SERIF : undefined}
    >
      {children}
    </text>
  );
}

function Tick({ cx, cy, r = 7, fill = LEAF }: { cx: number; cy: number; r?: number; fill?: string }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <path
        d={`M${cx - r * 0.42} ${cy + r * 0.04} l${r * 0.3} ${r * 0.32} l${r * 0.56} -${r * 0.64}`}
        stroke="#fff"
        strokeWidth={r * 0.27}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function Star({ x, y, s = 1, fill = GOLD }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M6 0l1.76 3.9 4.24.46-3.16 2.86.88 4.18L6 9.3 2.28 11.4l.88-4.18L0 4.36l4.24-.46z"
      fill={fill}
    />
  );
}

/** A tiny photo: a soft block with a sun and two hills. */
function Photo({ x, y, w, h, r = 8, fill = DEEP }: { x: number; y: number; w: number; h: number; r?: number; fill?: string }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} opacity={0.55} />
      <circle cx={x + w * 0.76} cy={y + h * 0.3} r={Math.min(w, h) * 0.12} fill="#fff" opacity={0.9} />
      <path
        d={`M${x} ${y + h * 0.82} L${x + w * 0.28} ${y + h * 0.5} L${x + w * 0.5} ${y + h * 0.72} L${x + w * 0.66} ${y + h * 0.58} L${x + w} ${y + h * 0.86} V${y + h - r} a${r} ${r} 0 0 1 -${r} ${r} H${x + r} a${r} ${r} 0 0 1 -${r} -${r} Z`}
        fill="#fff"
        opacity={0.55}
      />
    </>
  );
}

/* ---------- the scenes (all drawn on a 320 × 200 board) ---------- */

function Website() {
  return (
    <>
      <Layer>
        <Surface x={114} y={22} w={92} h={200} r={18} />
        <Bar x={148} y={30} w={24} h={5} o={0.12} />
        <Photo x={123} y={44} w={74} h={48} r={9} />
        <Bar x={123} y={102} w={56} h={7} o={0.85} />
        <Bar x={123} y={115} w={70} />
        <Bar x={123} y={125} w={46} />
        <rect x={123} y={140} width={74} height={22} rx={11} fill={INK} />
        <T x={160} y={154} fill="#fff" anchor="middle">
          Book a table
        </T>
      </Layer>
      <Layer depth={2}>
        <Surface x={30} y={62} w={90} h={30} r={10} />
        <circle cx={47} cy={77} r={6} fill="none" stroke={ACCENT} strokeWidth={1.8} />
        <path d="M47 73.6v3.7l2.4 1.4" stroke={ACCENT} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <T x={59} y={80}>Open now</T>
      </Layer>
      <Layer depth={3}>
        <Surface x={200} y={114} w={92} h={30} r={10} />
        <Tick cx={217} cy={129} r={6.5} />
        <T x={229} y={132}>Loads fast</T>
      </Layer>
    </>
  );
}

function Neighbours() {
  const places = [
    { x: 30, y: 60, fill: "#bfe3cf", name: 44, stars: 4, depth: 1 },
    { x: 118, y: 44, fill: "#f6dc8a", name: 52, stars: 5, depth: 3 },
    { x: 206, y: 60, fill: "#d3c8f5", name: 38, stars: 3, depth: 1 },
  ];
  return (
    <>
      {places.map((p) => (
        <Layer key={p.x} depth={p.depth}>
          <Surface x={p.x} y={p.y} w={84} h={106} r={12} />
          <Photo x={p.x + 8} y={p.y + 8} w={68} h={40} r={7} fill={p.fill} />
          <Bar x={p.x + 8} y={p.y + 58} w={p.name} h={6} o={0.82} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} x={p.x + 8 + i * 9.5} y={p.y + 71} s={0.66} fill={i < p.stars ? GOLD : "#dfe4ea"} />
          ))}
          <Bar x={p.x + 8} y={p.y + 89} w={56} />
        </Layer>
      ))}
      <Layer depth={4}>
        <rect x={124} y={33} width={72} height={20} rx={10} fill={INK} />
        <T x={160} y={46.5} size={7.5} fill="#fff" anchor="middle">
          New lunch deal
        </T>
        <rect x={38} y={51} width={30} height={17} rx={8.5} fill={ACCENT} />
        <T x={53} y={62.8} size={7.5} fill="#fff" anchor="middle">
          You
        </T>
      </Layer>
    </>
  );
}

function Posts() {
  const tiles = [
    { x: 38, fill: DEEP },
    { x: 112, fill: "#f6dc8a" },
    { x: 186, fill: "#b9d7f6" },
  ];
  return (
    <>
      <Layer>
        {tiles.map((t) => (
          <g key={t.x}>
            <Surface x={t.x} y={36} w={66} h={66} r={12} />
            <Photo x={t.x + 5} y={41} w={56} h={56} r={8} fill={t.fill} />
          </g>
        ))}
      </Layer>
      <Layer depth={2}>
        <Surface x={38} y={116} w={214} h={50} r={12} />
        <T x={50} y={133} size={7.5} weight={500} fill={SOFT}>
          Best days to post
        </T>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const on = i === 2 || i === 4 || i === 5;
          return (
            <rect
              key={i}
              x={50 + i * 27.4}
              y={141}
              width={22}
              height={13}
              rx={6.5}
              fill={on ? ACCENT : INK}
              opacity={on ? 1 : 0.08}
            />
          );
        })}
      </Layer>
      <Layer depth={3}>
        <Surface x={220} y={22} w={72} h={26} r={13} />
        <path
          transform="translate(231 30.6)"
          d="M0 2.6C0 1.1 1.2 0 2.6 0 3.5 0 4.3.5 4.8 1.2 5.3.5 6.1 0 7 0 8.4 0 9.6 1.1 9.6 2.6c0 2.8-4.8 5.9-4.8 5.9S0 5.400 0 2.600z"
          fill={ROSE}
        />
        <T x={245} y={38.2}>2× more</T>
      </Layer>
    </>
  );
}

function Paid() {
  return (
    <>
      <Layer>
        <Surface x={52} y={40} w={172} h={110} r={14} />
        <path d="M52 54a14 14 0 0 1 14-14h144a14 14 0 0 1 14 14v26H52z" fill={DEEP} opacity={0.5} />
        <circle cx={74} cy={60} r={9} fill="#fff" opacity={0.92} />
        <circle cx={74} cy={60} r={3.6} fill="none" stroke={INK} strokeWidth={1.6} opacity={0.7} />
        <T x={90} y={63.5} size={9}>
          Gift card
        </T>
        <T x={66} y={124} size={32} serif>
          €25
        </T>
        <Bar x={66} y={134} w={72} />
      </Layer>
      <Layer depth={3}>
        <Surface x={164} y={118} w={122} h={44} r={13} />
        <Tick cx={185} cy={140} r={8.5} />
        <T x={200} y={137} size={8.5}>
          Deposit paid
        </T>
        <T x={200} y={149} size={7.5} weight={500} fill={SOFT}>
          €40 · table for 6
        </T>
      </Layer>
    </>
  );
}

function Standout() {
  return (
    <>
      <Layer>
        <polygon points="160,154 76,112 160,70 244,112" fill="#fff" />
        <polygon points="76,112 160,70 160,20 76,62" fill={DEEP} opacity={0.4} />
        <polygon points="160,70 244,112 244,62 160,20" fill={DEEP} opacity={0.62} />
        <polygon points="92,93 124,77 124,50 92,66" fill="#fff" opacity={0.8} />
        <polygon points="186,64 216,79 216,58 186,43" fill="#fff" opacity={0.65} />
        {/* a counter */}
        <polygon points="150,112 180,97 204,109 174,124" fill="#fff" />
        <polygon points="150,112 174,124 174,140 150,128" fill={DEEP} opacity={0.55} />
        <polygon points="174,124 204,109 204,125 174,140" fill={DEEP} opacity={0.85} />
        <polygon points="150,112 180,97 204,109 174,124" fill={DEEP} opacity={0.18} />
        {/* a table */}
        <ellipse cx={116} cy={118} rx={15} ry={7.5} fill={DEEP} opacity={0.55} />
        <ellipse cx={116} cy={116} rx={15} ry={7.5} fill="#fff" stroke={DEEP} strokeWidth={1} />
      </Layer>
      <Layer depth={3}>
        <Surface x={184} y={134} w={104} h={30} r={15} />
        <path
          d="M199 149a6.5 6.5 0 1 1 2 4.700M199 154.500v-4.200h4.200"
          stroke={ACCENT}
          strokeWidth={1.7}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <T x={214} y={152}>Walk around</T>
      </Layer>
    </>
  );
}

function Time() {
  return (
    <>
      <path d="M140 84h34M140 120h34" stroke={INK} strokeWidth={1.5} strokeDasharray="1 5" strokeLinecap="round" opacity={0.35} />
      <Layer>
        <circle cx={92} cy={102} r={46} fill="#fff" />
        <circle cx={92} cy={102} r={37} fill="none" stroke={DEEP} strokeWidth={3} opacity={0.55} />
        <path d="M92 102V78" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <path d="M92 102l17 10" stroke={ACCENT} strokeWidth={4} strokeLinecap="round" />
        <circle cx={92} cy={102} r={4} fill={INK} />
      </Layer>
      <Layer depth={2}>
        <Surface x={172} y={66} w={120} h={34} r={11} />
        <Tick cx={190} cy={83} />
        <T x={203} y={86}>Reminder sent</T>
      </Layer>
      <Layer depth={3}>
        <Surface x={172} y={106} w={120} h={34} r={11} />
        <Tick cx={190} cy={123} />
        <T x={203} y={126}>Asked for a review</T>
      </Layer>
    </>
  );
}

function Impression() {
  return (
    <>
      <Layer>
        <Surface x={40} y={34} w={152} h={134} r={14} />
        <circle cx={74} cy={68} r={18} fill={DEEP} />
        <circle cx={74} cy={68} r={7} fill="none" stroke="#fff" strokeWidth={3.2} />
        <Bar x={102} y={58} w={66} h={8} o={0.85} />
        <Bar x={102} y={72} w={44} />
        <circle cx={64} cy={110} r={11} fill={INK} />
        <circle cx={92} cy={110} r={11} fill={DEEP} />
        <circle cx={120} cy={110} r={11} fill={ACCENT} />
        <circle cx={148} cy={110} r={10.5} fill="#fff" stroke={INK} strokeOpacity={0.14} />
        <Bar x={54} y={138} w={120} />
        <Bar x={54} y={149} w={84} />
      </Layer>
      <Layer depth={2}>
        <Surface x={176} y={60} w={108} h={88} r={12} />
        <Photo x={183} y={67} w={94} h={74} r={8} />
      </Layer>
      <Layer depth={3}>
        <Tick cx={278} cy={62} r={11} />
      </Layer>
    </>
  );
}

function Message() {
  return (
    <>
      <Layer>
        <Surface x={38} y={34} w={244} h={140} r={14} />
        <circle cx={54} cy={49} r={3} fill={INK} opacity={0.14} />
        <circle cx={64} cy={49} r={3} fill={INK} opacity={0.14} />
        <circle cx={74} cy={49} r={3} fill={INK} opacity={0.14} />
        <rect x={56} y={68} width={138} height={20} rx={5} fill={DEEP} opacity={0.6} />
        <Bar x={60} y={73} w={150} h={10} o={0.88} />
        <Bar x={60} y={94} w={104} h={10} o={0.88} />
        <Bar x={60} y={116} w={170} />
        <Bar x={60} y={127} w={130} />
        <rect x={60} y={144} width={72} height={20} rx={10} fill={INK} />
        <T x={96} y={157.2} size={7.5} fill="#fff" anchor="middle">
          Book now
        </T>
        <rect x={139} y={144.5} width={58} height={19} rx={9.5} fill="none" stroke={INK} strokeOpacity={0.18} />
      </Layer>
      <Layer depth={3}>
        <Surface x={196} y={20} w={100} h={30} r={15} />
        <circle cx={212} cy={35} r={6} fill="none" stroke={ACCENT} strokeWidth={1.8} />
        <path d="M212 31.600v3.700l2.400 1.400" stroke={ACCENT} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <T x={224} y={38}>Clear in 5 sec</T>
      </Layer>
    </>
  );
}

function Found() {
  return (
    <>
      <Layer>
        <Surface x={34} y={30} w={252} h={146} r={14} fill="#eaf1f8" />
        <rect x={124} y={110} width={80} height={54} rx={8} fill="#cdebd9" />
        <rect x={228} y={40} width={48} height={46} rx={8} fill="#cfe2f8" />
        <path d="M34 98H286M112 30V176M216 30V176" stroke="#fff" strokeWidth={9} />
        <path d="M34 142H112M216 122H286" stroke="#fff" strokeWidth={5} />
        <circle cx={76} cy={122} r={3.5} fill={INK} opacity={0.2} />
        <circle cx={250} cy={148} r={3.5} fill={INK} opacity={0.2} />
        <circle cx={150} cy={62} r={3.5} fill={INK} opacity={0.2} />
      </Layer>
      <Layer depth={2}>
        <Surface x={48} y={42} w={152} h={28} r={14} />
        <circle cx={63} cy={55} r={4.5} fill="none" stroke={SOFT} strokeWidth={1.6} />
        <path d="M66.400 58.400l3.200 3.200" stroke={SOFT} strokeWidth={1.6} strokeLinecap="round" />
        <T x={77} y={59} size={8.5} weight={500} fill={SOFT}>
          café near me
        </T>
      </Layer>
      <Layer depth={3}>
        <circle cx={166} cy={112} r={17} fill={ACCENT} opacity={0.18} />
        <path
          d="M166 76c-9.400 0-16 6.800-16 15.400 0 10.600 16 24.600 16 24.600s16-14 16-24.600C182 82.800 175.400 76 166 76z"
          fill={ACCENT}
        />
        <circle cx={166} cy={91.5} r={5.8} fill="#fff" />
      </Layer>
      <Layer depth={4}>
        <Surface x={188} y={118} w={88} h={28} r={14} />
        <T x={232} y={135.200} anchor="middle">
          2nd on the map
        </T>
      </Layer>
    </>
  );
}

function Reviews() {
  return (
    <>
      <Layer>
        <Surface x={62} y={40} w={200} h={92} r={14} opacity={0.6} />
      </Layer>
      <Layer depth={2}>
        <Surface x={74} y={64} w={204} h={104} r={14} />
        <circle cx={100} cy={91} r={13} fill={DEEP} />
        <Bar x={121} y={81} w={64} h={7} o={0.85} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} x={121 + i * 12.5} y={94} s={0.86} fill={i < 4 ? GOLD : "#dfe4ea"} />
        ))}
        <Bar x={90} y={122} w={164} />
        <Bar x={90} y={133} w={172} />
        <Bar x={90} y={144} w={112} />
      </Layer>
      <Layer depth={3}>
        <Surface x={34} y={24} w={96} h={44} r={13} />
        <T x={46} y={54} size={22} serif>
          4.6
        </T>
        <Star x={86} y={33} s={1} />
        <T x={86} y={58} size={7} weight={500} fill={SOFT}>
          96 reviews
        </T>
      </Layer>
    </>
  );
}

function Ads() {
  const bars = [
    { x: 198, h: 34, fill: ACCENT, o: 0.55 },
    { x: 218, h: 54, fill: ACCENT, o: 1 },
    { x: 238, h: 22, fill: ROSE, o: 1 },
    { x: 258, h: 44, fill: ACCENT, o: 0.8 },
  ];
  return (
    <>
      <Layer>
        <Surface x={42} y={30} w={128} h={142} r={14} />
        <Photo x={50} y={38} w={112} h={62} r={9} />
        <rect x={56} y={44} width={52} height={15} rx={7.5} fill="#fff" opacity={0.94} />
        <T x={82} y={54.6} size={7} anchor="middle">
          Sponsored
        </T>
        <Bar x={52} y={110} w={84} h={7} o={0.85} />
        <Bar x={52} y={123} w={102} />
        <rect x={52} y={140} width={64} height={20} rx={10} fill={INK} />
        <T x={84} y={153.2} size={7.5} fill="#fff" anchor="middle">
          Order now
        </T>
      </Layer>
      <Layer depth={2}>
        <Surface x={184} y={62} w={102} h={104} r={14} />
        <T x={196} y={80} size={7.5} weight={500} fill={SOFT}>
          Money spent
        </T>
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y={152 - b.h} width={13} height={b.h} rx={4} fill={b.fill} opacity={b.o} />
        ))}
      </Layer>
      <Layer depth={4}>
        <rect x={224} y={108} width={41} height={16} rx={8} fill={ROSE} />
        <T x={244.5} y={119.3} size={7} fill="#fff" anchor="middle">
          Wasted
        </T>
      </Layer>
    </>
  );
}

function Show() {
  return (
    <>
      <Layer depth={2}>
        <Surface x={34} y={70} w={252} h={50} r={17} />
        <circle cx={58} cy={95} r={8} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={1.6} />
        <path d="M50 95h16M58 87c3 2.600 3 13.400 0 16M58 87c-3 2.600-3 13.400 0 16" stroke={INK} strokeOpacity={0.35} strokeWidth={1.4} fill="none" />
        <T x={76} y={99} size={11.5} weight={500}>
          yourbusiness.com
        </T>
        <rect x={228} y={77} width={50} height={36} rx={18} fill={INK} />
        <path d="M245 95h15m-5.500-5.500 5.500 5.500-5.500 5.500" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Layer>
      <Layer>
        <Surface x={62} y={134} w={84} h={24} r={12} opacity={0.8} />
        <T x={104} y={149.5} size={8} weight={500} fill={SOFT} anchor="middle">
          + Instagram
        </T>
        <Surface x={154} y={134} w={100} h={24} r={12} opacity={0.8} />
        <T x={204} y={149.5} size={8} weight={500} fill={SOFT} anchor="middle">
          + Google Maps
        </T>
      </Layer>
    </>
  );
}

function Pick() {
  const cards = [
    { x: 40, y: 50, fill: "#f2a996", on: false },
    { x: 122, y: 40, fill: "#9cc6f5", on: true },
    { x: 204, y: 50, fill: "#8fd4ae", on: false },
  ];
  return (
    <>
      {cards.map((c) => (
        <Layer key={c.x} depth={c.on ? 3 : 1}>
          <Surface x={c.x} y={c.y} w={76} h={108} r={12} />
          <Photo x={c.x + 7} y={c.y + 7} w={62} h={38} r={7} fill={c.fill} />
          <Bar x={c.x + 8} y={c.y + 55} w={44} h={6} o={0.82} />
          <Bar x={c.x + 8} y={c.y + 67} w={58} />
          <Bar x={c.x + 8} y={c.y + 76} w={40} />
          <T x={c.x + 8} y={c.y + 97} size={9.5}>
            €2
          </T>
          {c.on ? (
            <>
              <rect x={c.x} y={c.y} width={76} height={108} rx={12} fill="none" stroke={ACCENT} strokeWidth={2} />
              <Tick cx={c.x + 62} cy={c.y + 93.5} r={7.5} fill={ACCENT} />
            </>
          ) : (
            <circle cx={c.x + 62} cy={c.y + 93.5} r={7} fill="none" stroke={INK} strokeOpacity={0.18} strokeWidth={1.5} />
          )}
        </Layer>
      ))}
    </>
  );
}

function Done() {
  const rows = [
    { y: 62, done: true, w: 112 },
    { y: 100, done: true, w: 92 },
    { y: 138, done: false, w: 104 },
  ];
  return (
    <>
      <Layer>
        <Surface x={48} y={32} w={188} h={138} r={14} />
        {rows.map((r) => (
          <g key={r.y}>
            {r.done ? (
              <Tick cx={72} cy={r.y} r={9} />
            ) : (
              <circle cx={72} cy={r.y} r={8.300} fill="none" stroke={INK} strokeOpacity={0.2} strokeWidth={1.6} />
            )}
            <Bar x={92} y={r.y - 8} w={r.w} h={7} o={r.done ? 0.3 : 0.85} />
            <Bar x={92} y={r.y + 4} w={r.w - 30} />
          </g>
        ))}
      </Layer>
      <Layer depth={3}>
        <Surface x={176} y={108} w={116} h={44} r={14} />
        <circle cx={198} cy={130} r={12} fill={DEEP} />
        <circle cx={198} cy={126.500} r={4} fill="#fff" />
        <path d="M190.500 137a7.500 7.500 0 0 1 15 0" fill="#fff" />
        <T x={216} y={127.500} size={8.5}>
          Done for you
        </T>
        <T x={216} y={139} size={7.5} weight={500} fill={SOFT}>
          by a helper
        </T>
      </Layer>
    </>
  );
}

const SCENES: Record<ArtName, () => ReactNode> = {
  impression: Impression,
  message: Message,
  website: Website,
  found: Found,
  reviews: Reviews,
  paid: Paid,
  posts: Posts,
  ads: Ads,
  neighbours: Neighbours,
  standout: Standout,
  time: Time,
  show: Show,
  pick: Pick,
  done: Done,
};

/** Cards we know by id, then by icon. Anything else gets the icon picture. */
const BY_ID: Record<string, ArtName> = {
  website: "website",
  neighbours: "neighbours",
  competitors: "neighbours",
  posts: "posts",
  content: "posts",
  paid: "paid",
  standout: "standout",
  time: "time",
  impression: "impression",
  message: "message",
  found: "found",
  reviews: "reviews",
  ads: "ads",
};

const BY_ICON: Partial<Record<IconName, ArtName>> = {
  shop: "website",
  neighbours: "neighbours",
  posts: "posts",
  coins: "paid",
  cube: "standout",
  clock: "time",
};

/** Which scene to draw for a result card. `undefined` means: use its icon. */
export function artForCard(card: Pick<ResultCard, "id" | "icon" | "art">): ArtName | undefined {
  return (card.art ? BY_ID[card.art] : undefined) ?? BY_ID[card.id] ?? BY_ICON[card.icon];
}

/**
 * The picture area of a card. Pass `image` for a real photo, `name` for one
 * of our scenes, or just `icon` and it still looks finished.
 *
 * Put it inside a motion element that uses the variants "rest" and "hover"
 * (see PictureCard) and the picture comes alive when the card is hovered.
 */
export function CardArt({
  name,
  tint = "sky",
  icon = "spark",
  image,
  className = "",
}: {
  name?: ArtName;
  tint?: Tint;
  icon?: IconName;
  image?: string;
  className?: string;
}) {
  const t = TINTS[tint] ?? TINTS.sky;
  const Scene = name ? SCENES[name] : undefined;
  return (
    <div
      className={`relative aspect-[16/10] w-full shrink-0 overflow-hidden ${className}`}
      style={
        {
          background: `linear-gradient(165deg, ${t.a} 0%, ${t.b} 100%)`,
          "--art-deep": t.deep,
        } as CSSProperties
      }
    >
      <motion.div
        className="absolute inset-0"
        variants={{ rest: { scale: 1 }, hover: { scale: 1.045 } }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="size-full object-cover" />
        ) : Scene ? (
          <svg
            viewBox="0 0 320 200"
            className="size-full"
            aria-hidden
            fontFamily="var(--font-inter), system-ui, sans-serif"
          >
            <Scene />
          </svg>
        ) : (
          <div className="grid size-full place-items-center">
            <span className="absolute size-[58%] rounded-full border border-white/70" style={{ aspectRatio: "1" }} />
            <span className="absolute size-[36%] rounded-full bg-white/45" style={{ aspectRatio: "1" }} />
            <span className="relative grid size-16 place-items-center rounded-2xl bg-white shadow-card">
              <Icon name={icon} className="size-8" />
            </span>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/** The small square version, for rows and lists where a full picture is too much. */
export function IconTile({
  icon,
  tint = "sky",
  className = "size-12",
  iconClassName = "size-6",
}: {
  icon: IconName;
  tint?: Tint;
  className?: string;
  iconClassName?: string;
}) {
  const t = TINTS[tint] ?? TINTS.sky;
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[14px] text-ink ${className}`}
      style={{ background: `linear-gradient(165deg, ${t.a} 0%, ${t.b} 100%)`, boxShadow: "inset 0 0 0 1px rgba(20,23,28,0.05)" }}
    >
      <Icon name={icon} className={iconClassName} />
    </span>
  );
}
