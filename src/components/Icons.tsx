import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={3} {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 6.5h17" />
      <path d="M8.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h4.4a1.3 1.3 0 0 1 1.3 1.3v1.7" />
      <path d="M6 6.5l.9 12.2a2 2 0 0 0 2 1.8h6.2a2 2 0 0 0 2-1.8L18 6.5" />
      <path d="M10.3 10.6v6M13.7 10.6v6" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={2.4} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={2.4} {...props}>
      <path d="M5 12h14" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Windows caption glyphs                                              */
/* ------------------------------------------------------------------ */
/**
 * Real Windows caption buttons use hairline, pixel-aligned glyphs on a 10×10
 * grid. They are drawn separately from the 24×24 icon set so they stay crisp
 * at 10px and read like the native title bar instead of a rounded app icon.
 */
const captionGlyph = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1,
  viewBox: '0 0 10 10',
  'aria-hidden': true,
} as const;

export function WindowMinimizeIcon(props: IconProps) {
  return (
    <svg {...captionGlyph} {...props}>
      <path d="M1.5 5.5h7" />
    </svg>
  );
}

export function WindowMaximizeIcon(props: IconProps) {
  return (
    <svg {...captionGlyph} {...props}>
      <rect x="1.5" y="1.5" width="7" height="7" rx="0.5" />
    </svg>
  );
}

export function WindowRestoreIcon(props: IconProps) {
  return (
    <svg {...captionGlyph} {...props}>
      <path d="M3.2 2.8V1.5h5.3v5.3H7.2" />
      <rect x="1.5" y="3.8" width="4.7" height="4.7" rx="0.5" />
    </svg>
  );
}

export function WindowCloseIcon(props: IconProps) {
  return (
    <svg {...captionGlyph} {...props}>
      <path d="M1.8 1.8l6.4 6.4M8.2 1.8l-6.4 6.4" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M20 14.4A8.3 8.3 0 0 1 9.6 4a8.6 8.6 0 1 0 10.4 10.4Z" />
    </svg>
  );
}

export function MonitorIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2.8" y="4" width="18.4" height="12.5" rx="2.2" />
      <path d="M9 20.2h6M12 16.5v3.7" />
    </svg>
  );
}

export function GripIcon(props: IconProps) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" />
    </svg>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.2 13.7 8.6 19 10.3l-5.3 1.7L12 17.4l-1.7-5.4L5 10.3l5.3-1.7L12 3.2Z" />
      <path d="M18.4 15.6l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
    </svg>
  );
}

export function InboxIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.2 13.4 5.6 5.9A2.2 2.2 0 0 1 7.7 4.3h8.6a2.2 2.2 0 0 1 2.1 1.6l2.4 7.5" />
      <path d="M3.2 13.4h4.3l1.2 2.4h6.6l1.2-2.4h4.3v4.1a2.2 2.2 0 0 1-2.2 2.2H5.4a2.2 2.2 0 0 1-2.2-2.2v-4.1Z" />
    </svg>
  );
}
