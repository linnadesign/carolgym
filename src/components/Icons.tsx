import React from 'react';

export const BrandFlowerIcon: React.FC<{ className?: string }> = ({ className = 'h-6 w-6' }) => (
  <svg viewBox="0 0 40 40" className={className} fill="none">
    <circle cx="20" cy="11" r="6" fill="#D9FB5F" />
    <circle cx="29" cy="18" r="6" fill="#FF66A9" />
    <circle cx="25.5" cy="28" r="6" fill="#FE8616" />
    <circle cx="14.5" cy="28" r="6" fill="#7B46F8" />
    <circle cx="11" cy="18" r="6" fill="#D9FB5F" />
    <circle cx="20" cy="20" r="4.5" fill="#161618" />
  </svg>
);

export const HomeNavIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <circle
      cx="14"
      cy="7.5"
      r="4"
      fill={active ? '#D9FB5F' : 'none'}
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
    />
    <circle
      cx="20.5"
      cy="14"
      r="4"
      fill={active ? '#FF66A9' : 'none'}
      stroke={active ? '#FF66A9' : 'currentColor'}
      strokeWidth="2"
    />
    <circle
      cx="14"
      cy="20.5"
      r="4"
      fill={active ? '#FE8616' : 'none'}
      stroke={active ? '#FE8616' : 'currentColor'}
      strokeWidth="2"
    />
    <circle
      cx="7.5"
      cy="14"
      r="4"
      fill={active ? '#7B46F8' : 'none'}
      stroke={active ? '#7B46F8' : 'currentColor'}
      strokeWidth="2"
    />
    <circle cx="14" cy="14" r="2.2" fill={active ? '#161618' : 'currentColor'} />
  </svg>
);

export const GymNavIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <rect
      x="3"
      y="10"
      width="3.5"
      height="8"
      rx="1.75"
      fill={active ? '#D9FB5F' : 'none'}
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
    />
    <rect
      x="7.5"
      y="7"
      width="4"
      height="14"
      rx="2"
      fill={active ? '#D9FB5F' : 'none'}
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
    />
    <rect
      x="16.5"
      y="7"
      width="4"
      height="14"
      rx="2"
      fill={active ? '#D9FB5F' : 'none'}
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
    />
    <rect
      x="21.5"
      y="10"
      width="3.5"
      height="8"
      rx="1.75"
      fill={active ? '#D9FB5F' : 'none'}
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
    />
    <line
      x1="11.5"
      y1="14"
      x2="16.5"
      y2="14"
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  </svg>
);

export const RunningNavIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <path
      d="M4.5 18.5C4.5 15.5 6.8 14 8.5 12.2L10.4 9.5C10.9 8.8 12 9 12.3 9.8C12.9 11.4 14.3 12.2 16 12.2C17.4 12.2 18.4 11.8 19.3 12.7L22.5 15.4C23.5 16.2 24 17.2 24 18.4C24 19.6 23.1 20.5 21.8 20.5H6.5C5.4 20.5 4.5 19.6 4.5 18.5Z"
      fill={active ? '#FE8616' : 'none'}
      stroke={active ? '#FE8616' : 'currentColor'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M3 10.5H7.2M2.5 13.5H5.5"
      stroke={active ? '#D9FB5F' : 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="7"
      y1="17.8"
      x2="21.5"
      y2="17.8"
      stroke={active ? '#161618' : 'currentColor'}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeOpacity={active ? 0.65 : 0.45}
    />
  </svg>
);

export const WeightNavIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <rect
      x="4"
      y="4.5"
      width="20"
      height="19"
      rx="6"
      fill={active ? '#FF66A9' : 'none'}
      stroke={active ? '#FF66A9' : 'currentColor'}
      strokeWidth="2"
    />
    <path
      d="M9.5 13.5A4.8 4.8 0 0 1 18.5 13.5"
      stroke={active ? '#161618' : 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <line
      x1="14"
      y1="13.5"
      x2="16.5"
      y2="10.2"
      stroke={active ? '#161618' : 'currentColor'}
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="14" cy="13.5" r="1.4" fill={active ? '#161618' : 'currentColor'} />
    <line
      x1="10"
      y1="18.8"
      x2="18"
      y2="18.8"
      stroke={active ? '#161618' : 'currentColor'}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeOpacity="0.5"
    />
  </svg>
);

export const PeriodNavIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active,
  className = 'h-6 w-6',
}) => (
  <svg viewBox="0 0 28 28" className={className} fill="none">
    <path
      d="M14 4.2C14 4.2 6.8 12.1 6.8 17.2C6.8 21.3 10 24.2 14 24.2C18 24.2 21.2 21.3 21.2 17.2C21.2 12.1 14 4.2 14 4.2Z"
      fill={active ? '#FF3B6B' : 'none'}
      stroke={active ? '#FF3B6B' : 'currentColor'}
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
    <path
      d="M11 17.2C11 19 12.2 20.3 13.8 20.6"
      stroke={active ? '#FFFFFF' : 'currentColor'}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeOpacity={active ? 0.9 : 0.6}
    />
  </svg>
);

export const DropletBadgeIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 13,
  color = '#E11D48',
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" className="inline-block shrink-0">
    <path
      d="M12 3C12 3 6 10.1 6 14.5C6 18 8.7 21 12 21C15.3 21 18 18 18 14.5C18 10.1 12 3 12 3Z"
      fill={color}
      stroke={color}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M9.6 14.8C9.6 16.2 10.5 17.2 11.7 17.5"
      stroke="#FFFFFF"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeOpacity="0.85"
    />
  </svg>
);

export const TrophyIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 15,
  color = '#161618',
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" className="inline-block shrink-0">
    <path
      d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
      fill={color}
      fillOpacity="0.22"
      stroke={color}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M7 6H4.5a1.5 1.5 0 0 0 0 3H7M17 6h2.5a1.5 1.5 0 0 1 0 3H17"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path d="M12 14v4M8.5 20h7" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const SparkIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 14,
  color = '#161618',
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={color} className="inline-block shrink-0">
    <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
  </svg>
);

export const TimerIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 15,
  color = '#D9FB5F',
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" className="inline-block shrink-0">
    <circle cx="12" cy="13.5" r="7.5" stroke={color} strokeWidth="2.2" />
    <path d="M12 13.5V9.5M9.5 3h5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const CameraPhotoIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = 'currentColor',
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" className="inline-block shrink-0">
    <rect x="3" y="6" width="18" height="14" rx="4" stroke={color} strokeWidth="2.1" />
    <circle cx="12" cy="13" r="3.2" stroke={color} strokeWidth="2.1" />
    <path d="M8.5 6L10 3.8h4L15.5 6" stroke={color} strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

export const PlusFabIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#161618" strokeWidth="2.9" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
