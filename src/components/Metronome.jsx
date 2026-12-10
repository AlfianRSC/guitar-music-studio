
import { useEffect, useRef, useState } from 'react'
import { Play, Square, Minus, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { logPracticeActivity } from '../lib/practiceLogger'
import './Metronome.css'

export default function Metronome() {
  const [bpm, setBpm] = useState(90)
  const [beats, setBeats] = useState(4)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [preferencesLoaded, setPreferencesLoaded] = useState(false)

  const timerRef = useRef(null)
  const audioRef = useRef(null)
  const beatRef = useRef(0)
  const bpmRef = useRef(bpm)
  const beatsRef = useRef(beats)

  // Referensi untuk pencatatan riwayat latihan
  const sessionStartedAt = useRef(null)
  const sessionSettings = useRef({ bpm: 90, beats: 4 })

  // Memuat preferensi dari Supabase
  useEffect(() => {
    let active = true

    const loadPreferences = async () => {
      try {
        if (!supabase) {
          throw new Error('Supabase belum dikonfigurasi.')
        }

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) return

        const { data, error } = await supabase
          .from('user_preferences')
          .select('metronome_bpm, beats_per_bar')
          .eq('user_id', user.id)
          .maybeSingle()

        if (error) throw error

        if (active && data) {
          if (data.metronome_bpm != null) {
            setBpm(data.metronome_bpm)
          }

          if (data.beats_per_bar != null) {
            setBeats(data.beats_per_bar)
          }
        }
      } catch (error) {
        console.error(
          'Gagal memuat preferensi metronome:',
          error
        )
      } finally {
        if (active) setPreferencesLoaded(true)
      }
    }

    loadPreferences()

    return () => {
      active = false
    }
  }, [])

  // Menyimpan preferensi ke Supabase
  useEffect(() => {
    if (!preferencesLoaded || !supabase) return

    const savePreferences = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) return

        const { error } = await supabase
          .from('user_preferences')
          .upsert(
            {
              user_id: user.id,
              metronome_bpm: bpm,
              beats_per_bar: beats,
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'user_id',
            }
          )

        if (error) throw error

        console.log('Preferensi metronome berhasil disimpan.')
      } catch (error) {
        console.error(
          'Gagal menyimpan preferensi metronome:',
          error
        )
      }
    }

    savePreferences()
  }, [bpm, beats, preferencesLoaded])

  // Mencatat satu sesi latihan ke Supabase
  const finishMetronomeSession = () => {
    const startedAt = sessionStartedAt.current

    // Mencegah pencatatan ganda
    if (!startedAt) return

    sessionStartedAt.current = null

    const finishedAt = Date.now()
    const durationSeconds = Math.max(
      1,
      Math.round((finishedAt - startedAt) / 1000)
    )

    const sessionBpm = sessionSettings.current.bpm
    const sessionBeats = sessionSettings.current.beats

    logPracticeActivity({
      activityType: 'metronome',
      title: `Latihan Metronome - ${sessionBpm} BPM`,
      details: {
        bpm: sessionBpm,
        beats_per_bar: sessionBeats,
        duration_seconds: durationSeconds,
        started_at: new Date(startedAt).toISOString(),
        finished_at: new Date(finishedAt).toISOString(),
      },
    })
  }

  // Sinkronisasi nilai tempo dan ketukan
  useEffect(() => {
    bpmRef.current = bpm
    beatsRef.current = beats

    if (playing) {
      stopMetronome()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, beats])

  // Menghasilkan suara ketukan
  const playClick = (accent = false) => {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) return

    if (!audioRef.current) {
      audioRef.current = new AudioContextClass()
    }

    const context = audioRef.current

    if (context.state === 'suspended') {
      context.resume()
    }

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime

    oscillator.type = 'sine'
    oscillator.frequency.value = accent ? 1200 : 800

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(
      accent ? 0.35 : 0.2,
      now + 0.005
    )
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + 0.08
    )

    oscillator.connect(gain)
    gain.connect(context.destination)

    oscillator.start(now)
    oscillator.stop(now + 0.09)
  }

  // Menghentikan metronome
  const stopMetronome = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    timerRef.current = null
    beatRef.current = 0
    setCurrentBeat(0)
    setPlaying(false)

    finishMetronomeSession()
  }

  // Menjalankan metronome
  const startMetronome = async () => {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) {
      console.error('Browser tidak mendukung Web Audio API.')
      return
    }

    if (!audioRef.current) {
      audioRef.current = new AudioContextClass()
    }

    await audioRef.current.resume()

    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    beatRef.current = 0

    // Menyimpan waktu mulai dan pengaturan sesi
    sessionStartedAt.current = Date.now()

    sessionSettings.current = {
      bpm: bpmRef.current,
      beats: beatsRef.current,
    }

    setPlaying(true)

    const tick = () => {
      const nextBeat =
        beatRef.current % beatsRef.current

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

  // Membersihkan audio dan mencatat sesi saat komponen ditutup
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }

      finishMetronomeSession()
      audioRef.current?.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const changeBpm = (value) => {
    setBpm(Math.max(40, Math.min(240, value)))
  }

  return (
    <div className="metronome-page">
      <div className="metronome-intro">
        <span className="eyebrow muted">
          RHYTHM TRAINER
        </span>
        <h2>Metronome</h2>
        <p>
          Jaga tempo dan konsistensi permainan gitarmu.
        </p>
      </div>

      <div className="metronome-card">
        <span className="bpm-label">TEMPO</span>

        <div className="bpm-display">
          <button
            onClick={() => changeBpm(bpm - 1)}
            aria-label="Kurangi tempo"
          >
            <Minus size={20} />
          </button>

          <div>
            <strong>{bpm}</strong>
            <span>BPM</span>
          </div>

          <button
            onClick={() => changeBpm(bpm + 1)}
            aria-label="Tambah tempo"
          >
            <Plus size={20} />
          </button>
        </div>

        <input
          className="bpm-slider"
          type="range"
          min="40"
          max="240"
          value={bpm}
          onChange={event =>
            changeBpm(Number(event.target.value))
          }
          aria-label="Tempo BPM"
        />

        <div className="tempo-presets">
          {[60, 80, 100, 120, 140].map(value => (
            <button
              key={value}
              className={
                bpm === value ? 'preset active' : 'preset'
              }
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
                className={
                  beats === value
                    ? 'beat-option active'
                    : 'beat-option'
                }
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
              className={
                currentBeat === index + 1
                  ? 'beat-light active'
                  : 'beat-light'
              }
            >
              <span>{index + 1}</span>
            </div>
          ))}
        </div>

        <button
          className={
            playing
              ? 'metronome-action stop'
              : 'metronome-action'
          }
          onClick={
            playing ? stopMetronome : startMetronome
          }
        >
          {playing
            ? <Square size={18} />
            : <Play size={18} />}

          {playing
            ? 'Stop Metronome'
            : 'Start Metronome'}
        </button>
      </div>
    </div>
  )
}
