import type { CSSProperties } from 'react'

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

export function PipFace({ value }: { value: number }) {
  const active = new Set(PIPS[value] ?? PIPS[1])
  return (
    <span className="pip-grid" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <i key={index} className={active.has(index) ? 'pip is-on' : 'pip'} />
      ))}
    </span>
  )
}

export type DiceRest = { x: number; y: number }

/** Final cube rotations that show each face toward the viewer. */
export const DICE_REST: Record<number, DiceRest> = {
  1: { x: -20, y: 24 },
  2: { x: -70, y: 24 },
  3: { x: -20, y: -66 },
  4: { x: -20, y: 114 },
  5: { x: 70, y: 24 },
  6: { x: -20, y: 204 },
}

type DiceCubeProps = {
  face?: number
  rolling?: boolean
  size?: number | string
  className?: string
  spinKey?: number
}

export function DiceCube({
  face = 1,
  rolling = false,
  size = 132,
  className = '',
  spinKey = 0,
}: DiceCubeProps) {
  const rest = DICE_REST[face] ?? DICE_REST[1]!
  const style = {
    '--die-size': typeof size === 'number' ? `${size}px` : size,
    '--rx': `${rest.x}deg`,
    '--ry': `${rest.y}deg`,
  } as CSSProperties

  return (
    <div className={`die-scene ${className}`.trim()} style={style} aria-hidden="true">
      <div
        key={rolling ? `spin-${spinKey}` : 'rest'}
        className={`die-cube${rolling ? ' is-rolling' : ''}`}
      >
        <div className="die-face die-face--front">
          <PipFace value={1} />
        </div>
        <div className="die-face die-face--back">
          <PipFace value={6} />
        </div>
        <div className="die-face die-face--right">
          <PipFace value={3} />
        </div>
        <div className="die-face die-face--left">
          <PipFace value={4} />
        </div>
        <div className="die-face die-face--top">
          <PipFace value={2} />
        </div>
        <div className="die-face die-face--bottom">
          <PipFace value={5} />
        </div>
      </div>
    </div>
  )
}
