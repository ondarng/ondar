"use client";

import React from "react";

type ParticleKind = "flake" | "box" | "gift" | "tree";

interface SnowParticle {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  color: string;
  kind: ParticleKind;
}

const SNOW_PARTICLES: SnowParticle[] = Array.from({ length: 36 }, (_, i) => {
  const palette = ["#FFFFFF", "#E6F7EF", "#A7F3D0", "#00A859"];
  const kind: ParticleKind =
    i % 6 === 0 ? "gift" : i % 6 === 3 ? "tree" : i % 2 === 0 ? "flake" : "box";
  return {
    id: i,
    leftPct: ((i * 37 + 11) % 96) + 2,
    sizePx:
      kind === "gift" || kind === "tree"
        ? 16 + (i % 2) * 4
        : kind === "flake"
        ? 12 + (i % 3) * 4
        : 6 + (i % 3) * 2,
    durationSec: 7.5 + (i % 6) * 1.4,
    delaySec: -((i * 1.3) % 10),
    opacity: kind === "gift" || kind === "tree" ? 0.85 : i % 4 === 3 ? 0.42 : 0.72,
    color: palette[i % palette.length],
    kind,
  };
});

const TOP_LIGHTS = Array.from({ length: 18 }, (_, i) => {
  const colors = ["#00A859", "#EF4444", "#F59E0B", "#FFFFFF"];
  return {
    id: i,
    color: colors[i % colors.length],
    delaySec: (i % 4) * 0.45,
  };
});

export function FestiveSnow() {
  return (
    <>
      <style>{`
        @keyframes ondarBoxySnowFall {
          0% {
            transform: translate3d(0, -24px, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(14px, 50vh, 0) rotate(90deg);
          }
          100% {
            transform: translate3d(-10px, 105vh, 0) rotate(180deg);
          }
        }
        @keyframes ondarLightTwinkle {
          0%, 100% { opacity: 0.35; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        .ondar-snow-box {
          animation-name: ondarBoxySnowFall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform;
        }
        .ondar-festive-bulb {
          animation: ondarLightTwinkle 1.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ondar-snow-overlay {
            display: none !important;
          }
        }
      `}</style>

      <div
        aria-hidden="true"
        className="ondar-snow-overlay pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Top boxy festive lights */}
        <div className="fixed top-0 left-0 right-0 flex items-center justify-around px-2 pt-1">
          {TOP_LIGHTS.map((bulb) => (
            <span
              key={bulb.id}
              className="ondar-festive-bulb block w-2 h-2 rounded-[2px]"
              style={{
                backgroundColor: bulb.color,
                animationDelay: `${bulb.delaySec}s`,
                boxShadow: `0 0 6px ${bulb.color}`,
              }}
            />
          ))}
        </div>

        {/* Falling snowflakes, boxy snow, gift boxes, and Christmas trees */}
        {SNOW_PARTICLES.map((p) => {
          const commonStyle: React.CSSProperties = {
            left: `${p.leftPct}%`,
            width: `${p.sizePx}px`,
            height: `${p.sizePx}px`,
            opacity: p.opacity,
            animationDuration: `${p.durationSec}s`,
            animationDelay: `${p.delaySec}s`,
          };

          if (p.kind === "flake") {
            return (
              <svg
                key={p.id}
                viewBox="0 0 24 24"
                className="ondar-snow-box block absolute top-0"
                style={commonStyle}
                fill="none"
              >
                <path
                  d="M12 2V22M3.34 7L20.66 17M20.66 7L3.34 17"
                  stroke={p.color}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            );
          }

          if (p.kind === "gift") {
            return (
              <svg
                key={p.id}
                viewBox="0 0 24 24"
                className="ondar-snow-box block absolute top-0"
                style={commonStyle}
                fill="none"
              >
                <rect x="3" y="8" width="18" height="13" rx="2" fill="#EF4444" />
                <rect x="2" y="6" width="20" height="4" rx="1.5" fill="#DC2626" />
                <rect x="10.5" y="6" width="3" height="15" fill="#FCD34D" />
                <rect x="3" y="12.5" width="18" height="2.5" fill="#FCD34D" />
              </svg>
            );
          }

          if (p.kind === "tree") {
            return (
              <svg
                key={p.id}
                viewBox="0 0 24 24"
                className="ondar-snow-box block absolute top-0"
                style={commonStyle}
                fill="none"
              >
                <rect x="10.5" y="2" width="3" height="3" rx="0.5" fill="#FBBF24" />
                <rect x="8" y="5" width="8" height="4" rx="1" fill="#00A859" />
                <rect x="6" y="8.5" width="12" height="5" rx="1" fill="#059669" />
                <rect x="4" y="13" width="16" height="5" rx="1" fill="#064E3B" />
                <rect x="10" y="18" width="4" height="4" rx="0.5" fill="#92400E" />
              </svg>
            );
          }

          return (
            <span
              key={p.id}
              className="ondar-snow-box block absolute top-0 rounded-[2px] shadow-xs"
              style={{
                ...commonStyle,
                backgroundColor: p.color,
              }}
            />
          );
        })}

        {/* Bottom boxy snow pile */}
        <div className="fixed bottom-0 left-0 right-0 h-5 pointer-events-none">
          <div className="absolute bottom-0 left-0 right-0 h-2.5 bg-white/85 border-t border-emerald-100/80" />
          <div className="absolute bottom-2 left-[4%] w-16 h-2.5 bg-white/80 rounded-t-[3px]" />
          <div className="absolute bottom-2 left-[18%] w-24 h-2 bg-emerald-50/85 rounded-t-[3px]" />
          <div className="absolute bottom-2 left-[42%] w-20 h-2.5 bg-white/80 rounded-t-[3px]" />
          <div className="absolute bottom-2 right-[22%] w-24 h-2 bg-white/85 rounded-t-[3px]" />
          <div className="absolute bottom-2 right-[5%] w-14 h-3 bg-emerald-50/85 rounded-t-[3px]" />
        </div>

        {/* Bottom-left boxy Christmas tree + gift */}
        <div className="fixed bottom-3 left-3 flex items-end gap-2 opacity-85">
          <div className="flex flex-col items-center">
            <div className="w-2.5 h-2.5 bg-amber-400 rounded-[1px] mb-0.5 shadow-[0_0_8px_#FBBF24]" />
            <div className="w-4 h-3 bg-[#00A859] rounded-[2px] relative">
              <span className="absolute top-1 left-1 w-1 h-1 bg-red-400 rounded-[1px]" />
            </div>
            <div className="w-7 h-3.5 bg-[#059669] rounded-[2px] -mt-0.5 relative">
              <span className="absolute top-1 right-1.5 w-1 h-1 bg-amber-300 rounded-[1px]" />
            </div>
            <div className="w-10 h-4 bg-[#064E3B] rounded-[2px] -mt-0.5 relative">
              <span className="absolute top-1.5 left-2 w-1 h-1 bg-white rounded-[1px]" />
              <span className="absolute top-1 right-2 w-1 h-1 bg-red-400 rounded-[1px]" />
            </div>
            <div className="w-2.5 h-2.5 bg-amber-800 rounded-b-[2px]" />
          </div>

          <div className="w-5 h-4 bg-red-500 rounded-[2px] relative mb-0.5">
            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-1 bg-amber-300" />
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 bg-amber-300" />
          </div>
        </div>
      </div>
    </>
  );
}
