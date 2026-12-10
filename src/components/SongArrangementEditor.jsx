
import { useState } from 'react'
import {
  Plus, Pencil, Trash2, X, Save, RefreshCw, ListMusic,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './SongArrangementEditor.css'

const sectionTypes = [
  { value: 'intro', label: 'Intro' },
  { value: 'verse', label: 'Verse' },
  { value: 'pre_chorus', label: 'Pre-Chorus' },
  { value: 'chorus', label: 'Chorus' },
  { value: 'bridge', label: 'Bridge' },
  { value: 'solo', label: 'Solo' },
  { value: 'outro', label: 'Outro' },
  { value: 'other', label: 'Bagian Lain' },
]

const createEmptyForm = position => ({
  section_type: 'verse',
  label: '',
  position,
  notes: '',
})

export default function SongArrangementEditor({
  song,
  sections = [],
  onSaved,
}) {
  const [form, setForm] = useState(() => createEmptyForm(sections.length + 1))
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const updateField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
  }

  const resetForm = () => {
    setForm(createEmptyForm(sections.length + 1))
    setEditingId(null)
    setError('')
  }

  const startEditing = section => {
    setEditingId(section.id)
    setForm({
      section_type: section.section_type || 'other',
      label: section.label || '',
      position: Number(section.position) || 1,
      notes: section.notes || '',
    })
    setError('')
    setSuccess('')
  }

  const saveSection = async event => {
    event.preventDefault()

    if (!form.label.trim()) {
      setError('Nama bagian lagu wajib diisi.')
      return
    }

    const position = Number(form.position)

    if (!Number.isInteger(position) || position < 1) {
      setError('Urutan bagian harus berupa angka minimal 1.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const payload = {
        section_type: form.section_type,
        label: form.label.trim(),
        position,
        notes: form.notes.trim() || null,
      }

      const result = editingId
        ? await supabase
            .from('song_sections')
            .update(payload)
            .eq('id', editingId)
            .eq('song_id', song.id)
        : await supabase
            .from('song_sections')
            .insert({
              ...payload,
              song_id: song.id,
            })

      if (result.error) throw result.error

      setSuccess(
        editingId
          ? 'Bagian lagu berhasil diperbarui.'
          : 'Bagian lagu berhasil ditambahkan.'
      )

      setEditingId(null)
      setForm(createEmptyForm(sections.length + (editingId ? 0 : 2)))

      if (onSaved) await onSaved()
    } catch (err) {
      console.error('Gagal menyimpan bagian lagu:', err)
      setError(err.message || 'Bagian lagu gagal disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const deleteSection = async section => {
    const confirmed = window.confirm(
      `Hapus bagian "${section.label || section.section_type}" beserta chord dan tablature di dalamnya?`
    )

    if (!confirmed) return

    setDeletingId(section.id)
    setError('')
    setSuccess('')

    try {
      const { error: chordError } = await supabase
        .from('song_chords')
        .delete()
        .eq('section_id', section.id)

      if (chordError) throw chordError

      const { error: tabError } = await supabase
        .from('song_tabs')
        .delete()
        .eq('section_id', section.id)

      if (tabError) throw tabError

      const { error: sectionError } = await supabase
        .from('song_sections')
        .delete()
        .eq('id', section.id)
        .eq('song_id', song.id)

      if (sectionError) throw sectionError

      if (editingId === section.id) {
        setEditingId(null)
        setForm(createEmptyForm(sections.length))
      }

      setSuccess('Bagian lagu berhasil dihapus.')

      if (onSaved) await onSaved()
    } catch (err) {
      console.error('Gagal menghapus bagian lagu:', err)
      setError(
        err.message || 'Bagian lagu gagal dihapus. Periksa kebijakan akses Supabase.'
      )
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="arrangement-editor">
      <div className="arrangement-editor-heading">
        <div className="arrangement-editor-icon">
          <ListMusic size={22} />
        </div>

        <div>
          <span className="arrangement-editor-eyebrow">
            SONG ARRANGEMENT
          </span>
          <h2>Editor Struktur Lagu</h2>
          <p>Atur bagian-bagian lagu dan urutan aransemennya.</p>
        </div>
      </div>

      <div className="arrangement-editor-list">
        <div className="arrangement-editor-list-heading">
          <strong>Daftar Bagian Lagu</strong>
          <span>{sections.length} bagian</span>
        </div>

        {sections.length === 0 ? (
          <div className="arrangement-editor-empty">
            Belum ada bagian lagu. Tambahkan bagian pertama di bawah.
          </div>
        ) : (
          [...sections]
            .sort((a, b) => Number(a.position) - Number(b.position))
            .map((section, index) => {
              const typeLabel =
                sectionTypes.find(
                  item => item.value === section.section_type
                )?.label || 'Bagian Lain'

              return (
                <div className="arrangement-editor-item" key={section.id}>
                  <div className="arrangement-editor-number">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <div className="arrangement-editor-item-info">
                    <strong>{section.label || typeLabel}</strong>
                    <span>
                      {typeLabel} · Urutan {section.position}
                    </span>
                  </div>

                  <div className="arrangement-editor-item-actions">
                    <button
                      type="button"
                      onClick={() => startEditing(section)}
                      title="Edit bagian"
                      aria-label={`Edit ${section.label || typeLabel}`}
                      disabled={saving || Boolean(deletingId)}
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteSection(section)}
                      title="Hapus bagian"
                      aria-label={`Hapus ${section.label || typeLabel}`}
                      disabled={saving || Boolean(deletingId)}
                    >
                      {deletingId === section.id
                        ? <RefreshCw className="arrangement-spin" size={16} />
                        : <Trash2 size={16} />}
                    </button>
                  </div>
                </div>
              )
            })
        )}
      </div>

      <form className="arrangement-editor-form" onSubmit={saveSection}>
        <div className="arrangement-editor-form-heading">
          <h3>{editingId ? 'Edit Bagian Lagu' : 'Tambah Bagian Lagu'}</h3>

          {editingId && (
            <button
              type="button"
              className="arrangement-editor-cancel"
              onClick={resetForm}
            >
              <X size={15} />
              Batal Edit
            </button>
          )}
        </div>

        <div className="arrangement-editor-fields">
          <label>
            Jenis Bagian
            <select
              value={form.section_type}
              onChange={event =>
                updateField('section_type', event.target.value)
              }
            >
              {sectionTypes.map(type => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Nama Bagian
            <input
              type="text"
              value={form.label}
              onChange={event => updateField('label', event.target.value)}
              placeholder="Contoh: Verse 1"
              required
            />
          </label>

          <label>
            Urutan
            <input
              type="number"
              min="1"
              step="1"
              value={form.position}
              onChange={event => updateField('position', event.target.value)}
              required
            />
          </label>
        </div>

        <label className="arrangement-editor-notes">
          Catatan Bagian
          <textarea
            rows="2"
            value={form.notes}
            onChange={event => updateField('notes', event.target.value)}
            placeholder="Catatan aransemen (opsional)..."
          />
        </label>

        {error && (
          <div className="arrangement-editor-message error">
            {error}
          </div>
        )}

        {success && (
          <div className="arrangement-editor-message success">
            {success}
          </div>
        )}

        <button
          type="submit"
          className="arrangement-editor-save"
          disabled={saving || Boolean(deletingId)}
        >
          {saving ? (
            <>
              <RefreshCw className="arrangement-spin" size={17} />
              Menyimpan...
            </>
          ) : (
            <>
              {editingId ? <Save size={17} /> : <Plus size={17} />}
              {editingId ? 'Simpan Perubahan' : 'Tambah Bagian'}
            </>
          )}
        </button>
      </form>
    </section>
  )
}
