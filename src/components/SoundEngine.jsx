
import './SoundEngine.css'
import { useEffect, useRef, useState } from 'react'
import { GuitarAudioEngine } from '../audio/GuitarAudioEngine'
import { logPracticeActivity } from '../lib/practiceLogger'

const strings = [
  { name: 'E', label: 'Senar 6', frequency: '82.41 Hz' },
  { name: 'A', label: 'Senar 5', frequency: '110.00 Hz' },
  { name: 'D', label: 'Senar 4', frequency: '146.83 Hz' },
  { name: 'G', label: 'Senar 3', frequency: '196.00 Hz' },
  { name: 'B', label: 'Senar 2', frequency: '246.94 Hz' },
  { name: 'e', label: 'Senar 1', frequency: '329.63 Hz' },
]

const frets = Array.from({ length: 13 }, (_, i) => i)

export default function SoundEngine() {
  const engine = useRef(null)

  // Data untuk pencatatan sesi latihan
  const sessionStartedAt = useRef(null)
  const notesPlayed = useRef(0)
  const lastPlayed = useRef(null)

  const [fret, setFret] = useState(0)
  const [volume, setVolume] = useState(65)
  const [status, setStatus] = useState('Siap dimainkan')
  const [error, setError] = useState('')
  const [activeString, setActiveString] = useState(null)
  const [activeFret, setActiveFret] = useState(null)

  useEffect(() => {
    engine.current = new GuitarAudioEngine()

    return () => {
      engine.current?.dispose()

      // Simpan satu riwayat ketika sesi berakhir
      if (notesPlayed.current > 0 && sessionStartedAt.current) {
        const durationSeconds = Math.round(
          (Date.now() - sessionStartedAt.current) / 1000
        )

        void logPracticeActivity({
          activityType: 'sound_engine',
          title: 'Latihan Sound Engine',
          details: {
            notes_played: notesPlayed.current,
            last_string: lastPlayed.current.string,
            last_fret: lastPlayed.current.fret,
            duration_seconds: durationSeconds,
          },
        })
      }
    }
  }, [])

  const playString = async (index, selectedFret = fret) => {
    try {
      setError('')
      setFret(selectedFret)
      setActiveString(index)
      setActiveFret(selectedFret)
      engine.current.setVolume(volume / 100)

      await engine.current.playString(index, selectedFret)

      // Hitung hanya petikan yang berhasil dimainkan
      if (!sessionStartedAt.current) {
        sessionStartedAt.current = Date.now()
      }

      notesPlayed.current += 1

      lastPlayed.current = {
        string: strings[index].label,
        fret: selectedFret,
      }

      setStatus(`${strings[index].label} · fret ${selectedFret}`)
    } catch (err) {
      setError(err.message)
      setStatus('Audio tidak tersedia')
    }
  }

  return (
    <div className="sound-engine">
      <div className="sound-title">
        <span>GUITAR SOUND ENGINE</span>
        <h1>Guitar Studio</h1>
        <p>Sentuh senar atau fret untuk memainkan gitar.</p>
      </div>

      <div className="sound-card">
        <div className="guitar-heading">
          <div>
            <h2>Interactive Guitar</h2>
            <p>Standard tuning · E A D G B E</p>
          </div>
          <span className="guitar-live">● READY</span>
        </div>

        <div className="guitar-scroll">
          <div className="guitar">
            <div className="guitar-head">
              <div className="head-tip" />
              <div className="head-wood">
                {strings.map((string, i) => (
                  <div className="tuning-peg" key={i}>
                    <span />
                  </div>
                ))}
              </div>
            </div>

            <div className="fretboard">
              <div className="fret-numbers">
                {frets.map((number) => (
                  <span key={number}>
                    {number === 0 ? 'OPEN' : number}
                  </span>
                ))}
              </div>

              <div className="fretboard-wood">
                {[3, 5, 7, 9, 12].map((number) => (
                  <span
                    key={number}
                    className={`fret-marker marker-${number}`}
                  />
                ))}

                {strings.map((string, stringIndex) => (
                  <div className="guitar-string-row" key={string.label}>
                    <div className="string-label">
                      {string.name}
                    </div>

                    {frets.map((fretNumber) => (
                      <button
                        key={fretNumber}
                        className={[
                          'fret-cell',
                          fretNumber === 0 ? 'open-fret' : '',
                          activeString === stringIndex &&
                          activeFret === fretNumber
                            ? 'string-active'
                            : '',
                        ].join(' ')}
                        onClick={() => playString(stringIndex, fretNumber)}
                        aria-label={`${string.label}, fret ${fretNumber}`}
                        title={`${string.label} - fret ${fretNumber}`}
                      >
                        <span
                          className={`string-wire wire-${stringIndex}`}
                        />
                        {activeString === stringIndex &&
                          activeFret === fretNumber && (
                            <span className="finger-marker" />
                          )}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="guitar-body">
              <div className="body-neck" />
              <div className="sound-hole">
                <div />
              </div>
              <div className="bridge" />
              <div className="body-detail" />
            </div>
          </div>
        </div>

        <div className="guitar-hint">
          <span>← Kepala gitar</span>
          <span>Sentuh posisi fret untuk memetik senar</span>
          <span>Badan gitar →</span>
        </div>

        <div className="selected-note">
          <div>
            <small>POSISI TERPILIH</small>
            <strong>
              {activeString !== null
                ? `${strings[activeString].label} · Fret ${activeFret}`
                : `Fret ${fret}`}
            </strong>
          </div>
          <span>♫</span>
        </div>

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

        <div className="quick-strings">
          <h3>Petik senar langsung</h3>
          <div className="quick-string-grid">
            {strings.map((string, index) => (
              <button
                key={string.label}
                onClick={() => playString(index)}
                className={
                  activeString === index ? 'quick-active' : ''
                }
              >
                <strong>{string.name}</strong>
                <span>{string.label}</span>
                <small>{string.frequency}</small>
              </button>
            ))}
          </div>
        </div>

        <p className="sound-status">{status}</p>
        {error && <p className="sound-error" role="alert">{error}</p>}
      </div>
    </div>
  )
}
