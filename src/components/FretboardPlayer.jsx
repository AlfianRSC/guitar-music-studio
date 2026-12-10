
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Square,
  Guitar,
  Volume2,
  AlertCircle,
  Repeat,
  Gauge,
  SkipBack,
} from 'lucide-react'
import { GuitarAudioEngine } from '../audio/GuitarAudioEngine'
import './FretboardPlayer.css'

const STRING_TUNING = [
  { number: 6, name: 'E', octave: 2, label: 'Low E' },
  { number: 5, name: 'A', octave: 2, label: 'A' },
  { number: 4, name: 'D', octave: 3, label: 'D' },
  { number: 3, name: 'G', octave: 3, label: 'G' },
  { number: 2, name: 'B', octave: 3, label: 'B' },
  { number: 1, name: 'E', octave: 4, label: 'High E' },
]

const NOTE_NAMES = [
  'C', 'C#', 'D', 'D#', 'E', 'F',
  'F#', 'G', 'G#', 'A', 'A#', 'B',
]

const SPEED_OPTIONS = [
  { label: '50%', value: 0.5 },
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
]

const FRET_COUNT = 24
const FRET_WIDTH = 45
const NUT_X = 100
const SVG_WIDTH = 1240
const SVG_HEIGHT = 310

function getNoteName(stringNumber, fret) {
  const string = STRING_TUNING.find(
    item => item.number === Number(stringNumber)
  )

  if (!string) return '-'

  const openMidi = {
    6: 40,
    5: 45,
    4: 50,
    3: 55,
    2: 59,
    1: 64,
  }[string.number]

  const midi = openMidi + Number(fret || 0)
  const note = NOTE_NAMES[midi % 12]
  const octave = Math.floor(midi / 12) - 1

  return `${note}${octave}`
}

function buildEvents(tabs) {
  const grouped = new Map()

  tabs.forEach(tab => {
    const bar = Math.max(1, Number(tab.bar_number) || 1)
    const position = Math.max(1, Number(tab.position) || 1)
    const key = `${bar}-${position}`

    if (!grouped.has(key)) {
      grouped.set(key, {
        id: key,
        bar,
        position,
        beat: (bar - 1) * 4 + (position - 1),
        duration: 1,
        notes: [],
      })
    }

    const event = grouped.get(key)
    const duration = Math.max(
      0.1,
      Number(tab.duration_beats) || 1
    )

    event.duration = Math.max(event.duration, duration)
    event.notes.push(tab)
  })

  return [...grouped.values()].sort((a, b) => {
    if (a.beat !== b.beat) return a.beat - b.beat
    return a.position - b.position
  })
}

function findActiveEvent(events, beat) {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]

    if (
      beat >= event.beat &&
      beat < event.beat + event.duration
    ) {
      return event
    }
  }

  return null
}

