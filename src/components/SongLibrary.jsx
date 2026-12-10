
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

export default function SongLibrary() {
  const [songs, setSongs] = useState([])
  const [user, setUser] = useState(null)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingSong, setEditingSong] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const loadSongs = async () => {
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

      const { data, error: fetchError } = await supabase
        .from('songs')
        .select('*')
        .order('created_at', { ascending: false })

      if (fetchError) throw fetchError

      setSongs(data || [])
    } catch (err) {
      console.error('Gagal memuat perpustakaan lagu:', err)
      setError('Data lagu gagal dimuat. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSongs()
  }, [])

  const filteredSongs = useMemo(() => {
    return songs.filter(song => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'public' && song.visibility === 'public') ||
        (filter === 'private' && song.owner_id === user?.id)

      const keyword = search.trim().toLowerCase()
      const matchesSearch =
        !keyword ||
        song.title.toLowerCase().includes(keyword) ||
        (song.artist || '').toLowerCase().includes(keyword)

      return matchesFilter && matchesSearch
    })
  }, [songs, filter, search, user])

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
      await loadSongs()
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

      await loadSongs()
    } catch (err) {
      console.error('Gagal menghapus lagu:', err)
      setError('Lagu gagal dihapus.')
    }
  }

  return (
    <div className="song-library">
      <div className="song-library-header">
        <div>
          <span className="eyebrow muted">YOUR MUSIC COLLECTION</span>
          <h1>Perpustakaan Lagu</h1>
          <p>
            Simpan lagu, pelajari chord, dan eksplorasi melodi gitar.
          </p>
        </div>

        <button className="song-add-button" onClick={openAddForm}>
          <Plus size={18} />
          Tambah Lagu
        </button>
      </div>

      <div className="song-library-summary">
        <div className="song-summary-icon">
          <Music2 size={22} />
        </div>
        <div>
          <span>Total lagu tersedia</span>
          <strong>{songs.length}</strong>
        </div>
      </div>

      <div className="song-library-toolbar">
        <div className="song-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Cari judul lagu atau artis..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        <button
          className="song-refresh-button"
          onClick={loadSongs}
          disabled={loading}
          title="Muat ulang"
        >
          <RefreshCw size={17} />
        </button>
      </div>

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
          <p>Memuat perpustakaan lagu...</p>
        </div>
      ) : filteredSongs.length === 0 ? (
        <div className="song-library-empty">
          <div className="song-empty-icon">
            <Guitar size={30} />
          </div>
          <h3>
            {search ? 'Lagu tidak ditemukan' : 'Belum ada lagu'}
          </h3>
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
                    {song.source_type === 'catalog'
                      ? 'KATALOG'
                      : 'MANUAL'}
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
                      title={
                        song.visibility === 'public'
                          ? 'Publik'
                          : 'Pribadi'
                      }
                    >
                      {song.visibility === 'public'
                        ? <Globe size={15} />
                        : <Lock size={15} />}
                    </span>
                  </div>

                  <div className="song-card-meta">
                    {song.original_key && (
                      <span>Key: {song.original_key}</span>
                    )}
                    {song.bpm && <span>{song.bpm} BPM</span>}
                    <span>{difficultyLabels[song.difficulty]}</span>
                  </div>

                  {song.description && (
                    <p className="song-card-description">
                      {song.description}
                    </p>
                  )}

                  <div className="song-card-footer">
                    <span>
                      <Clock3 size={13} />
                      {new Date(song.created_at).toLocaleDateString('id-ID')}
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
