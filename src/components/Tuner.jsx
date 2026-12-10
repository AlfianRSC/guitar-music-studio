
import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'
import './Tuner.css'

const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const guitarStrings = [
  { label: 'Senar 6', note: 'E2', frequency: 82.41 },
  { label: 'Senar 5', note: 'A2', frequency: 110.00 },
  { label: 'Senar 4', note: 'D3', frequency: 146.83 },
  { label: 'Senar 3', note: 'G3', frequency: 196.00 },
  { label: 'Senar 2', note: 'B3', frequency: 246.94 },
  { label: 'Senar 1', note: 'E4', frequency: 329.63 },
]

function detectPitch(buffer, sampleRate) {
  const size = buffer.length
  let rms = 0

  for (let i = 0; i < size; i++) {
    rms += buffer[i] * buffer[i]
  }

  rms = Math.sqrt(rms / size)
  if (rms < 0.012) return null

  let bestOffset = -1
  let bestCorrelation = 0

  const minLag = Math.floor(sampleRate / 1000)
  const maxLag = Math.floor(sampleRate / 55)

  for (let lag = minLag; lag <= maxLag; lag++) {
    let correlation = 0

    for (let i = 0; i < size - lag; i++) {
      correlation += Math.abs(buffer[i] - buffer[i + lag])
    }

    correlation = 1 - correlation / (size - lag)

    if (correlation > bestCorrelation) {
      bestCorrelation = correlation
      bestOffset = lag
    }
  }

  if (bestOffset === -1 || bestCorrelation < 0.65) return null
  return sampleRate / bestOffset
}

function getNoteInfo(frequency) {
  const midi = Math.round(69 + 12 * Math.log2(frequency / 440))
  const note = notes[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  const targetFrequency = 440 * Math.pow(2, (midi - 69) / 12)
  const cents = Math.round(1200 * Math.log2(frequency / targetFrequency))

  return { note, octave, cents, targetFrequency }
}

export default function Tuner() {
  const [running, setRunning] = useState(false)
  const [frequency, setFrequency] = useState(null)
  const [noteInfo, setNoteInfo] = useState(null)
  const [error, setError] = useState('')
  const [selectedString, setSelectedString] = useState(null)

  const audioRef = useRef(null)
  const streamRef = useRef(null)
  const analyserRef = useRef(null)
  const frameRef = useRef(null)
  const bufferRef = useRef(null)

  const stopTuner = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current)
    frameRef.current = null

    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null

    audioRef.current?.close()
    audioRef.current = null
    analyserRef.current = null

    setRunning(false)
    setFrequency(null)
    setNoteInfo(null)
  }

  const startTuner = async () => {
    try {
      setError('')

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      const audioContext = new AudioContextClass()
      audioRef.current = audioContext
      await audioContext.resume()

      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 8192
      analyser.smoothingTimeConstant = 0.15
      source.connect(analyser)

      analyserRef.current = analyser
      bufferRef.current = new Float32Array(analyser.fftSize)
      setRunning(true)

      const updatePitch = () => {
        if (!analyserRef.current || !audioRef.current) return

        analyserRef.current.getFloatTimeDomainData(bufferRef.current)
        const pitch = detectPitch(bufferRef.current, audioRef.current.sampleRate)

        if (pitch && pitch >= 55 && pitch <= 1000) {
          setFrequency(pitch)
          setNoteInfo(getNoteInfo(pitch))
        }

        frameRef.current = requestAnimationFrame(updatePitch)
      }

      updatePitch()
    } catch (err) {
      stopTuner()
      setError(
        err.name === 'NotAllowedError'
          ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser.'
          : 'Mikrofon tidak dapat diakses. Periksa perangkat dan izin browser.'
      )
    }
  }

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      streamRef.current?.getTracks().forEach(track => track.stop())
      audioRef.current?.close()
    }
  }, [])

  const cents = noteInfo?.cents ?? 0
  const tuningStatus = !noteInfo
    ? 'Petik salah satu senar'
    : Math.abs(cents) <= 5
      ? 'Nada sudah tepat'
      : cents < 0
        ? 'Terlalu rendah · kencangkan senar'
        : 'Terlalu tinggi · kendurkan senar'

  const markerPosition = Math.max(0, Math.min(100, 50 + cents * 1.2))

  return (
    <div className="tuner-page">
      <div className="tuner-intro">
        <span className="eyebrow muted">CHROMATIC TUNER</span>
        <h2>Guitar Tuner</h2>
        <p>Petik satu senar gitar dan biarkan tuner membaca nadanya.</p>
      </div>

      <div className="tuner-card">
        <div className="tuner-note">
          <span className="tuner-note-label">NOTA TERDETEKSI</span>
          <strong>{noteInfo ? `${noteInfo.note}${noteInfo.octave}` : '—'}</strong>
          <span>{frequency ? `${frequency.toFixed(2)} Hz` : 'Menunggu suara gitar'}</span>
        </div>

        <div className="tuner-meter">
          <div className="meter-labels">
            <span>FLAT</span><span>IN TUNE</span><span>SHARP</span>
          </div>
          <div className="meter-track">
            <div className="meter-center" />
            <div className="meter-marker" style={{ left: `${markerPosition}%` }} />
          </div>
          <div className="cents-value">
            {noteInfo ? `${cents > 0 ? '+' : ''}${cents} cents` : '0 cents'}
          </div>
        </div>

        <div className="tuner-status">{tuningStatus}</div>

        <button
          className="tuner-action"
          onClick={running ? stopTuner : startTuner}
        >
          {running ? <MicOff size={18} /> : <Mic size={18} />}
          {running ? 'Matikan Mikrofon' : 'Aktifkan Mikrofon'}
        </button>

        {error && <p className="tuner-error" role="alert">{error}</p>}
      </div>

      <div className="tuner-strings">
        <h3>Standard Guitar Tuning</h3>
        <div className="tuning-string-grid">
          {guitarStrings.map(string => (
            <button
              key={string.label}
              className={selectedString === string.note ? 'tuning-string selected' : 'tuning-string'}
              onClick={() => setSelectedString(string.note)}
            >
              <strong>{string.note}</strong>
              <span>{string.label}</span>
              <small>{string.frequency.toFixed(2)} Hz</small>
            </button>
          ))}
        </div>
        <p className="tuner-hint">
          {selectedString
            ? `Target senar ${selectedString}. Petik senar tersebut dan cocokkan nada yang terdeteksi.`
            : 'Pilih senar untuk melihat nada targetnya.'}
        </p>
      </div>
    </div>
  )
}
