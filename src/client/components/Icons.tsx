import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 20, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

export function DieIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <rect
        x="3.25"
        y="3.25"
        width="17.5"
        height="17.5"
        rx="4.5"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="8.4" cy="8.4" r="1.35" fill="currentColor" />
      <circle cx="15.6" cy="8.4" r="1.35" fill="currentColor" />
      <circle cx="12" cy="12" r="1.35" fill="currentColor" />
      <circle cx="8.4" cy="15.6" r="1.35" fill="currentColor" />
      <circle cx="15.6" cy="15.6" r="1.35" fill="currentColor" />
    </svg>
  )
}

export function CrownIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M3.5 8.5 7.6 12l4.4-6 4.4 6 4.1-3.5-1.7 9.2a1.5 1.5 0 0 1-1.5 1.3H6.7a1.5 1.5 0 0 1-1.5-1.3L3.5 8.5Z" />
      <path d="M7.2 21h9.6" />
    </Base>
  )
}

export function ArrowRightIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </Base>
  )
}

export function ArrowDownIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 4v15" />
      <path d="m6 13 6 6 6-6" />
    </Base>
  )
}

export function SparkleIcon({ size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M12 1.8c.55 5.6 4.6 9.65 10.2 10.2-5.6.55-9.65 4.6-10.2 10.2C11.45 16.6 7.4 12.55 1.8 12 7.4 11.45 11.45 7.4 12 1.8Z" />
    </svg>
  )
}

export function SlidersIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M4 7h9" />
      <path d="M17 7h3" />
      <circle cx="15" cy="7" r="2.2" />
      <path d="M4 17h3" />
      <path d="M11 17h9" />
      <circle cx="9" cy="17" r="2.2" />
      <path d="M4 12h16" opacity="0" />
    </Base>
  )
}

export function CloseIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </Base>
  )
}

export function CheckIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Base>
  )
}

export function RefreshIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M20 11a8 8 0 1 0-2.35 5.65" />
      <path d="M20 4v7h-7" />
    </Base>
  )
}

export function ChevronDownIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="m6 9 6 6 6-6" />
    </Base>
  )
}

export function PlusIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Base>
  )
}

export function MinusIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M5 12h14" />
    </Base>
  )
}

export function TrashIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M4 7h16" />
      <path d="M9 7V4.8h6V7" />
      <path d="m6.5 7 .8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </Base>
  )
}

export function ArrowUpIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </Base>
  )
}

export function ArrowDownSmallIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </Base>
  )
}

export function ExternalIcon({ size = 16, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
    </Base>
  )
}

export function EyeIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Base>
  )
}

export function EyeOffIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M3 3l18 18" />
      <path d="M10.6 6A10.8 10.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.6" />
      <path d="M6.2 7.7A17 17 0 0 0 2.5 12S6 18.5 12 18.5a10 10 0 0 0 4.3-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </Base>
  )
}

export function HistoryIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.5 4.5v4.5H8" />
      <path d="M12 7.5V12l3 1.8" />
    </Base>
  )
}

export function UsersIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 20c.6-3.6 3.4-5.6 7-5.6s6.4 2 7 5.6" />
    </Base>
  )
}

export function GamepadIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M7.2 8h9.6a4.5 4.5 0 0 1 4.4 5.5l-.7 3.3a2.2 2.2 0 0 1-3.9.9L15.2 16H8.8l-1.4 1.7a2.2 2.2 0 0 1-3.9-.9l-.7-3.3A4.5 4.5 0 0 1 7.2 8Z" />
      <path d="M8 11v3" />
      <path d="M6.5 12.5h3" />
      <circle cx="15.5" cy="11.6" r=".9" fill="currentColor" stroke="none" />
      <circle cx="17.4" cy="13.6" r=".9" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function ShieldIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 3 5 6v5.2c0 4.2 2.8 7.7 7 9.8 4.2-2.1 7-5.6 7-9.8V6l-7-3Z" />
      <path d="m9 12 2.2 2.2L15.3 10" />
    </Base>
  )
}

export function WarningIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 3.8 2.8 19.5h18.4L12 3.8Z" />
      <path d="M12 9.5v4.2" />
      <circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function StarBurst({ size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="m12 1.7 2.35 6.1 6.5.3-5.05 4.1 1.7 6.3L12 14.9l-5.5 3.6 1.7-6.3L3.15 8.1l6.5-.3L12 1.7Z" />
    </svg>
  )
}

export function SunIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2" />
      <path d="M12 19.3v2.2" />
      <path d="M4.2 4.2l1.6 1.6" />
      <path d="M18.2 18.2l1.6 1.6" />
      <path d="M2.5 12h2.2" />
      <path d="M19.3 12h2.2" />
      <path d="M4.2 19.8l1.6-1.6" />
      <path d="M18.2 5.8l1.6-1.6" />
    </Base>
  )
}

export function MoonIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7Z" />
    </Base>
  )
}

export function PaletteIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M12 3a9 9 0 1 0 0 18h1.4a2.3 2.3 0 0 0 1.7-3.8 2.1 2.1 0 0 1 1.6-3.5H19a2 2 0 0 0 2-2A8.7 8.7 0 0 0 12 3Z" />
      <circle cx="7.6" cy="11.4" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10.2" cy="7.6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="7.8" r="1.1" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function PlayIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M7.5 4.8v14.4L19.5 12 7.5 4.8Z" fill="currentColor" />
    </Base>
  )
}

export function PauseIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <rect x="6.5" y="4.8" width="3.8" height="14.4" rx="1" fill="currentColor" />
      <rect x="13.7" y="4.8" width="3.8" height="14.4" rx="1" fill="currentColor" />
    </Base>
  )
}

export function VolumeIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M4 9.5v5h3.4l4.6 3.8V5.7L7.4 9.5H4Z" />
      <path d="M15.5 9a4.3 4.3 0 0 1 0 6" />
      <path d="M18.2 6.5a8 8 0 0 1 0 11" />
    </Base>
  )
}

export function VolumeMuteIcon({ size = 20, ...props }: IconProps) {
  return (
    <Base size={size} {...props}>
      <path d="M4 9.5v5h3.4l4.6 3.8V5.7L7.4 9.5H4Z" />
      <path d="m16 9.5 5 5" />
      <path d="m21 9.5-5 5" />
    </Base>
  )
}
