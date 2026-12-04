import React from 'react';

interface CircularDownloadProgressProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  showText?: boolean;
}

export const CircularDownloadProgress: React.FC<CircularDownloadProgressProps> = ({
  progress,
  size = 22,
  strokeWidth = 2,
  className = '',
  showText = true,
}) => {
  const safeProgress = Math.min(100, Math.max(0, Math.round(progress)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (safeProgress / 100) * circumference;

  return (
    <div
      className={`relative flex items-center justify-center flex-shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      title={`Mengunduh: ${safeProgress}%`}
    >
      <svg
        width={size}
        height={size}
        className="-rotate-90 transform"
        viewBox={`0 0 ${size} ${size}`}
      >
        {/* Track circle (subtle monochrome white 20%) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255, 255, 255, 0.2)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Active progress arc (pure white 100%) */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#FFFFFF"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          className="transition-[stroke-dashoffset] duration-200"
        />
      </svg>
      {/* Centered number in pure white */}
      {showText && size >= 20 && (
        <span
          className="absolute inset-0 flex items-center justify-center font-bold text-white tabular-nums tracking-tighter leading-none"
          style={{ fontSize: size <= 24 ? '7.5px' : '9px' }}
        >
          {safeProgress}
        </span>
      )}
    </div>
  );
};
