
import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Activity } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { logPracticeActivity } from '../lib/practiceLogger'
import './Tuner.css'

const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

const tunings = {
  standard: {
    name: 'Standard',
    description: 'E A D G B E',
    strings: [
      { label: 'Senar 6', note: 'E2', frequency: 82.41 },
      { label: 'Senar 5', note: 'A2', frequency: 110.00 },
      { label: 'Senar 4', note: 'D3', frequency: 146.83 },
      { label: 'Senar 3', note: 'G3', frequency: 196.00 },
      { label: 'Senar 2', note: 'B3', frequency: 246.94 },
      { label: 'Senar 1', note: 'E4', frequency: 329.63 },
    ],
  },

  drop_d: {
    name: 'Drop D',
    description: 'D A D G B E',
    strings: [
      { label: 'Senar 6', note: 'D2', frequency: 73.42 },
      { label: 'Senar 5', note: 'A2', frequency: 110.00 },
      { label: 'Senar 4', note: 'D3', frequency: 146.83 },
      { label: 'Senar 3', note: 'G3', frequency: 196.00 },
      { label: 'Senar 2', note: 'B3', frequency: 246.94 },
      { label: 'Senar 1', note: 'E4', frequency: 329.63 },
    ],
  },

  half_step_down: {
    name: 'Half Step Down',
    description: 'Eb Ab Db Gb Bb Eb',
    strings: [
      { label: 'Senar 6', note: 'Eb2', frequency: 77.78 },
      { label: 'Senar 5', note: 'Ab2', frequency: 103.83 },
      { label: 'Senar 4', note: 'Db3', frequency: 138.59 },
      { label: 'Senar 3', note: 'Gb3', frequency: 185.00 },
      { label: 'Senar 2', note: 'Bb3', frequency: 233.08 },
      { label: 'Senar 1', note: 'Eb4', frequency: 311.13 },
    ],
  },

  d_standard: {
    name: 'D Standard',
    description: 'D G C F A D',
    strings: [
      { label: 'Senar 6', note: 'D2', frequency: 73.42 },
      { label: 'Senar 5', note: 'G2', frequency: 98.00 },
      { label: 'Senar 4', note: 'C3', frequency: 130.81 },
      { label: 'Senar 3', note: 'F3', frequency: 174.61 },
      { label: 'Senar 2', note: 'A3', frequency: 220.00 },
      { label: 'Senar 1', note: 'D4', frequency: 293.66 },
    ],
  },
}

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
  const [isSimulation, setIsSimulation] = useState(false)
  const [frequency, setFrequency] = useState(null)
  const [noteInfo, setNoteInfo] = useState(null)
  const [error, setError] = useState('')
  const [selectedString, setSelectedString] = useState(null)

  const [tuningKey, setTuningKey] = useState('standard')
  const [preferencesLoaded, setPreferencesLoaded] = useState(false)

  const audioRef = useRef(null)
  const streamRef = useRef(null)
  const analyserRef = useRef(null)
  const frameRef = useRef(null)
  const bufferRef = useRef(null)
  const simulationRef = useRef(null)
  const simulationIndexRef = useRef(0)

  const sessionStartedAt = useRef(null)
  const sessionTuning = useRef(null)

  const activeTuning = tunings[tuningKey] || tunings.standard
  const guitarStrings = activeTuning.strings

  // Memuat preferensi tuning
  useEffect(() => {
    let isActive = true

    const loadPreferences = async () => {
      if (!isSupabaseConfigured) {
        setPreferencesLoaded(true)
        return
      }

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError

        if (!user) {
          setPreferencesLoaded(true)
          return
        }

        const { data, error: fetchError } = await supabase
          .from('user_preferences')
          .select('preferred_tuning')
          .eq('user_id', user.id)
          .maybeSingle()

        if (fetchError) throw fetchError

        if (
          isActive &&
          data?.preferred_tuning &&
          tunings[data.preferred_tuning]
        ) {
          setTuningKey(data.preferred_tuning)
        }
      } catch (err) {
        console.error('Gagal memuat preferensi tuning:', err)
      } finally {
        if (isActive) setPreferencesLoaded(true)
      }
    }

    loadPreferences()

    return () => {
      isActive = false
    }
  }, [])

  // Menyimpan preferensi tuning
  useEffect(() => {
    if (!preferencesLoaded || !isSupabaseConfigured) return

    const savePreferences = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) return

        const { error: saveError } = await supabase
          .from('user_preferences')
          .update({
            preferred_tuning: tuningKey,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)

        if (saveError) throw saveError
      } catch (err) {
        console.error('Gagal menyimpan preferensi tuning:', err)
      }
    }

    const timeout = setTimeout(savePreferences, 400)

    return () => clearTimeout(timeout)
  }, [tuningKey, preferencesLoaded])

  // Mencatat sesi latihan ke Supabase
  const finishTunerSession = () => {
    if (!sessionStartedAt.current) return

    const durationSeconds = Math.round(
      (Date.now() - sessionStartedAt.current) / 1000
    )

    const tuning = sessionTuning.current

    sessionStartedAt.current = null
    sessionTuning.current = null

    void logPracticeActivity({
      activityType: 'guitar_tuner',
      title: 'Latihan Guitar Tuner',
      details: {
        tuning_key: tuning.key,
        tuning_name: tuning.name,
        tuning_description: tuning.description,
        duration_seconds: durationSeconds,
        mode: tuning.mode,
      },
    })
  }

  // Menghentikan tuner dan membersihkan semua proses
  const stopTuner = () => {
    finishTunerSession()

    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current)
    }

    if (simulationRef.current) {
      clearInterval(simulationRef.current)
    }

    frameRef.current = null
    simulationRef.current = null

    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null

    if (audioRef.current) {
      audioRef.current.close()
      audioRef.current = null
    }

    analyserRef.current = null

    setRunning(false)
    setIsSimulation(false)
    setFrequency(null)
    setNoteInfo(null)
  }

  // Menjalankan tuner menggunakan mikrofon
  const startTuner = async () => {
    try {
      setError('')

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      })

      streamRef.current = stream

      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext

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

      sessionStartedAt.current = Date.now()
      sessionTuning.current = {
        key: tuningKey,
        name: activeTuning.name,
        description: activeTuning.description,
        mode: 'microphone',
      }

      setIsSimulation(false)
      setRunning(true)

      const updatePitch = () => {
        if (!analyserRef.current || !audioRef.current) return

        analyserRef.current.getFloatTimeDomainData(bufferRef.current)

        const pitch = detectPitch(
          bufferRef.current,
          audioRef.current.sampleRate
        )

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
          : 'Mikrofon tidak dapat diakses. Gunakan Mode Simulasi untuk pengujian.'
      )
    }
  }

  // Menjalankan simulasi nada gitar tanpa mikrofon
  const startSimulation = () => {
    setError('')
    stopTuner()

    sessionStartedAt.current = Date.now()
    sessionTuning.current = {
      key: tuningKey,
      name: activeTuning.name,
      description: activeTuning.description,
      mode: 'simulation',
    }

    simulationIndexRef.current = 0
    setIsSimulation(true)
    setRunning(true)

    const simulateNote = () => {
      const strings = activeTuning.strings
      const index = simulationIndexRef.current % strings.length
      const target = strings[index]

      // Variasi kecil agar indikator tuner bergerak
      const variation = [0.997, 1.002, 1.001, 0.998, 1.003, 1][index]
      const simulatedFrequency = target.frequency * variation

      setFrequency(simulatedFrequency)
      setNoteInfo(getNoteInfo(simulatedFrequency))

      simulationIndexRef.current += 1
    }

    simulateNote()

    simulationRef.current = setInterval(simulateNote, 2000)
  }

  // Membersihkan proses ketika komponen ditinggalkan
  useEffect(() => {
    return () => {
      finishTunerSession()

      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
      }

      if (simulationRef.current) {
        clearInterval(simulationRef.current)
      }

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

  const markerPosition = Math.max(
    0,
    Math.min(100, 50 + cents * 1.2)
  )

  const handleTuningChange = event => {
    setTuningKey(event.target.value)
    setSelectedString(null)
  }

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

          <strong>
            {noteInfo
              ? `${noteInfo.note}${noteInfo.octave}`
              : '—'}
          </strong>

          <span>
            {frequency
              ? `${frequency.toFixed(2)} Hz`
              : 'Menunggu suara gitar'}
          </span>
        </div>

        <div className="tuner-meter">
          <div className="meter-labels">
            <span>FLAT</span>
            <span>IN TUNE</span>
            <span>SHARP</span>
          </div>

          <div className="meter-track">
            <div className="meter-center" />
            <div
              className="meter-marker"
              style={{ left: `${markerPosition}%` }}
            />
          </div>

          <div className="cents-value">
            {noteInfo
              ? `${cents > 0 ? '+' : ''}${cents} cents`
              : '0 cents'}
          </div>
        </div>

        <div className="tuner-status">{tuningStatus}</div>

        <div className="tuner-actions">
          <button
            className="tuner-action"
            onClick={running ? stopTuner : startTuner}
          >
            {running && !isSimulation
              ? <MicOff size={18} />
              : <Mic size={18} />}

            {running && !isSimulation
              ? 'Matikan Mikrofon'
              : 'Aktifkan Mikrofon'}
          </button>

          <button
            className="tuner-action"
            onClick={running && isSimulation ? stopTuner : startSimulation}
          >
            {running && isSimulation
              ? <MicOff size={18} />
              : <Activity size={18} />}

            {running && isSimulation
              ? 'Hentikan Simulasi'
              : 'Mulai Simulasi'}
          </button>
        </div>

        {isSimulation && (
          <p className="tuner-hint">
            Mode simulasi aktif. Nada gitar sedang dihasilkan secara otomatis.
          </p>
        )}

        {error && (
          <p className="tuner-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="tuner-strings">
        <h3>Guitar Tuning</h3>

        <div className="tuning-selector">
          <label htmlFor="tuning-select">Pilih jenis tuning</label>

          <select
            id="tuning-select"
            value={tuningKey}
            onChange={handleTuningChange}
            disabled={!preferencesLoaded}
          >
            {Object.entries(tunings).map(([key, tuning]) => (
              <option key={key} value={key}>
                {tuning.name} — {tuning.description}
              </option>
            ))}
          </select>
        </div>

        <div className="tuning-string-grid">
          {guitarStrings.map(string => (
            <button
              key={string.label}
              className={
                selectedString === string.note
                  ? 'tuning-string selected'
                  : 'tuning-string'
              }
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
            : `Tuning aktif: ${activeTuning.name}. Pilih salah satu senar untuk melihat target nadanya.`}
        </p>
      </div>
    </div>
  )
}
