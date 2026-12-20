import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { randomInt } from '../../shared/schema'
import {
  ArrowRightIcon,
  DieIcon,
  PauseIcon,
  PlayIcon,
  VolumeIcon,
  VolumeMuteIcon,
} from './Icons'

type JingleGateProps = {
  jingles: string[]
  /** `true` when the user clicked or pressed a key: the roll can start at once. */
  onDone: (autoStart: boolean) => void
}

const VIDEO_PATTERN = /\.(mp4|m4v|webm|mov)(?:[?#].*)?$/i
const DEFAULT_VOLUME = 0.9

/**
 * Plays one random jingle (.mp3 or .mp4) when a new tournament day starts.
 * The media starts from the click that opened it; if the browser blocks
 * playback, a tap button starts it. Play/pause and volume controls stay
 * available for the whole jingle. Skipping or the end of the media opens
 * the draw modal; after a natural end the modal waits for a click before
 * rolling so the browser lets it open the game tab automatically.
 */
export function JingleGate({ jingles, onDone }: JingleGateProps) {
  const [src] = useState(() =>
    jingles.length > 0 ? jingles[randomInt(jingles.length)]! : '',
  )
  const isVideo = VIDEO_PATTERN.test(src)
  const [blocked, setBlocked] = useState(false)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(DEFAULT_VOLUME)
  const [muted, setMuted] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const skipRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const finish = useCallback((autoStart: boolean) => {
    if (doneRef.current) return
    doneRef.current = true
    onDoneRef.current(autoStart)
  }, [])

  // Start playback as soon as the overlay mounts.
  useEffect(() => {
    if (!src) {
      finish(false)
      return
    }
    const node = isVideo ? videoRef.current : audioRef.current
    if (!node) return
    node.volume = DEFAULT_VOLUME
    let cancelled = false
    try {
      const attempt = node.play()
      if (attempt) {
        attempt
          .then(() => {
            if (!cancelled) setBlocked(false)
          })
          .catch(() => {
            if (cancelled) return
            if (!node.error) setBlocked(true)
          })
      }
    } catch {
      setBlocked(true)
    }
    return () => {
      cancelled = true
    }
  }, [finish, isVideo, src])

  // Lock scrolling, focus the skip button, close on Escape.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => skipRef.current?.focus(), 60)
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        finish(true)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [finish])

  function mediaNode(): HTMLAudioElement | HTMLVideoElement | null {
    return isVideo ? videoRef.current : audioRef.current
  }

  function handleMediaError() {
    setFailed(true)
    setBlocked(false)
    setPlaying(false)
    window.setTimeout(() => finish(false), 1100)
  }

  function play() {
    const node = mediaNode()
    if (!node) return
    try {
      const attempt = node.play()
      if (attempt) {
        attempt
          .then(() => setBlocked(false))
          .catch(() => {
            if (!node.error) setBlocked(true)
          })
      }
    } catch {
      setBlocked(true)
    }
  }

  function togglePlay() {
    const node = mediaNode()
    if (!node) return
    if (node.paused) play()
    else node.pause()
  }

  function toggleMute() {
    const node = mediaNode()
    if (!node) return
    if (muted || volume === 0) {
      const restored = volume === 0 ? 0.6 : volume
      node.volume = restored
      node.muted = false
      setVolume(restored)
      setMuted(false)
    } else {
      node.muted = true
      setMuted(true)
    }
  }

  function handleVolumeChange(next: number) {
    const value = Math.min(1, Math.max(0, next))
    const node = mediaNode()
    setVolume(value)
    setMuted(value === 0)
    if (node) {
      node.volume = value
      node.muted = value === 0
    }
  }

  if (!src) return null

  const fileName = decodeURIComponent(src.split('/').pop() ?? 'jingle')
  const effectiveVolume = muted ? 0 : volume
  const volumePercent = Math.round(effectiveVolume * 100)
  const statusTitle = failed
    ? 'Jingle non disponibile, si parte comunque'
    : blocked
      ? 'Tocca per far partire il jingle'
      : playing
        ? 'Si parte!'
        : 'In pausa'

  return (
    <div
      className="jingle-root"
      role="dialog"
      aria-modal="true"
      aria-label="Jingle del torneo"
    >
      <div className="modal-backdrop" aria-hidden="true" />
      <div
        className={`jingle-card${isVideo ? ' is-video' : ' is-audio'}${blocked ? ' is-blocked' : ''}`}
      >
        {isVideo ? (
          <div className="jingle-video-wrap">
            <video
              ref={videoRef}
              className="jingle-video"
              src={src}
              autoPlay
              playsInline
              preload="auto"
              onClick={togglePlay}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false)
                finish(false)
              }}
              onError={handleMediaError}
            />
          </div>
        ) : (
          <div className="jingle-audio-stage">
            <span className="jingle-spark jingle-spark--one" aria-hidden="true">
              ✦
            </span>
            <span className="jingle-spark jingle-spark--two" aria-hidden="true">
              ✦
            </span>
            <div className="jingle-disc" aria-hidden="true">
              <span className="jingle-disc__ring" />
              <span className="jingle-disc__die">
                <DieIcon size={58} />
              </span>
            </div>
            <div className="jingle-eq" aria-hidden="true">
              {Array.from({ length: 11 }, (_, index) => (
                <span
                  key={index}
                  style={{ '--i': index } as CSSProperties}
                />
              ))}
            </div>
            <p className="jingle-audio-stage__call" aria-hidden="true">
              Torneo in partenza
            </p>
            <audio
              ref={audioRef}
              src={src}
              autoPlay
              preload="auto"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false)
                finish(false)
              }}
              onError={handleMediaError}
            />
          </div>
        )}

        <div className="jingle-card__bar">
          <div className="jingle-card__title">
            <span className="jingle-card__eyebrow">
              <span
                className={`live-dot${failed ? '' : ' is-pulsing'}`}
                aria-hidden="true"
              />
              Jingle del torneo
            </span>
            <strong>{statusTitle}</strong>
            <small>{fileName}</small>
          </div>
          <div className="jingle-card__actions">
            {blocked && !failed && (
              <button
                type="button"
                className="btn btn-dark"
                onClick={play}
              >
                Avvia jingle
              </button>
            )}
            <button
              ref={skipRef}
              type="button"
              className="btn btn-line jingle-skip"
              onClick={() => finish(true)}
            >
              {failed ? 'Continuo…' : 'Salta jingle'}
              <ArrowRightIcon size={17} aria-hidden="true" />
            </button>
          </div>

          <div
            className="jingle-controls"
            role="group"
            aria-label="Controlli di riproduzione del jingle"
          >
            <button
              type="button"
              className="jingle-control jingle-control--play"
              onClick={togglePlay}
              aria-label={playing ? 'Metti in pausa il jingle' : 'Riproduci il jingle'}
              title={playing ? 'Pausa' : 'Riproduci'}
            >
              {playing ? (
                <PauseIcon size={18} aria-hidden="true" />
              ) : (
                <PlayIcon size={18} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="jingle-control"
              onClick={toggleMute}
              aria-label={
                muted ? 'Riattiva l’audio del jingle' : 'Silenzia il jingle'
              }
              title={muted ? 'Riattiva audio' : 'Silenzia'}
            >
              {muted || volume === 0 ? (
                <VolumeMuteIcon size={18} aria-hidden="true" />
              ) : (
                <VolumeIcon size={18} aria-hidden="true" />
              )}
            </button>
            <input
              className="jingle-volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={effectiveVolume}
              onChange={(event) =>
                handleVolumeChange(Number(event.currentTarget.value))
              }
              aria-label="Volume del jingle"
              aria-valuetext={`${volumePercent}%`}
              style={{ '--fill': `${volumePercent}%` } as CSSProperties}
            />
            <span className="jingle-volume__value" aria-hidden="true">
              {volumePercent}%
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
