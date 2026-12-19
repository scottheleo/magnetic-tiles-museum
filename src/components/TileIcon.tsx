import React from 'react';
import { TileType } from '../types/tile';

interface TileIconProps {
  type: TileType;
  color?: string;
  size?: number;
  className?: string;
}

/**
 * Kid-friendly translucent stained-glass vector icons for all 10 custom tile shapes.
 */
export const TileIcon: React.FC<TileIconProps> = ({
  type,
  color = '#F472B6',
  size = 36,
  className = '',
}) => {
  const fillOpacity = 0.38;
  const strokeWidth = 3.2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-label={type}
    >
      {type === 'square' && (
        <>
          <rect
            x="7"
            y="7"
            width="34"
            height="34"
            rx="4"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <path
            d="M9 9L39 39M39 9L9 39M24 9V39M9 24H39"
            stroke={color}
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </>
      )}

      {type === 'window_oct' && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10 7H38C39.7 7 41 8.3 41 10V38C41 39.7 39.7 41 38 41H10C8.3 41 7 39.7 7 38V10C7 8.3 8.3 7 10 7ZM19 15L15 19V29L19 33H29L33 29V19L29 15H19Z"
          fill={color}
          fillOpacity={0.55}
          stroke={color}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}

      {type === 'window_open' && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10 7H38C39.7 7 41 8.3 41 10V38C41 39.7 39.7 41 38 41H10C8.3 41 7 39.7 7 38V10C7 8.3 8.3 7 10 7ZM15 13C13.9 13 13 13.9 13 15V33C13 34.1 13.9 35 15 35H33C34.1 35 35 34.1 35 33V15C35 13.9 34.1 13 33 13H15Z"
          fill={color}
          fillOpacity={0.55}
          stroke={color}
          strokeWidth="2.4"
        />
      )}

      {type === 'window_circle' && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10 7H38C39.7 7 41 8.3 41 10V38C41 39.7 39.7 41 38 41H10C8.3 41 7 39.7 7 38V10C7 8.3 8.3 7 10 7ZM24 14C18.5 14 14 18.5 14 24C14 29.5 18.5 34 24 34C29.5 34 34 29.5 34 24C34 18.5 29.5 14 24 14Z"
          fill={color}
          fillOpacity={0.55}
          stroke={color}
          strokeWidth="2.4"
        />
      )}

      {type === 'window_grid' && (
        <>
          <rect
            x="7"
            y="7"
            width="34"
            height="34"
            rx="4"
            fill={color}
            fillOpacity={0.22}
            stroke={color}
            strokeWidth="3.2"
          />
          <line x1="24" y1="8" x2="24" y2="40" stroke={color} strokeWidth="3.2" />
          <line x1="8" y1="24" x2="40" y2="24" stroke={color} strokeWidth="3.2" />
        </>
      )}

      {type === 'eq_tri' && (
        <>
          <polygon
            points="24,8 42,39 6,39"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M24 10L24 29M24 29L8 38M24 29L40 38"
            stroke={color}
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
        </>
      )}

      {type === 'right_tri' && (
        <>
          <polygon
            points="9,8 9,40 41,40"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M11 38L20 29M11 12L20 29M38 38L20 29"
            stroke={color}
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
        </>
      )}

      {type === 'iso_tri' && (
        <>
          <polygon
            points="24,4 35,43 13,43"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
          <path
            d="M24 7V31M24 31L14 42M24 31L34 42"
            stroke={color}
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
        </>
      )}

      {type === 'half_rect' && (
        <>
          <rect
            x="6"
            y="14"
            width="36"
            height="20"
            rx="3.5"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <path
            d="M8 16L24 24L40 16M8 32L24 24L40 32"
            stroke={color}
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
        </>
      )}

      {type === 'fence' && (
        <path
          d="M7 14H15V26H20V14H28V26H33V14H41V35H7V14Z"
          fill={color}
          fillOpacity={0.5}
          stroke={color}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};
