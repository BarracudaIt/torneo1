import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { randomInt } from '../../shared/schema'
import { ArrowRightIcon, DieIcon } from './Icons'

type JingleGateProps = {
  jingles: string[]
  onDone: () => void
}

const VIDEO_PATTERN = /\.(mp4|m4v|webm|mov)(?:[?#].*)?$/i

/**
 * Plays one random jingle (.mp3 or .mp4) when a new tournament day starts.
 * The media starts from the click that opened it; if the browser blocks
 * playback, a tap button starts it. Skipping or the end of the media opens
 * the draw modal.
 */
export function JingleGate({ jingles, onDone }: JingleGateProps) {
  const [src] = useState(() =>
    jingles.length > 0 ? jingles[randomInt(jingles.length)]! : '',
  )
  const isVideo = VIDEO_PATTERN.test(src)
  const [blocked, setBlocked] = useState(false)
  const [failed, setFailed] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const skipRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    onDoneRef.current()
  }, [])

  // Start playback as soon as the overlay mounts.
  useEffect(() => {
    if (!src) {
      finish()
      return
    }
    const node = isVideo ? videoRef.current : audioRef.current
    if (!node) return
    node.volume = 0.9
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
        finish()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [finish])

  function handleMediaError() {
    setFailed(true)
    setBlocked(false)
    window.setTimeout(finish, 1100)
  }

  function retryPlay() {
    const node = isVideo ? videoRef.current : audioRef.current
    if (!node) return
    try {
      const attempt = node.play()
      if (attempt) {
        attempt
          .then(() => setBlocked(false))
          .catch(() => setBlocked(true))
      }
    } catch {
      setBlocked(true)
    }
  }

  if (!src) return null

  const fileName = decodeURIComponent(src.split('/').pop() ?? 'jingle')
  const statusTitle = failed
    ? 'Jingle non disponibile, si parte comunque'
    : blocked
      ? 'Tocca per far partire il jingle'
      : 'Si parte!'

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
              onEnded={finish}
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
              onEnded={finish}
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
                onClick={retryPlay}
              >
                Avvia jingle
              </button>
            )}
            <button
              ref={skipRef}
              type="button"
              className="btn btn-line jingle-skip"
              onClick={finish}
            >
              {failed ? 'Continuo…' : 'Salta jingle'}
              <ArrowRightIcon size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
