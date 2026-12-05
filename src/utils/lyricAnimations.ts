import { FullLyricAnimationStyle, MiniLyricAnimationStyle } from '../types/music';

export interface MiniLyricAnimationOption {
  id: MiniLyricAnimationStyle;
  label: string;
  desc: string;
  enterClass: string;
  exitClass: string;
}

export interface FullLyricAnimationOption {
  id: FullLyricAnimationStyle;
  label: string;
  desc: string;
}

export const MINI_LYRIC_ANIMATIONS: MiniLyricAnimationOption[] = [
  {
    id: 'slide_up',
    label: 'Slide Up Fade',
    desc: 'Mengalir halus naik dari bawah',
    enterClass: 'animate-mini-slide-in',
    exitClass: 'animate-mini-slide-out',
  },
  {
    id: 'blur_dissolve',
    label: 'Soft Focus Dissolve',
    desc: 'Fokus tajam perlahan dari buram lembut',
    enterClass: 'animate-mini-blur-in',
    exitClass: 'animate-mini-blur-out',
  },
  {
    id: 'spring_pop',
    label: 'Elastic Pop',
    desc: 'Pantulan pegas ringan saat berganti',
    enterClass: 'animate-mini-spring-in',
    exitClass: 'animate-mini-spring-out',
  },
  {
    id: 'type_reveal',
    label: 'Curtain Wipe',
    desc: 'Tersingkap halus dari kiri ke kanan',
    enterClass: 'animate-mini-wipe-in',
    exitClass: 'animate-mini-fade-out',
  },
  {
    id: 'zoom_drift',
    label: 'Cinema Zoom',
    desc: 'Mendekat perlahan dari kedalaman layar',
    enterClass: 'animate-mini-zoom-in',
    exitClass: 'animate-mini-zoom-out',
  },
  {
    id: 'fade',
    label: 'Clean Crossfade',
    desc: 'Transisi memudar tenang di tempat',
    enterClass: 'animate-mini-fade-in',
    exitClass: 'animate-mini-fade-out',
  },
];

export const FULL_LYRIC_ANIMATIONS: FullLyricAnimationOption[] = [
  {
    id: 'kinetic_scale',
    label: 'Kinetic Scale',
    desc: 'Membesar tegas ke depan saat aktif',
  },
  {
    id: 'float_lift',
    label: 'Float Lift',
    desc: 'Terangkat mengambang ke kanan atas',
  },
  {
    id: 'cascade_glide',
    label: 'Cascade Wave',
    desc: 'Meluncur masuk horizontal berirama',
  },
  {
    id: 'elastic_bounce',
    label: 'Spring Bounce',
    desc: 'Pantulan elastis ekspresif tiap baris',
  },
  {
    id: 'spotlight_glow',
    label: 'Spotlight Focus',
    desc: 'Sorotan kontras cahaya pada baris aktif',
  },
  {
    id: 'minimal_fade',
    label: 'Minimal Clean',
    desc: 'Pergantian opasitas halus tanpa gerak',
  },
];

export function getMiniLyricAnimClasses(style: MiniLyricAnimationStyle = 'slide_up') {
  return (
    MINI_LYRIC_ANIMATIONS.find((m) => m.id === style) || MINI_LYRIC_ANIMATIONS[0]
  );
}

/**
 * Returns GPU-composited transform + opacity + transition classes ONLY (zero layout reflow)
 */
export function getFullLyricRowMotionClasses(
  style: FullLyricAnimationStyle = 'kinetic_scale',
  isActive: boolean,
  isPast: boolean,
  inactiveHoverOpacity: string = 'hover:opacity-75'
): string {
  const pastOp = isPast ? 'opacity-[0.38]' : 'opacity-[0.46]';

  switch (style) {
    case 'float_lift':
      return `will-change-transform transition-[transform,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isActive
          ? 'translate-x-2 -translate-y-0.5 scale-[1.02] opacity-100'
          : `translate-x-0 translate-y-0 scale-[0.9] ${pastOp} ${inactiveHoverOpacity}`
      }`;
    case 'cascade_glide':
      return `will-change-transform transition-[transform,opacity] duration-450 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isActive
          ? 'translate-x-3 scale-100 opacity-100'
          : isPast
          ? '-translate-x-1 scale-[0.88] opacity-[0.34] hover:opacity-75'
          : `translate-x-0 scale-[0.88] opacity-[0.42] ${inactiveHoverOpacity}`
      }`;
    case 'elastic_bounce':
      return `will-change-transform transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        isActive
          ? 'scale-[1.04] opacity-100'
          : `scale-[0.85] ${pastOp} ${inactiveHoverOpacity}`
      }`;
    case 'spotlight_glow':
      return `will-change-transform transition-[transform,opacity] duration-350 ease-out ${
        isActive
          ? 'scale-100 opacity-100'
          : isPast
          ? 'scale-[0.98] opacity-[0.26] hover:opacity-70'
          : 'scale-[0.98] opacity-[0.3] hover:opacity-75'
      }`;
    case 'minimal_fade':
      return `transition-opacity duration-300 ease-out ${
        isActive
          ? 'opacity-100'
          : isPast
          ? 'opacity-[0.35] hover:opacity-75'
          : 'opacity-[0.45] hover:opacity-80'
      }`;
    case 'kinetic_scale':
    default:
      return `will-change-transform transition-[transform,opacity] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isActive
          ? 'scale-100 opacity-100'
          : `scale-[0.86] ${pastOp} ${inactiveHoverOpacity}`
      }`;
  }
}
