// src/components/RadarMark.tsx
import React from 'react';

export function RadarMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="10" fill="#0B1020" />
      <circle cx="18" cy="18" r="12" stroke="#253152" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="7.5" stroke="#3B4D7B" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="3" fill="#C6FF3D" />
      <path d="M18 18 L26.5 9.5" stroke="#C6FF3D" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="12" r="2.2" fill="#FF6B5E" />
    </svg>
  );
}

export function RadarSweepBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center opacity-50 dark:opacity-70"
    >
      <svg viewBox="0 0 800 800" className="w-[680px] h-[680px] md:w-[880px] md:h-[880px]">
        <defs>
          <radialGradient id="radarCone" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#C6FF3D" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#C6FF3D" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="400" cy="400" r="110" fill="none" className="stroke-slate-300/60 dark:stroke-[#253152]" strokeWidth="1" />
        <circle cx="400" cy="400" r="200" fill="none" className="stroke-slate-300/50 dark:stroke-[#253152]" strokeWidth="1" />
        <circle cx="400" cy="400" r="295" fill="none" className="stroke-slate-300/40 dark:stroke-[#1E2A47]" strokeWidth="1" />
        <circle cx="400" cy="400" r="385" fill="none" className="stroke-slate-300/30 dark:stroke-[#18223A]" strokeWidth="1" />
        <g className="radar-sweep-animate">
          <path d="M400 400 L400 15 A385 385 0 0 1 672 128 Z" fill="url(#radarCone)" />
          <line x1="400" y1="400" x2="400" y2="15" stroke="#C6FF3D" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}
