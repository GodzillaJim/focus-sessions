import React from 'react';
import { Box } from '@mui/material';
import type { Point } from '@/features/climb/mountain';
import { motion, type ColorScheme } from '@/theme/tokens';

// The climber and the tents: in the scene behind the timer (ClimbScene), and in the
// notifications' pictures (scripts/notificationArt.mjs).

const n = (v: number) => v.toFixed(1);

/** A camp: an outline while it is ahead, filled in the break colour once reached. */
export const Tent: React.FC<{ at: Point; reached: boolean; size: number; tokens: ColorScheme }> = ({
  at,
  reached,
  size,
  tokens,
}) => (
  <g transform={`translate(${n(at[0])} ${n(1 - at[1])}) scale(${size.toFixed(2)})`}>
    <path
      d="M-7.5 0L0-10.5L7.5 0Z"
      fill={reached ? tokens.secondary.main : tokens.surface.page}
      stroke={reached ? 'none' : tokens.line.strong}
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
    {reached && <path d="M-2.2 0L0-6.5L2.2 0Z" fill={tokens.surface.page} />}
  </g>
);

interface ClimberProps {
  pose: 'climbing' | 'sitting' | 'summit';
  /** Where in a stride the legs are: it follows the distance walked. */
  stride: number;
  slope: number;
  tokens: ColorScheme;
}

/** The climber, feet at 0,0 and about 24 units tall. */
export const Climber: React.FC<ClimberProps> = ({ pose, stride, slope, tokens }) => {
  const ink = tokens.text.primary;
  const pack = tokens.primary.main;
  const limbs = {
    fill: 'none',
    stroke: ink,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  const [leg, torso, arm] = [2.6, 4.4, 1.8];

  if (pose === 'sitting') {
    return (
      <g {...limbs}>
        <path d="M0-3L-.8-11" strokeWidth={torso} />
        <path d="M0-2.6L5.6-6.4L8-.8" strokeWidth={leg} />
        <path d="M0-10L5-6.6" strokeWidth={arm} />
        <circle cx=".2" cy="-15.8" r="3.1" fill={ink} stroke="none" />
        <rect x="-10" y="-8" width="5.6" height="8" rx="2" fill={pack} stroke="none" />
      </g>
    );
  }

  if (pose === 'summit') {
    return (
      <g {...limbs}>
        <path d="M0-10L-2.8 0M0-10L2.8 0" strokeWidth={leg} />
        <path d="M0-10V-18.4" strokeWidth={torso} />
        <path d="M0-17.4L4.6-19.5L8.2-21.5" strokeWidth={arm} />
        <circle cy="-23.2" r="3.1" fill={ink} stroke="none" />
        {/* The one moment that moves: the flag going up */}
        <Box component="g" data-testid="climb-flag" sx={{ animation: motion.plant }}>
          <path d="M8.6 0V-43" strokeWidth={1.7} />
          <path
            d="M9.2-43C14-46 18-40 25-42.5L22.5-37.5L25-31.5C18-29 14-35 9.2-32Z"
            fill={pack}
            stroke="none"
          />
        </Box>
      </g>
    );
  }

  const s = Math.sin(stride) * 3;
  const step = Math.min(5, slope * 4);
  return (
    <g {...limbs}>
      <path d={`M0-10L${n(-2.2 - s * 0.3)} -5L${n(-4.4 - s * 0.6)} 0`} strokeWidth={leg} />
      <path
        d={`M0-10L${n(4.2 + s * 0.2)} ${n(-6.6 - step * 0.5)}L${n(4.6 + s * 0.6)} ${n(-step)}`}
        strokeWidth={leg}
      />
      <path d="M0-10L2.6-18" strokeWidth={torso} />
      <rect
        x="-5.4"
        y="-19.5"
        width="5.6"
        height="9.4"
        rx="2"
        transform="rotate(17 -2 -15)"
        fill={pack}
        stroke="none"
      />
      <path
        d={`M2.6-17L7-13.5M7.4-15.5L${n(9.6 + s * 0.5)} ${n(-Math.min(7, slope * 8))}`}
        strokeWidth={arm}
      />
      <circle cx="4.2" cy="-22.6" r="3.1" fill={ink} stroke="none" />
    </g>
  );
};
