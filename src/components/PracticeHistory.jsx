
import { useEffect, useState } from 'react'
import {
  Activity,
  AudioLines,
  Clock3,
  Guitar,
  RefreshCw,
  Target,
  Music2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './PracticeHistory.css'

const filters = [
  { id: 'all', label: 'Semua' },
  { id: 'sound_engine', label: 'Sound Engine' },
  { id: 'guitar_tuner', label: 'Guitar Tuner' },
  { id: 'metronome', label: 'Metronome' },
]

const activityInfo = {
  sound_engine: {
    label: 'Sound Engine',
    icon: Guitar,
  },
  guitar_tuner: {
    label: 'Guitar Tuner',
    icon: AudioLines,
  },
  metronome: {
    label: 'Metronome',
    icon: Activity,
  },
}

function formatDate(value) {
  return new Date(value).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatDuration(seconds) {
  const duration = Number(seconds) || 0
  const minutes = Math.floor(duration / 60)
  const remainingSeconds = duration % 60

  if (minutes === 0) return `${remainingSeconds} detik`
  return `${minutes} menit ${remainingSeconds} detik`
}

function getDetails(item) {
  const details = item.details || {}

  if (item.activity_type === 'sound_engine') {
    return [
      details.notes_played != null
        ? `${details.notes_played} nada dimainkan`
        : null,
      details.last_string
        ? `Senar terakhir: ${details.last_string}`
        : null,
      details.last_fret != null
        ? `Fret terakhir: ${details.last_fret}`
        : null,
    ].filter(Boolean)
  }

  if (item.activity_type === 'guitar_tuner') {
    return [
      details.tuning_name
        ? `Tuning: ${details.tuning_name}`
        : null,
      details.tuning_description || null,
      details.mode === 'simulation'
        ? 'Mode: Simulasi'
        : details.mode === 'microphone'
          ? 'Mode: Mikrofon'
          : null,
    ].filter(Boolean)
  }

  if (item.activity_type === 'metronome') {
    return [
      details.bpm != null ? `Tempo: ${details.bpm} BPM` : null,
      details.beats != null
        ? `${details.beats} ketukan per birama`
        : null,
    ].filter(Boolean)
  }

  return []
}

export default function PracticeHistory() {
  const [activities, setActivities] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadHistory = async () => {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError) throw userError
      if (!user) throw new Error('Sesi pengguna tidak ditemukan.')

      const { data, error: fetchError } = await supabase
        .from('practice_progress')
        .select('id, activity_type, title, details, completed_at')
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false })
        .limit(50)

      if (fetchError) throw fetchError

      setActivities(data || [])
    } catch (err) {
      console.error('Gagal memuat riwayat latihan:', err)
      setError('Riwayat latihan gagal dimuat. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const filteredActivities = filter === 'all'
    ? activities
    : activities.filter(item => item.activity_type === filter)

  return (
    <div className="history-page">
      <div className="history-intro">
        <div>
          <span className="eyebrow muted">YOUR ACTIVITY</span>
          <h1>Riwayat Latihan</h1>
          <p>
            Lihat kembali aktivitas dan perjalanan latihan gitarmu.
          </p>
        </div>

        <button
          className="history-refresh"
          onClick={loadHistory}
          disabled={loading}
          aria-label="Muat ulang riwayat"
        >
          <RefreshCw size={17} />
          <span>Muat ulang</span>
        </button>
      </div>

      <div className="history-summary">
        <div className="history-summary-icon">
          <Clock3 size={21} />
        </div>
        <div>
          <span>Total aktivitas tersimpan</span>
          <strong>{activities.length}</strong>
        </div>
      </div>

      <div className="history-filters">
        {filters.map(item => (
          <button
            key={item.id}
            className={filter === item.id ? 'active' : ''}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="history-state">
          <RefreshCw size={24} className="history-loading-icon" />
          <p>Memuat riwayat latihan...</p>
        </div>
      ) : error ? (
        <div className="history-state">
          <p>{error}</p>
          <button onClick={loadHistory}>Coba lagi</button>
        </div>
      ) : filteredActivities.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-icon">
            <Music2 size={30} />
          </div>
          <h3>Belum ada riwayat latihan</h3>
          <p>
            {filter === 'all'
              ? 'Mulai latihan menggunakan Sound Engine, Tuner, atau Metronome. Aktivitasmu akan muncul di sini.'
              : 'Belum ada aktivitas untuk kategori ini.'}
          </p>
        </div>
      ) : (
        <div className="history-list">
          {filteredActivities.map(item => {
            const info = activityInfo[item.activity_type] || {
              label: item.activity_type,
              icon: Target,
            }

            const Icon = info.icon
            const details = getDetails(item)
            const duration = item.details?.duration_seconds

            return (
              <article className="history-item" key={item.id}>
                <div className="history-item-icon">
                  <Icon size={21} />
                </div>

                <div className="history-item-content">
                  <div className="history-item-heading">
                    <div>
                      <span className="history-category">
                        {info.label}
                      </span>
                      <h3>{item.title}</h3>
                    </div>

                    <span className="history-date">
                      {formatDate(item.completed_at)}
                    </span>
                  </div>

                  {details.length > 0 && (
                    <div className="history-details">
                      {details.map((detail, index) => (
                        <span key={index}>{detail}</span>
                      ))}
                    </div>
                  )}

                  {duration != null && (
                    <div className="history-duration">
                      <Clock3 size={13} />
                      {formatDuration(duration)}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
