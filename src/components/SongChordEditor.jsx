
import { useMemo, useState } from 'react'
import {
  Plus, Pencil, Trash2, X, Save, RefreshCw, Guitar,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './SongChordEditor.css'

const emptyForm = sectionId => ({
  section_id: sectionId || '',
  chord_name: '',
  bar_number: 1,
  beats: 4,
  position: 1,
})

export default function SongChordEditor({
  song,
  sections = [],
  chords = [],
  onSaved,
}) {
  const sortedSections = useMemo(
    () => [...sections].sort(
      (a, b) => Number(a.position || 0) - Number(b.position || 0)
    ),
    [sections]
  )

  const [form, setForm] = useState(() =>
    emptyForm(sortedSections[0]?.id)
  )
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const sortedChords = useMemo(
    () => [...chords].sort((a, b) => {
      const sectionA = sortedSections.findIndex(
        section => section.id === a.section_id
      )
      const sectionB = sortedSections.findIndex(
        section => section.id === b.section_id
      )

      if (sectionA !== sectionB) return sectionA - sectionB

      const barDifference =
        Number(a.bar_number || 0) - Number(b.bar_number || 0)

      if (barDifference !== 0) return barDifference

      return Number(a.position || 0) - Number(b.position || 0)
    }),
    [chords, sortedSections]
  )

  const updateField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  const resetForm = () => {
    setForm(emptyForm(sortedSections[0]?.id))
    setEditingId(null)
    setError('')
  }

  const startEditing = chord => {
    setEditingId(chord.id)
    setForm({
      section_id: chord.section_id,
      chord_name: chord.chord_name || '',
      bar_number: Number(chord.bar_number) || 1,
      beats: Number(chord.beats) || 4,
      position: Number(chord.position) || 1,
    })
    setError('')
    setSuccess('')
  }

  const saveChord = async event => {
    event.preventDefault()

    if (!form.section_id) {
      setError('Pilih bagian lagu terlebih dahulu.')
      return
    }

    if (!form.chord_name.trim()) {
      setError('Nama chord wajib diisi.')
      return
    }

    const barNumber = Number(form.bar_number)
    const beats = Number(form.beats)
    const position = Number(form.position)

    if (!Number.isInteger(barNumber) || barNumber < 1) {
      setError('Nomor bar harus berupa angka minimal 1.')
      return
    }

    if (!Number.isFinite(beats) || beats <= 0) {
      setError('Jumlah ketukan harus lebih besar dari 0.')
      return
    }

    if (!Number.isInteger(position) || position < 1) {
      setError('Posisi chord harus berupa angka minimal 1.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        section_id: form.section_id,
        chord_name: form.chord_name.trim(),
        bar_number: barNumber,
        beats,
        position,
      }

      const result = editingId
        ? await supabase
            .from('song_chords')
            .update(payload)
            .eq('id', editingId)
            .eq('section_id', form.section_id)
        : await supabase
            .from('song_chords')
            .insert(payload)

      if (result.error) throw result.error

      setSuccess(
        editingId
          ? 'Chord berhasil diperbarui.'
          : 'Chord berhasil ditambahkan.'
      )

      setEditingId(null)
      setForm(emptyForm(form.section_id))

      if (onSaved) await onSaved()
    } catch (err) {
      console.error('Gagal menyimpan chord:', err)
      setError(err.message || 'Chord gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const deleteChord = async chord => {
    const confirmed = window.confirm(
      `Hapus chord ${chord.chord_name} dari lagu ini?`
    )

    if (!confirmed) return

    setDeletingId(chord.id)
    setError('')
    setSuccess('')

    try {
      const { error: deleteError } = await supabase
        .from('song_chords')
        .delete()
        .eq('id', chord.id)
        .eq('section_id', chord.section_id)

      if (deleteError) throw deleteError

      if (editingId === chord.id) {
        setEditingId(null)
        setForm(emptyForm(sortedSections[0]?.id))
      }

      setSuccess('Chord berhasil dihapus.')

      if (onSaved) await onSaved()
    } catch (err) {
      console.error('Gagal menghapus chord:', err)
      setError(err.message || 'Chord gagal dihapus.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="song-chord-editor">
      <div className="song-chord-editor-heading">
        <div className="song-chord-editor-icon">
          <Guitar size={22} />
        </div>

        <div>
          <span>CHORD ARRANGEMENT</span>
          <h2>Editor Chord Lagu</h2>
          <p>Atur progresi chord pada setiap bagian lagu.</p>
        </div>
      </div>

      <div className="song-chord-editor-list">
        <div className="song-chord-editor-list-heading">
          <strong>Daftar Chord</strong>
          <span>{chords.length} chord</span>
        </div>

        {sortedSections.length === 0 ? (
          <div className="song-chord-editor-empty">
            Tambahkan bagian lagu terlebih dahulu melalui Editor Struktur Lagu.
          </div>
        ) : sortedChords.length === 0 ? (
          <div className="song-chord-editor-empty">
            Belum ada chord. Tambahkan chord pertama melalui formulir di bawah.
          </div>
        ) : (
          sortedChords.map(chord => {
            const section = sortedSections.find(
              item => item.id === chord.section_id
            )

            return (
              <div className="song-chord-editor-item" key={chord.id}>
                <div className="song-chord-editor-name">
                  <strong>{chord.chord_name}</strong>
                  <span>
                    {section?.label || 'Bagian lagu'} · Bar {chord.bar_number}
                    {' · '}{chord.beats} ketuk · Posisi {chord.position}
                  </span>
                </div>

                <div className="song-chord-editor-actions">
                  <button
                    type="button"
                    title="Edit chord"
                    aria-label={`Edit chord ${chord.chord_name}`}
                    onClick={() => startEditing(chord)}
                    disabled={saving || Boolean(deletingId)}
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    title="Hapus chord"
                    aria-label={`Hapus chord ${chord.chord_name}`}
                    onClick={() => deleteChord(chord)}
                    disabled={saving || Boolean(deletingId)}
                  >
                    {deletingId === chord.id
                      ? <RefreshCw className="song-chord-spin" size={16} />
                      : <Trash2 size={16} />}
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {sortedSections.length > 0 && (
        <form className="song-chord-editor-form" onSubmit={saveChord}>
          <div className="song-chord-editor-form-heading">
            <h3>{editingId ? 'Edit Chord' : 'Tambah Chord'}</h3>

            {editingId && (
              <button
                type="button"
                className="song-chord-cancel"
                onClick={resetForm}
              >
                <X size={15} />
                Batal
              </button>
            )}
          </div>

          <div className="song-chord-editor-fields">
            <label>
              Bagian Lagu
              <select
  value={form.section_id}
  disabled={Boolean(editingId)}
                onChange={event =>
                  updateField('section_id', event.target.value)
                }
                required
              >
                {sortedSections.map(section => (
                  <option key={section.id} value={section.id}>
                    {section.label || section.section_type}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Nama Chord
              <input
                type="text"
                value={form.chord_name}
                onChange={event =>
                  updateField('chord_name', event.target.value)
                }
                placeholder="Contoh: C, Am, G7"
                required
              />
            </label>

            <label>
              Nomor Bar
              <input
                type="number"
                min="1"
                step="1"
                value={form.bar_number}
                onChange={event =>
                  updateField('bar_number', event.target.value)
                }
                required
              />
            </label>

            <label>
              Jumlah Ketukan
              <input
                type="number"
                min="0.25"
                step="0.25"
                value={form.beats}
                onChange={event =>
                  updateField('beats', event.target.value)
                }
                required
              />
            </label>

            <label>
              Posisi Chord
              <input
                type="number"
                min="1"
                step="1"
                value={form.position}
                onChange={event =>
                  updateField('position', event.target.value)
                }
                required
              />
            </label>
          </div>

          {error && (
            <div className="song-chord-message error">{error}</div>
          )}

          {success && (
            <div className="song-chord-message success">{success}</div>
          )}

          <button
            type="submit"
            className="song-chord-save"
            disabled={saving || Boolean(deletingId)}
          >
            {saving ? (
              <>
                <RefreshCw className="song-chord-spin" size={17} />
                Menyimpan...
              </>
            ) : (
              <>
                {editingId ? <Save size={17} /> : <Plus size={17} />}
                {editingId ? 'Simpan Perubahan' : 'Tambah Chord'}
              </>
            )}
          </button>
        </form>
      )}
    </section>
  )
}
