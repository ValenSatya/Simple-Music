import type { TargetAndTransition, Transition } from 'motion/react';
import { FullLyricAnimationStyle, MiniLyricAnimationStyle } from '../types/music';

export interface MiniLyricAnimationOption {
  id: MiniLyricAnimationStyle;
  label: string;
  desc: string;
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
  transition: Transition;
}

export interface FullLyricAnimationOption {
  id: FullLyricAnimationStyle;
  label: string;
  desc: string;
}

export const MINI_LYRIC_ANIMATIONS: MiniLyricAnimationOption[] = [
  {
    id: 'slide_up',
    label: 'Fluid Slide',
    desc: 'Mengalir halus naik dengan fisika pegas',
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -14 },
    transition: { type: 'spring', stiffness: 300, damping: 28, mass: 0.8 },
  },
  {
    id: 'blur_dissolve',
    label: 'Soft Focus Dissolve',
    desc: 'Fokus lembut dari buram menjadi tajam',
    initial: { opacity: 0, y: 6, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -6, filter: 'blur(6px)' },
    transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'spring_pop',
    label: 'Elastic Spring',
    desc: 'Pantulan elastis natural saat berganti',
    initial: { opacity: 0, y: 10, scale: 0.9 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, scale: 0.92 },
    transition: { type: 'spring', stiffness: 420, damping: 20, mass: 0.7 },
  },
  {
    id: 'type_reveal',
    label: 'Curtain Reveal',
    desc: 'Tersingkap halus dari kiri ke kanan',
    initial: { opacity: 0.15, x: -6, clipPath: 'inset(0 100% 0 0)' },
    animate: { opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' },
    exit: { opacity: 0, x: 6 },
    transition: { duration: 0.44, ease: [0.22, 1, 0.36, 1] },
  },
  {
    id: 'zoom_drift',
    label: 'Cinema Zoom',
    desc: 'Mendekat halus dari kedalaman layar',
    initial: { opacity: 0, scale: 0.86 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.08 },
    transition: { type: 'spring', stiffness: 280, damping: 26 },
  },
  {
    id: 'fade',
    label: 'Clean Crossfade',
    desc: 'Transisi memudar tenang di tempat',
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.34, ease: 'easeInOut' },
  },
];

export const FULL_LYRIC_ANIMATIONS: FullLyricAnimationOption[] = [
  {
    id: 'kinetic_scale',
    label: 'Kinetic Scale',
    desc: 'Membesar pegas ke depan saat baris aktif',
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

export function getMiniLyricMotionPreset(style: MiniLyricAnimationStyle = 'slide_up'): MiniLyricAnimationOption {
  return MINI_LYRIC_ANIMATIONS.find((m) => m.id === style) || MINI_LYRIC_ANIMATIONS[0];
}

export function getFullLyricMotionProps(
  style: FullLyricAnimationStyle = 'kinetic_scale',
  isActive: boolean,
  isPast: boolean,
  inactiveOpacity: number = 0.44
): { animate: TargetAndTransition; transition: Transition } {
  const restOpacity = isPast ? Math.max(0.24, inactiveOpacity - 0.08) : inactiveOpacity;

  switch (style) {
    case 'float_lift':
      return {
        animate: {
          scale: isActive ? 1.02 : 0.9,
          x: isActive ? 10 : 0,
          y: isActive ? -2 : 0,
          opacity: isActive ? 1 : restOpacity,
        },
        transition: { type: 'spring', stiffness: 230, damping: 24, mass: 0.85 },
      };
    case 'cascade_glide':
      return {
        animate: {
          scale: isActive ? 1 : 0.88,
          x: isActive ? 14 : isPast ? -4 : 0,
          opacity: isActive ? 1 : restOpacity,
        },
        transition: { type: 'spring', stiffness: 250, damping: 25, mass: 0.8 },
      };
    case 'elastic_bounce':
      return {
        animate: {
          scale: isActive ? 1.04 : 0.86,
          x: 0,
          y: 0,
          opacity: isActive ? 1 : restOpacity,
        },
        transition: { type: 'spring', stiffness: 360, damping: 17, mass: 0.7 },
      };
    case 'spotlight_glow':
      return {
        animate: {
          scale: isActive ? 1 : 0.97,
          x: 0,
          y: 0,
          opacity: isActive ? 1 : isPast ? 0.22 : 0.28,
        },
        transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
      };
    case 'minimal_fade':
      return {
        animate: {
          scale: 1,
          x: 0,
          y: 0,
          opacity: isActive ? 1 : restOpacity,
        },
        transition: { duration: 0.32, ease: 'easeOut' },
      };
    case 'kinetic_scale':
    default:
      return {
        animate: {
          scale: isActive ? 1 : 0.86,
          x: 0,
          y: 0,
          opacity: isActive ? 1 : restOpacity,
        },
        transition: { type: 'spring', stiffness: 260, damping: 25, mass: 0.8 },
      };
  }
}
