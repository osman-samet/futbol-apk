import React from 'react';
import { Club } from '../types/game';

interface ClubCrestProps {
  club: Pick<Club, 'shortName' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'name'>;
  size?: number;
  className?: string;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({ club, size = 36, className = '' }) => {
  const textColor =
    club.secondaryColor.toUpperCase() === '#FFFFFF' ||
    club.secondaryColor.toUpperCase() === '#F8FAFC' ||
    club.secondaryColor.toUpperCase() === '#FFED00' ||
    club.secondaryColor.toUpperCase() === '#FDB912' ||
    club.secondaryColor.toUpperCase() === '#FACC15'
      ? '#FFFFFF'
      : club.secondaryColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${club.name} arması`}
      className={`shrink-0 ${className}`}
    >
      {/* Shield Base */}
      <path
        d="M24 3L42 9.5V23.5C42 34.4 34.2 42.3 24 45.5C13.8 42.3 6 34.4 6 23.5V9.5L24 3Z"
        fill={club.primaryColor}
        stroke={club.secondaryColor}
        strokeWidth="2.5"
      />
      {/* Diagonal Split Stripe */}
      <path
        d="M24 5.5L40 11.2V23.5C40 33 33.1 40.2 24 43.2V5.5Z"
        fill={club.secondaryColor}
        fillOpacity="0.22"
      />
      {/* Inner Accent Ring */}
      <path
        d="M24 7.2L37.5 12V23.5C37.5 31.8 31.6 38.2 24 41C16.4 38.2 10.5 31.8 10.5 23.5V12L24 7.2Z"
        stroke={club.accentColor}
        strokeOpacity="0.32"
        strokeWidth="1"
      />
      {/* Club Short Monogram */}
      <text
        x="24"
        y="28"
        textAnchor="middle"
        fill={textColor}
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize={club.shortName.length >= 3 ? '13.5' : '15.5'}
        letterSpacing="0.5"
      >
        {club.shortName}
      </text>
    </svg>
  );
};
