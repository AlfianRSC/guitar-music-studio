import './SoundEngine.css'
import { useEffect, useRef, useState } from 'react'
import { GuitarAudioEngine } from '../audio/GuitarAudioEngine'

const strings = [
  { name: 'E', label: 'Senar 6', frequency: '82.41 Hz' },
  { name: 'A', label: 'Senar 5', frequency: '110.00 Hz' },
  { name: 'D', label: 'Senar 4', frequency: '146.83 Hz' },
  { name: 'G', label: 'Senar 3', frequency: '196.00 Hz' },
  { name: 'B', label: 'Senar 2', frequency: '246.94 Hz' },
  { name: 'e', label: 'Senar 1', frequency: '329.63 Hz' },
]

export default function SoundEngine() {
  const engine = useRef(null)
  const [fret, setFret] = useState(0)
  const [volume, setVolume] = useState(65)
  const [status, setStatus] = useState('Siap dimainkan')
  const [error, setError] = useState('')

  useEffect(() => {
    engine.current = new GuitarAudioEngine()

    return () => engine.current?.dispose()
  }, [])

  const playString = async (index) => {
    try {
      setError('')
      engine.current.setVolume(volume / 100)
      await engine.current.playString(index, fret)
      setStatus(`${strings[index].label} · fret ${fret}`)
    } catch (err) {
      setError(err.message)
      setStatus('Audio tidak tersedia')
    }
  }

  return (
    <div className="sound-engine">
      <div className="sound-title">
        <span>GUITAR SOUND ENGINE</span>
        <h1>Uji Suara Gitar</h1>
        <p>Standard tuning · E A D G B E</p>
      </div>

      <div className="sound-card">
        <h2>Senar gitar</h2>

        {strings.map((string, index) => (
          <button
            key={string.label}
            className="string-button"
            onClick={() => playString(index)}
          >
            <strong>{string.name}</strong>
            <span>{string.label}</span>
            <small>{string.frequency}</small>
            <span>▶</span>
          </button>
        ))}

        <div className="sound-control">
          <label>Posisi fret: {fret}</label>
          <input
            type="range"
            min="0"
            max="12"
            value={fret}
            onChange={(e) => setFret(Number(e.target.value))}
          />

          <label>Volume: {volume}%</label>
          <input
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => {
              const value = Number(e.target.value)
              setVolume(value)
              engine.current?.setVolume(value / 100)
            }}
          />
        </div>

        <p className="sound-status">{status}</p>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  )
}
