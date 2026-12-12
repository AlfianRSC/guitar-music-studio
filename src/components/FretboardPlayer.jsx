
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
  Music2,
  AudioWaveform,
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
const CLOCK_INTERVAL = 10

function getNoteName(stringNumber, fret) {
  const openMidi = {
    6: 40,
    5: 45,
    4: 50,
    3: 55,
    2: 59,
    1: 64,
  }[Number(stringNumber)]

  if (openMidi === undefined) return '-'

  const midi = openMidi + Number(fret || 0)

  return `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
}

function sortEvents(a, b) {
  if (a.beat !== b.beat) return a.beat - b.beat
  return a.position - b.position
}

function buildMelodyEvents(tabs) {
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

  return [...grouped.values()].sort(sortEvents)
}

function buildChordEvents(chords) {
  return chords.map((chord, index) => {
    const bar = Math.max(1, Number(chord.bar_number) || 1)
    const position = Math.max(1, Number(chord.position) || 1)

    return {
      ...chord,
      id: chord.id || `chord-${index}`,
      bar,
      position,
      duration: Math.max(0.1, Number(chord.beats) || 4),
      beat: (bar - 1) * 4 + (position - 1),
      notes: [],
    }
  }).sort(sortEvents)
}

function buildSongTimeline(sections, tabs, chords) {
  let offset = 0
  const melodyEvents = []
  const chordEvents = []
  const sectionTimeline = []

  sections.forEach(section => {
    const sectionTabs = tabs.filter(
      tab => tab.section_id === section.id
    )

    const sectionChords = chords.filter(
      chord => chord.section_id === section.id
    )

    const localMelody = buildMelodyEvents(sectionTabs)
    const localChords = buildChordEvents(sectionChords)

    const melodyEnd = localMelody.length
      ? Math.max(...localMelody.map(event => event.beat + event.duration))
      : 0

    const chordEnd = localChords.length
      ? Math.max(...localChords.map(event => event.beat + event.duration))
      : 0

    const declaredBars = Math.max(
      0,
      Number(section.bar_count || section.bars_count || 0)
    )

    const sectionDuration = Math.max(
      4,
      declaredBars * 4,
      Math.ceil(Math.max(melodyEnd, chordEnd) / 4) * 4
    )

    sectionTimeline.push({
      ...section,
      startBeat: offset,
      endBeat: offset + sectionDuration,
      duration: sectionDuration,
    })

    localMelody.forEach(event => {
      melodyEvents.push({
        ...event,
        id: `${section.id}-melody-${event.id}`,
        beat: offset + event.beat,
        section_id: section.id,
        section_label: section.label || section.section_type,
      })
    })

    localChords.forEach(event => {
      chordEvents.push({
        ...event,
        id: `${section.id}-${event.id}`,
        beat: offset + event.beat,
        section_id: section.id,
        section_label: section.label || section.section_type,
      })
    })

    offset += sectionDuration
  })

  return {
    melodyEvents: melodyEvents.sort(sortEvents),
    chordEvents: chordEvents.sort(sortEvents),
    sectionTimeline,
    totalBeats: offset,
  }
}

function findActiveEvent(events, beat) {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i]

    if (
      beat >= event.beat - 0.001 &&
      beat < event.beat + event.duration
    ) {
      return event
    }
  }

  return null
}

function findChordShape(chord, chordShapes, tuning) {
  if (!chord) return null

  const name = String(chord.chord_name || '').trim().toLowerCase()
  const selectedTuning = String(tuning || '').trim().toLowerCase()

  return chordShapes.find(shape =>
    String(shape.chord_name || '').trim().toLowerCase() === name &&
    String(shape.tuning || '').trim().toLowerCase() === selectedTuning
  ) || chordShapes.find(shape =>
    String(shape.chord_name || '').trim().toLowerCase() === name
  ) || null
}

function getChordNotes(chordShape) {
  if (!chordShape || !Array.isArray(chordShape.positions)) return []

  return chordShape.positions.slice(0, 6).reduce((result, value, index) => {
    const fret = Number(value)

    if (!Number.isFinite(fret) || fret < 0 || fret > FRET_COUNT) {
      return result
    }

    result.push({
      id: `chord-string-${index}`,
      string_number: 6 - index,
      fret_number: fret,
    })

    return result
  }, [])
}

function ChordDiagram({ chord }) {
  if (!chord) return null

  const positions = Array.isArray(chord.positions)
    ? chord.positions
    : []

  const fingers = Array.isArray(chord.fingers)
    ? chord.fingers
    : []

  const baseFret = Math.max(1, Number(chord.base_fret) || 1)

  const maxFret = Math.max(
    5,
    ...positions.map(value => {
      const fret = Number(value)
      return fret >= baseFret ? fret - baseFret + 1 : 0
    })
  )

  const displayFrets = Math.min(5, maxFret)
  const stringX = index => 28 + index * 24
  const fretY = index => 48 + index * 25

  return (
    <div className="fretboard-chord-diagram">
      <svg
        viewBox="0 0 180 195"
        role="img"
        aria-label={`Diagram chord ${chord.chord_name}`}
      >
        <text
          x="90"
          y="15"
          textAnchor="middle"
          fill="#9aaca4"
          fontSize="10"
        >
          {baseFret === 1 ? 'Open Position' : `Fret ${baseFret}`}
        </text>

        {positions.slice(0, 6).map((position, index) => {
          const fret = Number(position)

          return (
            <text
              key={`open-${index}`}
              x={stringX(index)}
              y="36"
              textAnchor="middle"
              fill={fret === -1 ? '#ff9999' : '#9aaca4'}
              fontSize="13"
              fontWeight="700"
            >
              {fret === -1 ? '×' : fret === 0 ? '○' : ''}
            </text>
          )
        })}

        {Array.from({ length: 6 }, (_, index) => (
          <line
            key={`string-${index}`}
            x1={stringX(index)}
            y1="48"
            x2={stringX(index)}
            y2={fretY(displayFrets)}
            stroke="#b9c5bd"
            strokeWidth="1.3"
          />
        ))}

        {Array.from({ length: displayFrets + 1 }, (_, index) => (
          <line
            key={`fret-${index}`}
            x1="28"
            y1={fretY(index)}
            x2="148"
            y2={fretY(index)}
            stroke={
              baseFret === 1 && index === 0
                ? '#e0d2b8'
                : '#7f9188'
            }
            strokeWidth={
              baseFret === 1 && index === 0 ? 4 : 1.4
            }
          />
        ))}

        {positions.slice(0, 6).map((position, index) => {
          const fret = Number(position)

          if (!Number.isFinite(fret) || fret <= 0) return null

          const relativeFret = fret - baseFret

          if (relativeFret < 0 || relativeFret >= displayFrets) {
            return null
          }

          const x = stringX(index)
          const y = 48 + (relativeFret + 0.5) * 25
          const finger = Number(fingers[index]) || 0

          return (
            <g key={`finger-${index}`}>
              <circle
                cx={x}
                cy={y}
                r="8"
                fill="#69c9aa"
                stroke="#d8fff0"
                strokeWidth="1"
              />

              {finger > 0 && (
                <text
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  fill="#10231e"
                  fontSize="9"
                  fontWeight="900"
                >
                  {finger}
                </text>
              )}
            </g>
          )
        })}

        {['6', '5', '4', '3', '2', '1'].map((string, index) => (
          <text
            key={`string-label-${string}`}
            x={stringX(index)}
            y="177"
            textAnchor="middle"
            fill="#899a92"
            fontSize="9"
          >
            {string}
          </text>
        ))}
      </svg>

      <div className="fretboard-chord-diagram-caption">
        <span>Senar 6</span>
        <span>Senar 1</span>
      </div>
    </div>
  )
}

export default function FretboardPlayer({
  sections = [],
  tabs = [],
  chords = [],
  chordShapes = [],
  tuning = 'E Standard',
  bpm = 90,
}) {
  const [mode, setMode] = useState('chord')
  const [selectedSectionId, setSelectedSectionId] = useState('')
  const [tempo, setTempo] = useState(
    Math.min(240, Math.max(40, Number(bpm) || 90))
  )
  const [speed, setSpeed] = useState(1)
  const [loopEnabled, setLoopEnabled] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [elapsedBeat, setElapsedBeat] = useState(0)
  const [audioError, setAudioError] = useState('')

  const engineRef = useRef(null)
  const timerRef = useRef(null)
  const startedAtRef = useRef(0)
  const startBeatRef = useRef(0)
  const elapsedBeatRef = useRef(0)
  const nextEventIndexRef = useRef(0)
  const activeBpmRef = useRef(90)
  const loopRef = useRef(false)
  const startingRef = useRef(false)
  const playingRef = useRef(false)
  const eventsRef = useRef([])

  const timeline = useMemo(
    () => buildSongTimeline(sections, tabs, chords),
    [sections, tabs, chords]
  )

  const {
    melodyEvents,
    chordEvents,
    sectionTimeline,
    totalBeats,
  } = timeline

  const events = mode === 'chord' ? chordEvents : melodyEvents
  eventsRef.current = events

  const effectiveBpm = Math.round(tempo * speed)

  const activeEvent = findActiveEvent(events, elapsedBeat)

  const activeChordShape = mode === 'chord'
    ? findChordShape(activeEvent, chordShapes, tuning)
    : null

  const activeNotes = mode === 'melody'
    ? (playing ? activeEvent?.notes || [] : [])
    : getChordNotes(activeChordShape)

  const upcomingEvent = useMemo(() => {
    if (!events.length || elapsedBeat >= totalBeats - 0.001) {
      return null
    }

    if (!playing && elapsedBeat <= 0.001) {
      return events[0] || null
    }

    return events.find(
      event => event.beat > elapsedBeat + 0.001
    ) || null
  }, [events, elapsedBeat, totalBeats, playing])

  const upcomingChordShape = mode === 'chord'
    ? findChordShape(upcomingEvent, chordShapes, tuning)
    : null

  const upcomingNotes = mode === 'melody'
    ? upcomingEvent?.notes || []
    : getChordNotes(upcomingChordShape)

  const currentSection = sectionTimeline.find(section =>
    elapsedBeat >= section.startBeat &&
    elapsedBeat < section.endBeat
  ) || sectionTimeline[sectionTimeline.length - 1]

  const selectedSection = sectionTimeline.find(
    section => section.id === selectedSectionId
  )

  const activeChordEvent = mode === 'chord' ? activeEvent : null

  const progress = totalBeats > 0
    ? Math.min(100, (elapsedBeat / totalBeats) * 100)
    : 0

  useEffect(() => {
    const engine = new GuitarAudioEngine()
    engineRef.current = engine

    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current)
      }

      engine.stopAll()
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    setTempo(Math.min(240, Math.max(40, Number(bpm) || 90)))
  }, [bpm])

  useEffect(() => {
    loopRef.current = loopEnabled
  }, [loopEnabled])

  useEffect(() => {
    if (sectionTimeline.length > 0 && !selectedSectionId) {
      setSelectedSectionId(sectionTimeline[0].id)
    }
  }, [sectionTimeline, selectedSectionId])

  useEffect(() => {
    if (!sectionTimeline.length) return

    const section = sectionTimeline.find(item =>
      elapsedBeat >= item.startBeat && elapsedBeat < item.endBeat
    )

    if (section && section.id !== selectedSectionId) {
      setSelectedSectionId(section.id)
    }
  }, [elapsedBeat, sectionTimeline, selectedSectionId])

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
    if (!playingRef.current) return elapsedBeatRef.current

    const millisecondsPerBeat = 60000 / activeBpmRef.current

    return startBeatRef.current +
      (performance.now() - startedAtRef.current) /
      millisecondsPerBeat
  }

  const resetPlayback = () => {
    clearTimer()
    stopAudio()

    startingRef.current = false
    playingRef.current = false
    startBeatRef.current = 0
    elapsedBeatRef.current = 0
    nextEventIndexRef.current = 0

    setElapsedBeat(0)
    setPlaying(false)
  }

  const playMelodyEvent = event => {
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
        fret > FRET_COUNT
      ) return

      Promise.resolve(
        engine.playString(6 - stringNumber, fret, 0.78)
      ).catch(error => {
        console.error('Gagal memainkan nada gitar:', error)
        setAudioError(
          'Sampel suara gitar gagal dimuat. Periksa file sampel gitar.'
        )
      })
    })
  }

  const playChordEvent = event => {
    const engine = engineRef.current
    if (!engine) return

    const shape = findChordShape(event, chordShapes, tuning)

    if (!shape || !Array.isArray(shape.positions)) {
      setAudioError(
        `Diagram chord ${event.chord_name} belum tersedia. Chord ini tidak dapat dimainkan.`
      )
      return
    }

    const validPositions = shape.positions.slice(0, 6)

    validPositions.forEach((position, index) => {
      const fret = Number(position)

      // -1 berarti senar tidak dimainkan.
      if (
        !Number.isFinite(fret) ||
        fret < 0 ||
        fret > FRET_COUNT
      ) return

      Promise.resolve(
        engine.playString(index, fret, 0.72)
      ).catch(error => {
        console.error('Gagal memainkan chord gitar:', error)
        setAudioError(
          'Sampel suara chord gitar gagal dimuat. Periksa file sampel gitar.'
        )
      })
    })
  }

  const playEvent = event => {
    if (mode === 'chord') {
      playChordEvent(event)
    } else {
      playMelodyEvent(event)
    }
  }

  const pausePlayback = () => {
    if (!playingRef.current) return

    const currentBeat = Math.min(getCurrentBeat(), totalBeats)

    elapsedBeatRef.current = currentBeat
    startBeatRef.current = currentBeat

    clearTimer()
    stopAudio()

    playingRef.current = false
    setElapsedBeat(currentBeat)
    setPlaying(false)
  }

  const updatePlaybackClock = () => {
    const millisecondsPerBeat = 60000 / activeBpmRef.current

    let currentBeat = startBeatRef.current +
      (performance.now() - startedAtRef.current) /
      millisecondsPerBeat

    if (currentBeat >= totalBeats) {
      if (loopRef.current && totalBeats > 0) {
        currentBeat = 0
        startBeatRef.current = 0
        startedAtRef.current = performance.now()
        elapsedBeatRef.current = 0
        nextEventIndexRef.current = 0
        stopAudio()
      } else {
        clearTimer()
        stopAudio()

        elapsedBeatRef.current = totalBeats
        playingRef.current = false

        setElapsedBeat(totalBeats)
        setPlaying(false)
        return
      }
    }

    elapsedBeatRef.current = currentBeat

    const currentEvents = eventsRef.current

    while (
      nextEventIndexRef.current < currentEvents.length &&
      currentEvents[nextEventIndexRef.current].beat <= currentBeat + 0.001
    ) {
      playEvent(currentEvents[nextEventIndexRef.current])
      nextEventIndexRef.current += 1
    }

    setElapsedBeat(currentBeat)
  }

  const startPlayback = async () => {
    if (
      !events.length ||
      !engineRef.current ||
      playingRef.current ||
      startingRef.current
    ) return

    startingRef.current = true
    setAudioError('')

    try {
      await engineRef.current.resume()
    } catch (error) {
      console.error('Audio tidak dapat dijalankan:', error)
      setAudioError(
        'Audio tidak dapat dijalankan. Coba tekan Play kembali.'
      )
      startingRef.current = false
      return
    }

    let startBeat = elapsedBeatRef.current

    if (startBeat >= totalBeats) {
      startBeat = 0
      elapsedBeatRef.current = 0
      setElapsedBeat(0)
    }

    activeBpmRef.current = effectiveBpm
    startBeatRef.current = startBeat
    startedAtRef.current = performance.now()

    nextEventIndexRef.current = events.findIndex(
      event => event.beat >= startBeat - 0.001
    )

    if (nextEventIndexRef.current < 0) {
      nextEventIndexRef.current = events.length
    }

    playingRef.current = true
    setPlaying(true)
    startingRef.current = false

    clearTimer()

    timerRef.current = window.setInterval(
      updatePlaybackClock,
      CLOCK_INTERVAL
    )

    while (
      nextEventIndexRef.current < events.length &&
      events[nextEventIndexRef.current].beat <= startBeat + 0.001
    ) {
      playEvent(events[nextEventIndexRef.current])
      nextEventIndexRef.current += 1
    }
  }

  const handlePlayPause = () => {
    if (playingRef.current) {
      pausePlayback()
    } else {
      startPlayback()
    }
  }

  const handleModeChange = nextMode => {
    if (nextMode === mode) return
    resetPlayback()
    setMode(nextMode)
    setAudioError('')
  }

  const handleSectionChange = event => {
    const section = sectionTimeline.find(
      item => item.id === event.target.value
    )

    if (!section) return

    resetPlayback()
    elapsedBeatRef.current = section.startBeat
    startBeatRef.current = section.startBeat

    setElapsedBeat(section.startBeat)
    setSelectedSectionId(section.id)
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

    if (playingRef.current) {
      pausePlayback()
    }

    clearTimer()
    stopAudio()

    startingRef.current = false
    elapsedBeatRef.current = value
    startBeatRef.current = value

    nextEventIndexRef.current = events.findIndex(
      item => item.beat >= value - 0.001
    )

    if (nextEventIndexRef.current < 0) {
      nextEventIndexRef.current = events.length
    }

    setElapsedBeat(value)
    setPlaying(false)
  }

  const handleLoopToggle = () => {
    setLoopEnabled(current => {
      loopRef.current = !current
      return !current
    })
  }

  if (sections.length === 0) return null

  const hasCurrentModeData = events.length > 0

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

            <h3>Guitar Learning Player</h3>

            <p>
              Pilih materi latihan untuk memainkan seluruh lagu.
            </p>
          </div>
        </div>

        <span className="fretboard-player-sample-badge">
          <Volume2 size={14} />
          Real Guitar Samples
        </span>
      </div>

      <div className="fretboard-mode-selector">
        <button
          type="button"
          className={mode === 'chord' ? 'active' : ''}
          onClick={() => handleModeChange('chord')}
        >
          <Guitar size={19} />
          <span>
            <strong>Pilih Kord</strong>
            <small>Progresi chord seluruh lagu</small>
          </span>
        </button>

        <button
          type="button"
          className={mode === 'melody' ? 'active' : ''}
          onClick={() => handleModeChange('melody')}
        >
          <AudioWaveform size={19} />
          <span>
            <strong>Pilih Melodi</strong>
            <small>Not melodi pada fretboard</small>
          </span>
        </button>
      </div>

      <div className="fretboard-player-controls">
        <label className="fretboard-player-section-select">
          <span>Lompat ke Bagian Lagu</span>

          <select
            value={selectedSectionId}
            onChange={handleSectionChange}
          >
            {sectionTimeline.map(section => (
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
            disabled={!hasCurrentModeData}
            title={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
            {playing ? 'Pause' : 'Play'}
          </button>

          <button
            className="fretboard-stop-button"
            onClick={resetPlayback}
            title="Stop"
          >
            <Square size={16} />
            Stop
          </button>
        </div>
      </div>

      {!hasCurrentModeData && (
        <div className="fretboard-player-error">
          <AlertCircle size={17} />
          <span>
            {mode === 'chord'
              ? 'Data chord belum tersedia untuk lagu ini.'
              : 'Data melodi belum tersedia untuk lagu ini.'}
          </span>
        </div>
      )}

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

          <span>{effectiveBpm} BPM efektif</span>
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

      {mode === 'chord' && (
        <div className="fretboard-chord-panel">
          <div className="fretboard-chord-panel-heading">
            <div>
              <span className="fretboard-player-eyebrow">
                CURRENT CHORD
              </span>
              <h4>Chord yang Sedang Dimainkan</h4>
            </div>
            <Music2 size={20} />
          </div>

          {activeChordEvent ? (
            <div className="fretboard-active-chord">
              <div className="fretboard-active-chord-info">
                <span>CHORD AKTIF</span>
                <strong>{activeChordEvent.chord_name}</strong>

                <small>
                  {activeChordEvent.section_label} · Bar {activeChordEvent.bar}
                </small>

                <small>
                  {activeChordEvent.duration} ketuk · {tuning}
                </small>
              </div>

              {activeChordShape ? (
                <ChordDiagram chord={activeChordShape} />
              ) : (
                <div className="fretboard-chord-no-diagram">
                  <Guitar size={28} />
                  <strong>Diagram belum tersedia</strong>
                  <span>
                    Bentuk {activeChordEvent.chord_name} belum tersedia
                    untuk tuning ini.
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="fretboard-chord-empty">
              {chordEvents.length > 0
                ? 'Tekan Play atau geser timeline untuk melihat chord.'
                : 'Belum ada data chord pada lagu ini.'}
            </div>
          )}

          {chordEvents.length > 0 && (
            <div className="fretboard-chord-progression">
              <span>CHORD PROGRESSION · SELURUH LAGU</span>

              <div>
                {chordEvents.map(chord => (
                  <div
                    key={chord.id}
                    className={
                      activeChordEvent?.id === chord.id
                        ? 'fretboard-progression-item active'
                        : 'fretboard-progression-item'
                    }
                  >
                    <strong>{chord.chord_name}</strong>
                    <small>{chord.section_label}</small>
                    <small>Bar {chord.bar}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="fretboard-player-visual">
        <div className="fretboard-player-visual-heading">
          <div>
            <span>
              {mode === 'chord' ? 'CHORD FRETBOARD' : 'MELODY FRETBOARD'}
            </span>

            <strong>
              {currentSection?.label ||
                currentSection?.section_type ||
                selectedSection?.label ||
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
            aria-label="Fretboard gitar enam senar"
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

            {upcomingNotes.map((note, index) => {
              const stringNumber = Number(note.string_number)
              if (stringNumber < 1 || stringNumber > 6) return null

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
                <g key={`upcoming-${note.id || index}`}>
                  <circle
                    className="fretboard-upcoming-note"
                    cx={x}
                    cy={y}
                    r="16"
                  />

                  <text
                    className="fretboard-upcoming-note-text"
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="900"
                  >
                    {fret}
                  </text>
                </g>
              )
            })}

            {activeNotes.map((note, index) => {
              const stringNumber = Number(note.string_number)
              if (stringNumber < 1 || stringNumber > 6) return null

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
                <g key={`active-${note.id || index}`}>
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

        <div className="fretboard-note-marker-legend">
          <span>
            <i className="fretboard-marker-active" />
            {mode === 'chord' ? 'Posisi chord aktif' : 'Nada aktif'}
          </span>

          <span>
            <i className="fretboard-marker-upcoming" />
            {mode === 'chord' ? 'Chord berikutnya' : 'Nada berikutnya'}
          </span>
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
            {mode === 'chord' ? 'POSISI CHORD AKTIF' : 'NADA AKTIF'}
          </span>

          <div className="fretboard-player-note-list">
            {activeNotes.length > 0 ? (
              activeNotes.map((note, index) => (
                <span
                  key={`active-chip-${note.id || index}`}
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
                  ? 'Menunggu event berikutnya...'
                  : 'Tekan Play untuk memulai.'}
              </span>
            )}
          </div>

          {upcomingNotes.length > 0 && (
            <div className="fretboard-player-upcoming">
              <span className="fretboard-player-upcoming-label">
                {mode === 'chord' ? 'CHORD BERIKUTNYA' : 'NADA BERIKUTNYA'}
              </span>

              <div className="fretboard-player-note-list">
                {upcomingNotes.map((note, index) => (
                  <span
                    key={`next-chip-${note.id || index}`}
                    className="fretboard-upcoming-chip"
                  >
                    {getNoteName(note.string_number, note.fret_number)}

                    <small>
                      Senar {note.string_number} · Fret {note.fret_number}
                    </small>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {mode === 'melody' && (
        <div className="fretboard-chord-panel">
          <div className="fretboard-chord-panel-heading">
            <div>
              <span className="fretboard-player-eyebrow">
                MELODY NOTES
              </span>
              <h4>Not Melodi Lagu</h4>
            </div>
            <AudioWaveform size={20} />
          </div>

          <div className="fretboard-chord-progression">
            <span>URUTAN NOT · SELURUH LAGU</span>

            <div>
              {melodyEvents.map(event => (
                <div
                  key={event.id}
                  className={
                    activeEvent?.id === event.id
                      ? 'fretboard-progression-item active'
                      : 'fretboard-progression-item'
                  }
                >
                  <strong>
                    {event.notes.map(note =>
                      getNoteName(note.string_number, note.fret_number)
                    ).join(' + ')}
                  </strong>
                  <small>{event.section_label}</small>
                  <small>Bar {event.bar}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="fretboard-player-timeline">
        <div className="fretboard-timeline-heading">
          <span>Timeline Pemutaran Seluruh Lagu</span>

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
          disabled={!hasCurrentModeData}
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
        Pemutaran berjalan dari Intro sampai Outro berdasarkan urutan
        bagian lagu. Mode Kord memainkan bentuk chord dari data chord_shapes.
        Mode Melodi memainkan posisi senar dan fret dari data tablature.
        Setiap bar menggunakan asumsi 4 ketuk.
      </p>
    </section>
  )
}
