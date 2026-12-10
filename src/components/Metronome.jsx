
import { useEffect, useRef, useState } from 'react'
import { Play, Square, Minus, Plus } from 'lucide-react'
import './Metronome.css'

export default function Metronome() {
  const [bpm, setBpm] = useState(90)
  const [beats, setBeats] = useState(4)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [playing, setPlaying] = useState(false)

  const timerRef = useRef(null)
  const audioRef = useRef(null)
  const beatRef = useRef(0)
  const bpmRef = useRef(bpm)
  const beatsRef = useRef(beats)

  useEffect(() => {
    bpmRef.current = bpm
    beatsRef.current = beats

    if (playing) {
      stopMetronome()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, beats])

  const playClick = (accent = false) => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return

    if (!audioRef.current) audioRef.current = new AudioContextClass()
    const context = audioRef.current

    if (context.state === 'suspended') context.resume()

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime

    oscillator.type = 'sine'
    oscillator.frequency.value = accent ? 1200 : 800

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.2, now + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)

    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + 0.09)
  }

  const stopMetronome = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    beatRef.current = 0
    setCurrentBeat(0)
    setPlaying(false)
  }

  const startMetronome = async () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return

    if (!audioRef.current) audioRef.current = new AudioContextClass()
    await audioRef.current.resume()

    if (timerRef.current) clearInterval(timerRef.current)

    beatRef.current = 0
    setPlaying(true)

    const tick = () => {
      const nextBeat = beatRef.current % beatsRef.current
      setCurrentBeat(nextBeat + 1)
      playClick(nextBeat === 0)
      beatRef.current += 1
    }

    tick()
    timerRef.current = setInterval(
      tick,
      60000 / bpmRef.current
    )
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      audioRef.current?.close()
    }
  }, [])

  const changeBpm = (value) => {
    setBpm(Math.max(40, Math.min(240, value)))
  }

  return (
    <div className="metronome-page">
      <div className="metronome-intro">
        <span className="eyebrow muted">RHYTHM TRAINER</span>
        <h2>Metronome</h2>
        <p>Jaga tempo dan konsistensi permainan gitarmu.</p>
      </div>

      <div className="metronome-card">
        <span className="bpm-label">TEMPO</span>
        <div className="bpm-display">
          <button onClick={() => changeBpm(bpm - 1)} aria-label="Kurangi tempo">
            <Minus size={20} />
          </button>
          <div>
            <strong>{bpm}</strong>
            <span>BPM</span>
          </div>
          <button onClick={() => changeBpm(bpm + 1)} aria-label="Tambah tempo">
            <Plus size={20} />
          </button>
        </div>

        <input
          className="bpm-slider"
          type="range"
          min="40"
          max="240"
          value={bpm}
          onChange={event => changeBpm(Number(event.target.value))}
          aria-label="Tempo BPM"
        />

        <div className="tempo-presets">
          {[60, 80, 100, 120, 140].map(value => (
            <button
              key={value}
              className={bpm === value ? 'preset active' : 'preset'}
              onClick={() => changeBpm(value)}
            >
              {value}
            </button>
          ))}
        </div>

        <div className="beat-setting">
          <span>Ketukan per birama</span>
          <div>
            {[2, 3, 4, 6].map(value => (
              <button
                key={value}
                className={beats === value ? 'beat-option active' : 'beat-option'}
                onClick={() => setBeats(value)}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="beat-indicators">
          {Array.from({ length: beats }, (_, index) => (
            <div
              key={index}
              className={currentBeat === index + 1 ? 'beat-light active' : 'beat-light'}
            >
              <span>{index + 1}</span>
            </div>
          ))}
        </div>

        <button
          className={playing ? 'metronome-action stop' : 'metronome-action'}
          onClick={playing ? stopMetronome : startMetronome}
        >
          {playing ? <Square size={18} /> : <Play size={18} />}
          {playing ? 'Stop Metronome' : 'Start Metronome'}
        </button>
      </div>
    </div>
  )
}