export default function FretboardPlayer({
  sections = [],
  tabs = [],
  bpm = 90,
}) {
  const sectionsWithTabs = useMemo(
    () => sections.filter(section =>
      tabs.some(tab => tab.section_id === section.id)
    ),
    [sections, tabs]
  )

  const [selectedSectionId, setSelectedSectionId] = useState('')
  const [tempo, setTempo] = useState(
    Math.min(240, Math.max(40, Number(bpm) || 90))
  )
  const [speed, setSpeed] = useState(1)
  const [loopEnabled, setLoopEnabled] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [elapsedBeat, setElapsedBeat] = useState(0)
  const [activeEvent, setActiveEvent] = useState(null)
  const [audioError, setAudioError] = useState('')

  const engineRef = useRef(null)
  const timerRef = useRef(null)
  const startedAtRef = useRef(0)
  const startBeatRef = useRef(0)
  const elapsedBeatRef = useRef(0)
  const nextEventIndexRef = useRef(0)
  const activeBpmRef = useRef(90)
  const loopRef = useRef(false)

  const selectedSection = sectionsWithTabs.find(
    section => section.id === selectedSectionId
  )

  const selectedTabs = useMemo(
    () => tabs
      .filter(tab => tab.section_id === selectedSectionId)
      .sort((a, b) => {
        const barDifference =
          Number(a.bar_number || 0) -
          Number(b.bar_number || 0)

        if (barDifference !== 0) return barDifference

        return Number(a.position || 0) -
          Number(b.position || 0)
      }),
    [tabs, selectedSectionId]
  )

  const events = useMemo(
    () => buildEvents(selectedTabs),
    [selectedTabs]
  )

  const totalBeats = useMemo(() => {
    if (!events.length) return 0

    return Math.max(
      1,
      ...events.map(event => event.beat + event.duration)
    )
  }, [events])

  const effectiveBpm = Math.round(tempo * speed)

  useEffect(() => {
    const engine = new GuitarAudioEngine()
    engineRef.current = engine

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
      }

      engine.dispose()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!selectedSectionId && sectionsWithTabs.length > 0) {
      setSelectedSectionId(sectionsWithTabs[0].id)
    }
  }, [selectedSectionId, sectionsWithTabs])

  useEffect(() => {
    setTempo(Math.min(240, Math.max(40, Number(bpm) || 90)))
  }, [bpm])

  useEffect(() => {
    loopRef.current = loopEnabled
  }, [loopEnabled])

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const stopAudio = () => {
    engineRef.current?.stopAll()
  }

  const getCurrentBeat = () => {
    if (!playing) return elapsedBeatRef.current

    const millisecondsPerBeat =
      60000 / activeBpmRef.current

    return startBeatRef.current +
      (performance.now() - startedAtRef.current) /
      millisecondsPerBeat
  }

  const resetPlayback = () => {
    clearTimer()
    stopAudio()

    startBeatRef.current = 0
    elapsedBeatRef.current = 0
    nextEventIndexRef.current = 0

    setElapsedBeat(0)
    setActiveEvent(null)
    setPlaying(false)
  }

  const playEvent = event => {
    const engine = engineRef.current

    if (!engine) return

    event.notes.forEach(tab => {
      const stringNumber = Number(tab.string_number)
      const fret = Number(tab.fret_number)

      if (
        stringNumber < 1 ||
        stringNumber > 6 ||
        !Number.isFinite(fret) ||
        fret < 0 ||
        fret > 24
      ) {
        return
      }

      const stringIndex = 6 - stringNumber

      Promise.resolve(
        engine.playString(stringIndex, fret, 0.78)
      ).catch(error => {
        console.error('Gagal memainkan nada gitar:', error)

        setAudioError(
          'Sampel suara gagal dimuat. Periksa koneksi dan file sampel gitar.'
        )
      })
    })
  }

  const pausePlayback = () => {
    if (!playing) return

    const currentBeat = Math.min(
      getCurrentBeat(),
      totalBeats
    )

    elapsedBeatRef.current = currentBeat
    startBeatRef.current = currentBeat

    clearTimer()
    stopAudio()

    setElapsedBeat(currentBeat)
    setActiveEvent(findActiveEvent(events, currentBeat))
    setPlaying(false)
  }

  const startPlayback = async () => {
    if (!events.length || !engineRef.current) return

    setAudioError('')

    try {
      await engineRef.current.resume()
    } catch (error) {
      console.error('Audio tidak dapat dijalankan:', error)
      setAudioError(
        'Audio tidak dapat dijalankan. Coba tekan Play kembali.'
      )
      return
    }

    let startBeat = elapsedBeatRef.current

    if (startBeat >= totalBeats) {
      startBeat = 0
      elapsedBeatRef.current = 0
      setElapsedBeat(0)
    }

    const playbackBpm = effectiveBpm
    const millisecondsPerBeat = 60000 / playbackBpm

    activeBpmRef.current = playbackBpm
    startBeatRef.current = startBeat
    startedAtRef.current = performance.now()

    nextEventIndexRef.current = events.findIndex(
      event => event.beat >= startBeat - 0.001
    )

    if (nextEventIndexRef.current < 0) {
      nextEventIndexRef.current = events.length
    }

    setPlaying(true)

    timerRef.current = window.setInterval(() => {
      let currentBeat =
        startBeatRef.current +
        (performance.now() - startedAtRef.current) /
        millisecondsPerBeat

      if (currentBeat >= totalBeats) {
        if (loopRef.current) {
          currentBeat = currentBeat % totalBeats

          startBeatRef.current = 0
          startedAtRef.current = performance.now()

          nextEventIndexRef.current = 0
          stopAudio()
        } else {
          clearTimer()
          stopAudio()

          elapsedBeatRef.current = totalBeats
          setElapsedBeat(totalBeats)
          setActiveEvent(null)
          setPlaying(false)
          return
        }
      }

      elapsedBeatRef.current = currentBeat

      setElapsedBeat(currentBeat)

      while (
        nextEventIndexRef.current < events.length &&
        events[nextEventIndexRef.current].beat <=
          currentBeat + 0.001
      ) {
        const event = events[nextEventIndexRef.current]

        playEvent(event)
        nextEventIndexRef.current += 1
      }

      setActiveEvent(findActiveEvent(events, currentBeat))
    }, 20)
  }

  const handlePlayPause = () => {
    if (playing) {
      pausePlayback()
    } else {
      startPlayback()
    }
  }

  const handleStop = () => {
    resetPlayback()
  }

  const handleSectionChange = event => {
    resetPlayback()
    setSelectedSectionId(event.target.value)
  }

  const handleTempoChange = event => {
    const value = Number(event.target.value)

    if (Number.isFinite(value)) {
      setTempo(Math.min(240, Math.max(40, value)))
    }
  }

  const handleSeek = event => {
    const value = Math.max(
      0,
      Math.min(totalBeats, Number(event.target.value))
    )

    if (playing) {
      pausePlayback()
    }

    clearTimer()
    stopAudio()

    elapsedBeatRef.current = value
    startBeatRef.current = value

    nextEventIndexRef.current = events.findIndex(
      item => item.beat >= value - 0.001
    )

    if (nextEventIndexRef.current < 0) {
      nextEventIndexRef.current = events.length
    }

    setElapsedBeat(value)
    setActiveEvent(findActiveEvent(events, value))
    setPlaying(false)
  }

  const handleLoopToggle = () => {
    setLoopEnabled(current => {
      loopRef.current = !current
      return !current
    })
  }

  const progress = totalBeats > 0
    ? Math.min(100, (elapsedBeat / totalBeats) * 100)
    : 0

  const activeNotes = activeEvent?.notes || []

  if (sectionsWithTabs.length === 0) return null

  return (
    <section className="fretboard-player">
      <div className="fretboard-player-header">
        <div className="fretboard-player-title">
          <div className="fretboard-player-icon">
            <Guitar size={22} />
          </div>

          <div>
            <span className="fretboard-player-eyebrow">
              INTERACTIVE GUITAR PLAYER
            </span>
            <h3>Animated Fretboard</h3>
            <p>
              Visualisasi posisi nada yang bergerak mengikuti suara gitar.
            </p>
          </div>
        </div>

        <span className="fretboard-player-sample-badge">
          <Volume2 size={14} />
          Real Guitar Samples
        </span>
      </div>

      <div className="fretboard-player-controls">
        <label className="fretboard-player-section-select">
          <span>Bagian Lagu</span>
          <select
            value={selectedSectionId}
            onChange={handleSectionChange}
          >
            {sectionsWithTabs.map(section => (
              <option key={section.id} value={section.id}>
                {section.label || section.section_type}
              </option>
            ))}
          </select>
        </label>

        <label className="fretboard-player-tempo">
          <span>Tempo Dasar</span>
          <div>
            <input
              type="number"
              min="40"
              max="240"
              value={tempo}
              disabled={playing}
              onChange={handleTempoChange}
            />
            <span>BPM</span>
          </div>
        </label>

        <div className="fretboard-player-buttons">
          <button
            className="fretboard-play-button"
            onClick={handlePlayPause}
            disabled={!events.length}
            title={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
            {playing ? 'Pause' : 'Play'}
          </button>

          <button
            className="fretboard-stop-button"
            onClick={handleStop}
            title="Stop"
          >
            <Square size={16} />
            Stop
          </button>
        </div>
      </div>

      {audioError && (
        <div className="fretboard-player-error">
          <AlertCircle size={17} />
          <span>{audioError}</span>
        </div>
      )}

      <div className="fretboard-player-practice">
        <div className="fretboard-practice-heading">
          <div>
            <Gauge size={17} />
            <strong>Slow Practice</strong>
          </div>
          <span>
            {effectiveBpm} BPM efektif
          </span>
        </div>

        <div className="fretboard-speed-options">
          {SPEED_OPTIONS.map(option => (
            <button
              key={option.value}
              type="button"
              className={
                speed === option.value
                  ? 'fretboard-speed-button active'
                  : 'fretboard-speed-button'
              }
              disabled={playing}
              onClick={() => setSpeed(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="fretboard-practice-footer">
          <span>
            Kecepatan latihan dikalikan dengan tempo dasar.
          </span>

          <button
            type="button"
            className={
              loopEnabled
                ? 'fretboard-loop-button active'
                : 'fretboard-loop-button'
            }
            onClick={handleLoopToggle}
          >
            <Repeat size={15} />
            {loopEnabled ? 'Loop Aktif' : 'Loop Mati'}
          </button>
        </div>
      </div>

      <div className="fretboard-player-visual">
        <div className="fretboard-player-visual-heading">
          <div>
            <span>NOW PLAYING</span>
            <strong>
              {selectedSection?.label ||
                selectedSection?.section_type ||
                'Bagian Lagu'}
            </strong>
          </div>

          <div className="fretboard-player-position">
            <strong>{Math.floor(elapsedBeat) + 1}</strong>
            <span>/ {Math.ceil(totalBeats || 0)} beat</span>
          </div>
        </div>

        <div className="fretboard-scroll">
          <svg
            className="fretboard-svg"
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label="Fretboard gitar enam senar dengan posisi nada aktif"
          >
            <defs>
              <linearGradient
                id="fretboard-wood"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#60432f" />
                <stop offset="50%" stopColor="#493326" />
                <stop offset="100%" stopColor="#35251f" />
              </linearGradient>
            </defs>

            <rect
              x={NUT_X}
              y="35"
              width={FRET_COUNT * FRET_WIDTH}
              height="220"
              rx="5"
              fill="url(#fretboard-wood)"
              stroke="#8b6b4f"
              strokeWidth="2"
            />

            {Array.from({ length: FRET_COUNT + 1 }, (_, index) => {
              const x = NUT_X + index * FRET_WIDTH

              return (
                <line
                  key={`fret-${index}`}
                  x1={x}
                  y1="35"
                  x2={x}
                  y2="255"
                  stroke={index === 0 ? '#d7c4a5' : '#b7a18b'}
                  strokeWidth={index === 0 ? 7 : 2}
                />
              )
            })}

            {[3, 5, 7, 9, 15, 17, 19, 21].map(fret => (
              <circle
                key={`marker-${fret}`}
                cx={NUT_X + (fret - 0.5) * FRET_WIDTH}
                cy="145"
                r="5"
                fill="#c5a98b"
                opacity=".6"
              />
            ))}

            <circle
              cx={NUT_X + 11.5 * FRET_WIDTH}
              cy="115"
              r="5"
              fill="#c5a98b"
              opacity=".6"
            />
            <circle
              cx={NUT_X + 11.5 * FRET_WIDTH}
              cy="175"
              r="5"
              fill="#c5a98b"
              opacity=".6"
            />

            {STRING_TUNING.map((string, index) => {
              const y = 55 + index * 36

              return (
                <g key={string.number}>
                  <text
                    x="12"
                    y={y + 5}
                    fill="#d8d1c7"
                    fontSize="13"
                    fontWeight="700"
                  >
                    {string.number}
                  </text>

                  <line
                    x1={NUT_X}
                    y1={y}
                    x2={NUT_X + FRET_COUNT * FRET_WIDTH}
                    y2={y}
                    stroke="#c6b9a8"
                    strokeWidth={index < 3 ? 2.3 : 1.4}
                    opacity=".9"
                  />

                  <text
                    x={NUT_X + (FRET_COUNT - 0.5) * FRET_WIDTH}
                    y={y - 9}
                    fill="#d5c5b3"
                    fontSize="10"
                    textAnchor="middle"
                  >
                    {string.label}
                  </text>
                </g>
              )
            })}

            {Array.from({ length: FRET_COUNT }, (_, index) => {
              const fret = index + 1
              const x = NUT_X + (fret - 0.5) * FRET_WIDTH

              return (
                <text
                  key={`label-${fret}`}
                  x={x}
                  y="278"
                  fill="#b9aa98"
                  fontSize="11"
                  textAnchor="middle"
                >
                  {fret}
                </text>
              )
            })}

            <text
              x="72"
              y="278"
              fill="#b9aa98"
              fontSize="11"
              textAnchor="middle"
            >
              0
            </text>

            {activeNotes.map((note, index) => {
              const stringNumber = Number(note.string_number)
              const fret = Math.max(
                0,
                Math.min(FRET_COUNT, Number(note.fret_number) || 0)
              )
              const stringIndex = 6 - stringNumber
              const y = 55 + stringIndex * 36
              const x = fret === 0
                ? 72
                : NUT_X + (fret - 0.5) * FRET_WIDTH

              return (
                <g key={note.id || `${note.string_number}-${index}`}>
                  <circle
                    className="fretboard-active-note"
                    cx={x}
                    cy={y}
                    r="16"
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fill="#10231e"
                    fontSize="11"
                    fontWeight="900"
                  >
                    {fret}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        <div className="fretboard-player-string-legend">
          {STRING_TUNING.map(string => (
            <span key={string.number}>
              <strong>{string.number}</strong>
              {string.label}
            </span>
          ))}
        </div>

        <div className="fretboard-player-active">
          <span className="fretboard-player-active-label">
            {activeNotes.length > 0 ? 'NADA AKTIF' : 'MENUNGGU NADA'}
          </span>

          <div className="fretboard-player-note-list">
            {activeNotes.length > 0 ? (
              activeNotes.map((note, index) => (
                <span
                  key={note.id || `${note.string_number}-${index}`}
                  className="fretboard-note-chip"
                >
                  {getNoteName(note.string_number, note.fret_number)}
                  <small>
                    Senar {note.string_number} · Fret {note.fret_number}
                  </small>
                </span>
              ))
            ) : (
              <span className="fretboard-player-waiting">
                {playing
                  ? 'Menunggu nada berikutnya...'
                  : 'Tekan Play untuk memulai.'}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="fretboard-player-timeline">
        <div className="fretboard-timeline-heading">
          <span>Timeline Pemutaran</span>
          <strong>
            {elapsedBeat.toFixed(1)} / {totalBeats.toFixed(1)} beat
          </strong>
        </div>

        <input
          className="fretboard-seek-slider"
          type="range"
          min="0"
          max={Math.max(totalBeats, 0.1)}
          step="0.05"
          value={Math.min(elapsedBeat, totalBeats)}
          onChange={handleSeek}
          disabled={!events.length}
          aria-label="Geser posisi pemutaran lagu"
        />

        <div className="fretboard-progress-labels">
          <span>Awal</span>
          <span>Akhir</span>
        </div>

        <div className="fretboard-player-progress">
          <div className="fretboard-progress-track">
            <div style={{ width: `${progress}%` }} />
          </div>
        </div>

        <button
          type="button"
          className="fretboard-restart-button"
          onClick={resetPlayback}
        >
          <SkipBack size={14} />
          Kembali ke awal
        </button>
      </div>

      <p className="fretboard-player-footnote">
        Penanda fret mengikuti tablatur. Setiap bar menggunakan asumsi
        4 ketuk. Ubah tempo dan kecepatan ketika pemutaran dijeda.
      </p>
    </section>
  )
}
