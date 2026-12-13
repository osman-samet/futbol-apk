import React from 'react';

interface FootballLogoProps {
  size?: number;
  className?: string;
}

export const FootballLogo: React.FC<FootballLogoProps> = ({ size = 48, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Futbol Menajeri 2026"
  >
    <defs>
      <linearGradient id="fmPitchGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10b981" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <radialGradient id="fmBallGrad" cx="38%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="70%" stopColor="#e2e8f0" />
        <stop offset="100%" stopColor="#94a3b8" />
      </radialGradient>
    </defs>
    {/* Pitch Crest Shield */}
    <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B1222" stroke="url(#fmPitchGrad)" strokeWidth="2.5" />
    {/* Subtle Pitch Arc */}
    <circle cx="32" cy="32" r="22" stroke="#10b981" strokeOpacity="0.35" strokeWidth="1.5" />
    {/* Classic Soccer Ball */}
    <circle cx="32" cy="32" r="17" fill="url(#fmBallGrad)" stroke="#0f172a" strokeWidth="1.8" />
    <polygon points="32,24 39.5,29.5 36.6,38.2 27.4,38.2 24.5,29.5" fill="#0f172a" />
    <polygon points="32,15 36.5,18.2 34.8,21.5 29.2,21.5 27.5,18.2" fill="#0f172a" />
    <polygon points="47,26.5 48.5,32 44.5,35.5 41.5,31.2 43.2,26" fill="#0f172a" />
    <polygon points="17,26.5 20.8,26 22.5,31.2 19.5,35.5 15.5,32" fill="#0f172a" />
    <polygon points="42.5,45.5 37.2,47.5 35.5,42.8 40,39.8 44.5,42" fill="#0f172a" />
    <polygon points="21.5,45.5 19.5,42 24,39.8 28.5,42.8 26.8,47.5" fill="#0f172a" />
    <g stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round">
      <line x1="32" y1="24" x2="32" y2="21.2" />
      <line x1="39.5" y1="29.5" x2="42.5" y2="28.5" />
      <line x1="24.5" y1="29.5" x2="21.5" y2="28.5" />
      <line x1="36.6" y1="38.2" x2="39.2" y2="41.2" />
      <line x1="27.4" y1="38.2" x2="24.8" y2="41.2" />
    </g>
  </svg>
);
