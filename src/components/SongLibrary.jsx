
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Plus,
  Music2,
  Guitar,
  Clock3,
  Trash2,
  Pencil,
  X,
  RefreshCw,
  Globe,
  Lock,
  BookOpen,
  Layers,
  AudioWaveform,
  ChevronDown,
  ChevronUp,
  PlayCircle,
  GraduationCap,
  ListMusic,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './SongLibrary.css'

const emptyForm = {
  title: '',
  artist: '',
  original_key: '',
  tuning: 'Standard',
  bpm: '',
  difficulty: 'beginner',
  source_type: 'manual',
  visibility: 'private',
  description: '',
}

const difficultyLabels = {
  beginner: 'Pemula',
  intermediate: 'Menengah',
  advanced: 'Mahir',
}

const categories = [
  { id: 'songs', label: 'Lagu', icon: Music2 },
  { id: 'chords', label: 'Chord', icon: Guitar },
  { id: 'scales', label: 'Tangga Nada', icon: AudioWaveform },
  { id: 'progressions', label: 'Progresi Chord', icon: Layers },
  { id: 'materials', label: 'Materi Belajar', icon: BookOpen },
]

const getText = (value, fallback = '-') => {
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

const formatDate = (value) => {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const formatJsonList = (value) => {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

const getChordPositions = (chord) => {
  const positions = formatJsonList(chord.positions)
  return positions.map((position) => {
    if (typeof position === 'number') return position
    if (typeof position === 'string') return Number(position)
    if (position && typeof position === 'object') {
      return Number(position.fret ?? position.position ?? position.value ?? -1)
    }
    return -1
  })
}

function ChordDiagram({ chord }) {
  const positions = getChordPositions(chord)
  const fingers = formatJsonList(chord.fingers)
  const hasPositions = positions.length > 0
  const maxFret = Math.max(4, ...positions.filter(value => value > 0))
  const firstFret = maxFret > 4 ? Math.max(1, maxFret - 3) : 1

  return (
    <div className="library-chord-diagram">
      <div className="library-chord-name">
        <strong>{getText(chord.chord_name)}</strong>
        <span>{getText(chord.tuning, 'Standard')}</span>
      </div>

      {hasPositions ? (
        <svg viewBox="0 0 180 145" role="img" aria-label={`Diagram ${chord.chord_name}`}>
          {[0, 1, 2, 3, 4, 5].map(index => (
            <line
              key={`string-${index}`}
              x1={30 + index * 24}
              y1="24"
              x2={30 + index * 24}
              y2="120"
              stroke="currentColor"
              strokeWidth={index === 0 || index === 5 ? 1.8 : 1}
              opacity="0.65"
            />
          ))}

          {[0, 1, 2, 3, 4].map(index => (
            <line
              key={`fret-${index}`}
              x1="30"
              y1={24 + index * 24}
              x2="150"
              y2={24 + index * 24}
              stroke="currentColor"
              strokeWidth={index === 0 && firstFret === 1 ? 3 : 1}
              opacity="0.65"
            />
          ))}

          {positions.slice(0, 6).map((fret, index) => {
            const x = 30 + index * 24
            const finger = fingers[index]
            const isMuted = fret < 0 || Number.isNaN(fret)
            const isOpen = fret === 0
            const visibleFret = fret - firstFret + 1
            const y = 24 + visibleFret * 24 - 12

            if (isMuted) {
              return (
                <text
                  key={`marker-${index}`}
                  x={x}
                  y="15"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="12"
                >
                  ×
                </text>
              )
            }

            if (isOpen) {
              return (
                <circle
                  key={`marker-${index}`}
                  cx={x}
                  cy="12"
                  r="4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              )
            }

            if (visibleFret < 1 || visibleFret > 4) return null

            return (
              <g key={`marker-${index}`}>
                <circle cx={x} cy={y} r="7" fill="#69c9aa" />
                {finger !== undefined && finger !== null && (
                  <text
                    x={x}
                    y={y + 3}
                    textAnchor="middle"
                    fontSize="8"
                    fill="#10251f"
                    fontWeight="bold"
                  >
                    {String(finger)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      ) : (
        <div className="library-chord-no-diagram">
          <Guitar size={25} />
          <span>Diagram belum tersedia</span>
        </div>
      )}

      <span className="library-chord-base">
        {chord.base_fret && Number(chord.base_fret) > 1
          ? `Mulai fret ${chord.base_fret}`
          : 'Posisi dasar'}
      </span>
    </div>
  )
}

export default function SongLibrary() {
  const [activeCategory, setActiveCategory] = useState('songs')

  const [songs, setSongs] = useState([])
  const [chords, setChords] = useState([])
  const [scales, setScales] = useState([])
  const [scalePatterns, setScalePatterns] = useState([])
  const [progressions, setProgressions] = useState([])
  const [progressionChords, setProgressionChords] = useState([])
  const [materials, setMaterials] = useState([])

  const [user, setUser] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingSong, setEditingSong] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [expandedItem, setExpandedItem] = useState(null)

  const loadLibrary = async () => {
    setLoading(true)
    setError('')

    try {
      const {
        data: { user: currentUser },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError) throw userError
      if (!currentUser) throw new Error('Sesi pengguna tidak ditemukan.')

      setUser(currentUser)

      const [
        songsResult,
        chordsResult,
        scalesResult,
        patternsResult,
        progressionsResult,
        progressionChordsResult,
        materialsResult,
      ] = await Promise.all([
        supabase.from('songs').select('*').order('created_at', { ascending: false }),
        supabase.from('chord_shapes').select('*').order('chord_name'),
        supabase.from('music_scales').select('*').order('name'),
        supabase.from('scale_patterns').select('*').order('sequence_order'),
        supabase.from('chord_progressions').select('*').order('title'),
        supabase.from('progression_chords').select('*').order('position'),
        supabase.from('learning_materials').select('*').order('sort_order'),
      ])

      const results = [
        songsResult,
        chordsResult,
        scalesResult,
        patternsResult,
        progressionsResult,
        progressionChordsResult,
        materialsResult,
      ]

      const failedResult = results.find(result => result.error)

      if (failedResult) {
        console.error('Kesalahan pengambilan data perpustakaan:', failedResult.error)
        throw failedResult.error
      }

      setSongs(songsResult.data || [])
      setChords(chordsResult.data || [])
      setScales(scalesResult.data || [])
      setScalePatterns(patternsResult.data || [])
      setProgressions(progressionsResult.data || [])
      setProgressionChords(progressionChordsResult.data || [])
      setMaterials(materialsResult.data || [])
    } catch (err) {
      console.error('Gagal memuat perpustakaan:', err)
      setError(
        'Sebagian data perpustakaan gagal dimuat. Periksa koneksi dan kebijakan akses Supabase, lalu coba muat ulang.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLibrary()
  }, [])

  useEffect(() => {
    setSearch('')
    setExpandedItem(null)
    setFilter('all')
  }, [activeCategory])

  const filteredSongs = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    return songs.filter(song => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'public' && song.visibility === 'public') ||
        (filter === 'private' && song.owner_id === user?.id)

      const matchesSearch =
        !keyword ||
        getText(song.title, '').toLowerCase().includes(keyword) ||
        getText(song.artist, '').toLowerCase().includes(keyword)

      return matchesFilter && matchesSearch
    })
  }, [songs, filter, search, user])

  const filteredChords = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    return chords.filter(chord => {
      const name = getText(chord.chord_name, '').toLowerCase()
      const tuning = getText(chord.tuning, '').toLowerCase()
      return !keyword || name.includes(keyword) || tuning.includes(keyword)
    })
  }, [chords, search])

  const filteredScales = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    return scales.filter(scale => {
      const searchable = [
        scale.name,
        scale.category,
        scale.root_note,
        scale.description,
      ].map(value => getText(value, '').toLowerCase())

      return !keyword || searchable.some(value => value.includes(keyword))
    })
  }, [scales, search])

  const filteredProgressions = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    return progressions.filter(progression => {
      const searchable = [
        progression.title,
        progression.category,
        progression.musical_key,
        progression.mood,
        progression.description,
      ].map(value => getText(value, '').toLowerCase())

      return !keyword || searchable.some(value => value.includes(keyword))
    })
  }, [progressions, search])

  const filteredMaterials = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    return materials.filter(material => {
      const searchable = [
        material.title,
        material.category,
        material.level,
        material.summary,
        material.content,
      ].map(value => getText(value, '').toLowerCase())

      return !keyword || searchable.some(value => value.includes(keyword))
    })
  }, [materials, search])

  const openAddForm = () => {
    setEditingSong(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  const openEditForm = (song) => {
    setEditingSong(song)
    setForm({
      title: song.title || '',
      artist: song.artist || '',
      original_key: song.original_key || '',
      tuning: song.tuning || 'Standard',
      bpm: song.bpm ?? '',
      difficulty: song.difficulty || 'beginner',
      source_type: song.source_type || 'manual',
      visibility: song.visibility || 'private',
      description: song.description || '',
    })
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingSong(null)
    setForm(emptyForm)
  }

  const updateField = (field, value) => {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }))
  }

  const saveSong = async (event) => {
    event.preventDefault()

    if (!form.title.trim()) {
      setError('Judul lagu wajib diisi.')
      return
    }

    if (!user) {
      setError('Sesi pengguna tidak ditemukan.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const payload = {
        title: form.title.trim(),
        artist: form.artist.trim() || 'Unknown Artist',
        original_key: form.original_key.trim() || null,
        tuning: form.tuning,
        bpm: form.bpm === '' ? null : Number(form.bpm),
        difficulty: form.difficulty,
        source_type: form.source_type,
        visibility: form.visibility,
        description: form.description.trim() || null,
        updated_at: new Date().toISOString(),
      }

      let result

      if (editingSong) {
        result = await supabase
          .from('songs')
          .update(payload)
          .eq('id', editingSong.id)
          .eq('owner_id', user.id)
      } else {
        result = await supabase
          .from('songs')
          .insert({
            ...payload,
            owner_id: user.id,
          })
      }

      if (result.error) throw result.error

      closeForm()
      await loadLibrary()
    } catch (err) {
      console.error('Gagal menyimpan lagu:', err)
      setError(err.message || 'Lagu gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const deleteSong = async (song) => {
    const confirmed = window.confirm(
      `Hapus lagu "${song.title}"? Bagian lagu, chord, dan tab yang terkait juga akan terhapus.`
    )

    if (!confirmed) return

    try {
      const { error: deleteError } = await supabase
        .from('songs')
        .delete()
        .eq('id', song.id)
        .eq('owner_id', user.id)

      if (deleteError) throw deleteError

      await loadLibrary()
    } catch (err) {
      console.error('Gagal menghapus lagu:', err)
      setError('Lagu gagal dihapus.')
    }
  }

  const toggleExpanded = (id) => {
    setExpandedItem(previous => previous === id ? null : id)
  }

  const getProgressionItems = (progressionId) => {
    return progressionChords
      .filter(item => item.progression_id === progressionId)
      .sort((a, b) => Number(a.position) - Number(b.position))
  }

  const getScalePatterns = (scaleId) => {
    return scalePatterns
      .filter(pattern => pattern.scale_id === scaleId)
      .sort((a, b) => Number(a.sequence_order) - Number(b.sequence_order))
  }

  const getCategoryCount = (category) => {
    const counts = {
      songs: songs.length,
      chords: chords.length,
      scales: scales.length,
      progressions: progressions.length,
      materials: materials.length,
    }

    return counts[category] || 0
  }

  const getCurrentCount = () => {
    const counts = {
      songs: filteredSongs.length,
      chords: filteredChords.length,
      scales: filteredScales.length,
      progressions: filteredProgressions.length,
      materials: filteredMaterials.length,
    }

    return counts[activeCategory] || 0
  }

  const renderSongs = () => (
    <>
      <div className="song-filters">
        <button
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          Semua Lagu
        </button>
        <button
          className={filter === 'public' ? 'active' : ''}
          onClick={() => setFilter('public')}
        >
          <Globe size={14} /> Katalog Publik
        </button>
        <button
          className={filter === 'private' ? 'active' : ''}
          onClick={() => setFilter('private')}
        >
          <Lock size={14} /> Koleksi Saya
        </button>
      </div>

      {filteredSongs.length === 0 ? (
        <div className="song-library-empty">
          <div className="song-empty-icon">
            <Guitar size={30} />
          </div>
          <h3>{search ? 'Lagu tidak ditemukan' : 'Belum ada lagu'}</h3>
          <p>
            {search
              ? 'Coba gunakan judul atau nama artis yang berbeda.'
              : 'Tambahkan lagu pertama ke perpustakaan Guitar Music Studio.'}
          </p>
          {!search && (
            <button className="song-add-button" onClick={openAddForm}>
              <Plus size={17} /> Tambah Lagu Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="song-grid">
          {filteredSongs.map(song => {
            const isOwner = song.owner_id === user?.id

            return (
              <article className="song-card" key={song.id}>
                <div className="song-card-art">
                  <div className="song-card-art-icon">
                    <Music2 size={34} />
                  </div>
                  <span className="song-card-source">
                    {song.source_type === 'catalog' ? 'KATALOG' : 'MANUAL'}
                  </span>
                </div>

                <div className="song-card-content">
                  <div className="song-card-title-row">
                    <div>
                      <h3>{song.title}</h3>
                      <p>{song.artist}</p>
                    </div>

                    <span
                      className={`song-visibility ${
                        song.visibility === 'public' ? 'public' : 'private'
                      }`}
                      title={song.visibility === 'public' ? 'Publik' : 'Pribadi'}
                    >
                      {song.visibility === 'public'
                        ? <Globe size={15} />
                        : <Lock size={15} />}
                    </span>
                  </div>

                  <div className="song-card-meta">
                    {song.original_key && <span>Key: {song.original_key}</span>}
                    {song.bpm && <span>{song.bpm} BPM</span>}
                    <span>{difficultyLabels[song.difficulty] || 'Umum'}</span>
                  </div>

                  {song.description && (
                    <p className="song-card-description">{song.description}</p>
                  )}

                  <div className="song-card-footer">
                    <span>
                      <Clock3 size={13} />
                      {formatDate(song.created_at)}
                    </span>

                    {isOwner && (
                      <div className="song-card-actions">
                        <button
                          onClick={() => openEditForm(song)}
                          title="Edit lagu"
                          aria-label="Edit lagu"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => deleteSong(song)}
                          title="Hapus lagu"
                          aria-label="Hapus lagu"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )

  const renderChords = () => (
    filteredChords.length === 0 ? (
      <div className="song-library-empty">
        <div className="song-empty-icon"><Guitar size={30} /></div>
        <h3>{search ? 'Chord tidak ditemukan' : 'Belum ada bentuk chord'}</h3>
        <p>
          {search
            ? 'Coba kata kunci atau nama chord lainnya.'
            : 'Data bentuk chord akan ditampilkan di sini setelah tersedia pada tabel chord_shapes.'}
        </p>
      </div>
    ) : (
      <div className="library-chord-grid">
        {filteredChords.map(chord => (
          <article className="library-chord-card" key={chord.id}>
            <ChordDiagram chord={chord} />
            <div className="library-card-bottom">
              <span>{chord.is_public ? 'Publik' : 'Koleksi pengguna'}</span>
              {chord.owner_id === user?.id && <span>Anda</span>}
            </div>
          </article>
        ))}
      </div>
    )
  )

  const renderScales = () => (
    filteredScales.length === 0 ? (
      <div className="song-library-empty">
        <div className="song-empty-icon"><AudioWaveform size={30} /></div>
        <h3>{search ? 'Tangga nada tidak ditemukan' : 'Belum ada tangga nada'}</h3>
        <p>
          {search
            ? 'Coba kata kunci lain.'
            : 'Data tangga nada akan ditampilkan di sini.'}
        </p>
      </div>
    ) : (
      <div className="library-content-grid">
        {filteredScales.map(scale => {
          const patterns = getScalePatterns(scale.id)
          const isExpanded = expandedItem === scale.id
          const intervals = formatJsonList(scale.intervals)

          return (
            <article className="library-info-card" key={scale.id}>
              <div className="library-info-icon"><AudioWaveform size={23} /></div>
              <div className="library-info-main">
                <div className="library-info-heading">
                  <div>
                    <h3>{scale.name}</h3>
                    <p>{getText(scale.category, 'Tangga nada')}</p>
                  </div>
                  <span className="library-level">
                    {difficultyLabels[scale.difficulty] || getText(scale.difficulty, 'Umum')}
                  </span>
                </div>

                <div className="library-card-meta">
                  <span>Nada dasar: {getText(scale.root_note)}</span>
                  {scale.visibility && <span>{scale.visibility === 'public' ? 'Publik' : 'Pribadi'}</span>}
                </div>

                {scale.description && <p className="library-description">{scale.description}</p>}

                {intervals.length > 0 && (
                  <div className="library-intervals">
                    <span>Interval</span>
                    <div>
                      {intervals.map((interval, index) => (
                        <span key={index}>{String(interval)}</span>
                      ))}
                    </div>
                  </div>
                )}

                {patterns.length > 0 && (
                  <button
                    className="library-expand-button"
                    onClick={() => toggleExpanded(scale.id)}
                  >
                    {isExpanded ? 'Tutup pola gitar' : `Lihat pola gitar (${patterns.length})`}
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                )}

                {isExpanded && (
                  <div className="library-pattern-list">
                    {patterns.map(pattern => (
                      <div key={pattern.id}>
                        <span>String {pattern.string_number}</span>
                        <strong>Fret {pattern.fret_number}</strong>
                        <span>{getText(pattern.note_name)}</span>
                        <span>Derajat {getText(pattern.scale_degree)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  )

  const renderProgressions = () => (
    filteredProgressions.length === 0 ? (
      <div className="song-library-empty">
        <div className="song-empty-icon"><Layers size={30} /></div>
        <h3>{search ? 'Progresi tidak ditemukan' : 'Belum ada progresi chord'}</h3>
        <p>
          {search
            ? 'Coba kata kunci lain.'
            : 'Data progresi chord akan ditampilkan di sini.'}
        </p>
      </div>
    ) : (
      <div className="library-content-grid">
        {filteredProgressions.map(progression => {
          const items = getProgressionItems(progression.id)
          const isExpanded = expandedItem === progression.id

          return (
            <article className="library-info-card" key={progression.id}>
              <div className="library-info-icon"><Layers size={23} /></div>
              <div className="library-info-main">
                <div className="library-info-heading">
                  <div>
                    <h3>{progression.title}</h3>
                    <p>{getText(progression.category, 'Progresi chord')}</p>
                  </div>
                  <span className="library-level">
                    {difficultyLabels[progression.difficulty] || getText(progression.difficulty, 'Umum')}
                  </span>
                </div>

                <div className="library-card-meta">
                  {progression.musical_key && <span>Key: {progression.musical_key}</span>}
                  {progression.mood && <span>{progression.mood}</span>}
                  {progression.visibility && <span>{progression.visibility === 'public' ? 'Publik' : 'Pribadi'}</span>}
                </div>

                {progression.description && (
                  <p className="library-description">{progression.description}</p>
                )}

                <div className="library-progression-preview">
                  {items.length > 0
                    ? items.map(item => (
                      <span key={item.id}>{getText(item.chord_name)}</span>
                    ))
                    : <span>Detail chord belum tersedia</span>}
                </div>

                {items.length > 0 && (
                  <button
                    className="library-expand-button"
                    onClick={() => toggleExpanded(progression.id)}
                  >
                    {isExpanded ? 'Tutup detail progresi' : 'Lihat detail progresi'}
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                )}

                {isExpanded && (
                  <div className="library-pattern-list">
                    {items.map(item => (
                      <div key={item.id}>
                        <span>Posisi {item.position}</span>
                        <strong>{item.chord_name}</strong>
                        <span>{getText(item.roman_numeral, '')}</span>
                        <span>{getText(item.beats, '?')} ketuk</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  )

  const renderMaterials = () => (
    filteredMaterials.length === 0 ? (
      <div className="song-library-empty">
        <div className="song-empty-icon"><BookOpen size={30} /></div>
        <h3>{search ? 'Materi tidak ditemukan' : 'Belum ada materi belajar'}</h3>
        <p>
          {search
            ? 'Coba kata kunci lainnya.'
            : 'Materi belajar akan ditampilkan di sini.'}
        </p>
      </div>
    ) : (
      <div className="library-content-grid">
        {filteredMaterials.map(material => {
          const isExpanded = expandedItem === material.id

          return (
            <article className="library-info-card material-card" key={material.id}>
              <div className="library-info-icon"><GraduationCap size={23} /></div>
              <div className="library-info-main">
                <div className="library-info-heading">
                  <div>
                    <h3>{material.title}</h3>
                    <p>{getText(material.category, 'Materi gitar')}</p>
                  </div>
                  <span className="library-level">
                    {getText(material.level, 'Umum')}
                  </span>
                </div>

                <div className="library-card-meta">
                  {material.estimated_minutes && (
                    <span>{material.estimated_minutes} menit belajar</span>
                  )}
                  {material.visibility && (
                    <span>{material.visibility === 'public' ? 'Publik' : 'Pribadi'}</span>
                  )}
                </div>

                {material.summary && <p className="library-description">{material.summary}</p>}

                {material.content && (
                  <>
                    <button
                      className="library-expand-button"
                      onClick={() => toggleExpanded(material.id)}
                    >
                      {isExpanded ? 'Tutup materi' : 'Baca materi'}
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>

                    {isExpanded && (
                      <div className="library-material-content">
                        {material.content}
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          )
        })}
      </div>
    )
  )

  const categoryTitles = {
    songs: {
      title: 'Perpustakaan Lagu',
      description: 'Temukan lagu, pelajari chord, dan eksplorasi melodi gitar.',
      search: 'Cari judul lagu atau artis...',
    },
    chords: {
      title: 'Kamus Chord Gitar',
      description: 'Pelajari bentuk dan posisi chord pada fretboard gitar.',
      search: 'Cari nama chord atau tuning...',
    },
    scales: {
      title: 'Tangga Nada',
      description: 'Pelajari pola interval dan posisi tangga nada gitar.',
      search: 'Cari tangga nada, kategori, atau nada dasar...',
    },
    progressions: {
      title: 'Progresi Chord',
      description: 'Eksplorasi rangkaian chord dan hubungan harmoninya.',
      search: 'Cari progresi, kategori, atau suasana...',
    },
    materials: {
      title: 'Materi Belajar',
      description: 'Tingkatkan kemampuan gitar melalui materi pembelajaran.',
      search: 'Cari judul atau isi materi...',
    },
  }

  const currentCategory = categoryTitles[activeCategory]

  return (
    <div className="song-library">
      <div className="song-library-header">
        <div>
          <span className="eyebrow muted">GUITAR MUSIC STUDIO</span>
          <h1>{currentCategory.title}</h1>
          <p>{currentCategory.description}</p>
        </div>

        {activeCategory === 'songs' && (
          <button className="song-add-button" onClick={openAddForm}>
            <Plus size={18} />
            Tambah Lagu
          </button>
        )}
      </div>

      <div className="library-category-tabs">
        {categories.map(category => {
          const Icon = category.icon

          return (
            <button
              key={category.id}
              className={activeCategory === category.id ? 'active' : ''}
              onClick={() => setActiveCategory(category.id)}
            >
              <Icon size={17} />
              <span>{category.label}</span>
              <small>{getCategoryCount(category.id)}</small>
            </button>
          )
        })}
      </div>

      <div className="song-library-summary">
        <div className="song-summary-icon">
          {activeCategory === 'songs' && <Music2 size={22} />}
          {activeCategory === 'chords' && <Guitar size={22} />}
          {activeCategory === 'scales' && <AudioWaveform size={22} />}
          {activeCategory === 'progressions' && <Layers size={22} />}
          {activeCategory === 'materials' && <BookOpen size={22} />}
        </div>
        <div>
          <span>Data tersedia pada kategori ini</span>
          <strong>{getCategoryCount(activeCategory)}</strong>
        </div>
      </div>

      <div className="song-library-toolbar">
        <div className="song-search">
          <Search size={18} />
          <input
            type="search"
            placeholder={currentCategory.search}
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <button
          className="song-refresh-button"
          onClick={loadLibrary}
          disabled={loading}
          title="Muat ulang semua data"
        >
          <RefreshCw className={loading ? 'song-spin' : ''} size={17} />
        </button>
      </div>

      {error && (
        <div className="song-error">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Tutup pesan">
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="song-library-state">
          <RefreshCw className="song-spin" size={25} />
          <p>Memuat perpustakaan musik...</p>
        </div>
      ) : (
        <>
          <div className="library-result-count">
            Menampilkan <strong>{getCurrentCount()}</strong> data
          </div>

          {activeCategory === 'songs' && renderSongs()}
          {activeCategory === 'chords' && renderChords()}
          {activeCategory === 'scales' && renderScales()}
          {activeCategory === 'progressions' && renderProgressions()}
          {activeCategory === 'materials' && renderMaterials()}
        </>
      )}

      {showForm && (
        <div className="song-modal-overlay" onClick={closeForm}>
          <div
            className="song-modal"
            onClick={event => event.stopPropagation()}
          >
            <div className="song-modal-header">
              <div>
                <span className="eyebrow muted">SONG INFORMATION</span>
                <h2>{editingSong ? 'Edit Lagu' : 'Tambah Lagu'}</h2>
              </div>
              <button onClick={closeForm} aria-label="Tutup">
                <X size={21} />
              </button>
            </div>

            <form onSubmit={saveSong}>
              <label>
                Judul Lagu *
                <input
                  type="text"
                  value={form.title}
                  onChange={event => updateField('title', event.target.value)}
                  placeholder="Contoh: Nama Lagu"
                  required
                />
              </label>

              <label>
                Nama Artis
                <input
                  type="text"
                  value={form.artist}
                  onChange={event => updateField('artist', event.target.value)}
                  placeholder="Nama penyanyi atau band"
                />
              </label>

              <div className="song-form-row">
                <label>
                  Nada Dasar
                  <input
                    type="text"
                    value={form.original_key}
                    onChange={event => updateField('original_key', event.target.value)}
                    placeholder="Contoh: G"
                  />
                </label>

                <label>
                  BPM
                  <input
                    type="number"
                    min="20"
                    max="300"
                    value={form.bpm}
                    onChange={event => updateField('bpm', event.target.value)}
                    placeholder="90"
                  />
                </label>
              </div>

              <label>
                Tuning Gitar
                <select
                  value={form.tuning}
                  onChange={event => updateField('tuning', event.target.value)}
                >
                  <option value="Standard">Standard (E A D G B E)</option>
                  <option value="Drop D">Drop D</option>
                  <option value="Half Step Down">Half Step Down</option>
                  <option value="D Standard">D Standard</option>
                  <option value="Other">Lainnya</option>
                </select>
              </label>

              <label>
                Tingkat Kesulitan
                <select
                  value={form.difficulty}
                  onChange={event => updateField('difficulty', event.target.value)}
                >
                  <option value="beginner">Pemula</option>
                  <option value="intermediate">Menengah</option>
                  <option value="advanced">Mahir</option>
                </select>
              </label>

              <label>
                Sumber Lagu
                <select
                  value={form.source_type}
                  onChange={event => updateField('source_type', event.target.value)}
                >
                  <option value="manual">Input Manual</option>
                  <option value="catalog">Katalog Lagu</option>
                </select>
              </label>

              <label>
                Akses Lagu
                <select
                  value={form.visibility}
                  onChange={event => updateField('visibility', event.target.value)}
                >
                  <option value="private">Pribadi — hanya saya</option>
                  <option value="public">Publik — semua pengguna</option>
                </select>
              </label>

              <label>
                Deskripsi
                <textarea
                  rows="3"
                  value={form.description}
                  onChange={event => updateField('description', event.target.value)}
                  placeholder="Catatan atau informasi tambahan tentang lagu..."
                />
              </label>

              <div className="song-modal-actions">
                <button
                  type="button"
                  className="song-cancel-button"
                  onClick={closeForm}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="song-save-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Menyimpan...'
                    : editingSong
                      ? 'Simpan Perubahan'
                      : 'Simpan Lagu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
