
import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Music2,
  Guitar,
  Clock3,
  RefreshCw,
  AudioWaveform,
  ListMusic,
  AlertCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import FretboardPlayer from './FretboardPlayer'
import SongArrangementEditor from './SongArrangementEditor'
import SongChordEditor from './SongChordEditor'
import './SongDetail.css'

const difficultyLabels = {
  beginner: 'Pemula',
  intermediate: 'Menengah',
  advanced: 'Mahir',
}

const sectionLabels = {
  intro: 'Intro',
  verse: 'Verse',
  pre_chorus: 'Pre-Chorus',
  chorus: 'Chorus',
  bridge: 'Bridge',
  solo: 'Solo',
  outro: 'Outro',
  other: 'Bagian Lain',
}

const text = (value, fallback = '-') =>
  value === null || value === undefined || value === ''
    ? fallback
    : String(value)

const sortByPosition = (a, b) =>
  Number(a.position || 0) - Number(b.position || 0)

export default function SongDetail({ song, onBack }) {
  const [sections, setSections] = useState([])
  const [chords, setChords] = useState([])
  const [tabs, setTabs] = useState([])
  const [chordShapes, setChordShapes] = useState([])
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    const loadDetails = async () => {
      setLoading(true)
      setError('')
      setSections([])
      setChords([])
      setTabs([])
      setChordShapes([])

      try {
        const [
          { data: authData, error: authError },
          { data: sectionData, error: sectionError },
        ] = await Promise.all([
          supabase.auth.getUser(),
          supabase
            .from('song_sections')
            .select('*')
            .eq('song_id', song.id)
            .order('position', { ascending: true }),
        ])

        if (authError) throw authError
        if (sectionError) throw sectionError

        const currentUser = authData?.user || null
        const loadedSections = sectionData || []

        if (cancelled) return

        setUser(currentUser)

        if (loadedSections.length === 0) {
          setSections([])
          return
        }

        const sectionIds = loadedSections.map(section => section.id)

        const [
          { data: chordData, error: chordError },
          { data: tabData, error: tabError },
        ] = await Promise.all([
          supabase
            .from('song_chords')
            .select('*')
            .in('section_id', sectionIds)
            .order('position', { ascending: true }),

          supabase
            .from('song_tabs')
            .select('*')
            .in('section_id', sectionIds)
            .order('position', { ascending: true }),
        ])

        if (chordError) throw chordError
        if (tabError) throw tabError

        const loadedChords = chordData || []

        const chordNames = [
          ...new Set(
            loadedChords
              .map(item => String(item.chord_name || '').trim())
              .filter(Boolean)
          ),
        ]

        let loadedChordShapes = []

        if (chordNames.length > 0) {
          const { data: shapeData, error: shapeError } = await supabase
            .from('chord_shapes')
            .select('*')
            .in('chord_name', chordNames)
            .eq('tuning', song.tuning || 'E Standard')

          if (shapeError) {
            console.error('Gagal memuat diagram chord:', shapeError)
          } else {
            loadedChordShapes = shapeData || []
          }
        }

        if (!cancelled) {
          setSections(loadedSections)
          setChords(loadedChords)
          setTabs(tabData || [])
          setChordShapes(loadedChordShapes)
        }
      } catch (err) {
        console.error('Gagal memuat detail lagu:', err)

        if (!cancelled) {
          setError(err.message || 'Detail lagu gagal dimuat.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDetails()

    return () => {
      cancelled = true
    }
  }, [song.id, song.tuning, refreshKey])

  const refreshDetails = () => {
    setRefreshKey(previous => previous + 1)
  }

  const getSectionChords = sectionId =>
    chords
      .filter(item => item.section_id === sectionId)
      .sort((a, b) => {
        const barDifference =
          Number(a.bar_number || 0) - Number(b.bar_number || 0)

        if (barDifference !== 0) return barDifference

        return sortByPosition(a, b)
      })

  const getSectionTabs = sectionId =>
    tabs
      .filter(tab => tab.section_id === sectionId)
      .sort((a, b) => {
        const barDifference =
          Number(a.bar_number || 0) - Number(b.bar_number || 0)

        if (barDifference !== 0) return barDifference

        return sortByPosition(a, b)
      })

  const isOwner = Boolean(user && song.owner_id === user.id)

  // Player tersedia jika lagu memiliki chord atau tablature.
  const hasPlayableData = chords.length > 0 || tabs.length > 0

  return (
    <div className="song-detail">
      <button className="song-detail-back" onClick={onBack}>
        <ArrowLeft size={18} />
        Kembali ke Perpustakaan
      </button>

      <header className="song-detail-header">
        <div className="song-detail-cover">
          <Music2 size={48} />
        </div>

        <div className="song-detail-heading">
          <span className="song-detail-eyebrow">
            GUITAR MUSIC STUDIO · SONG DETAIL
          </span>

          <h1>{song.title}</h1>

          <p className="song-detail-artist">
            {text(song.artist, 'Unknown Artist')}
          </p>

          <div className="song-detail-badges">
            <span>
              {song.source_type === 'catalog' ? 'Katalog' : 'Input Manual'}
            </span>
            <span>
              {song.visibility === 'public' ? 'Publik' : 'Pribadi'}
            </span>
            <span>
              {difficultyLabels[song.difficulty] || 'Umum'}
            </span>
          </div>
        </div>
      </header>

      <section className="song-detail-metadata">
        <div>
          <span>Nada Dasar</span>
          <strong>{text(song.original_key)}</strong>
        </div>

        <div>
          <span>Tuning</span>
          <strong>{text(song.tuning, 'Standard')}</strong>
        </div>

        <div>
          <span>Tempo</span>
          <strong>{song.bpm ? `${song.bpm} BPM` : '-'}</strong>
        </div>

        <div>
          <span>Tanggal Ditambahkan</span>
          <strong>
            {song.created_at
              ? new Date(song.created_at).toLocaleDateString('id-ID')
              : '-'}
          </strong>
        </div>
      </section>

      {song.description && (
        <section className="song-detail-description">
          <h2>Deskripsi Lagu</h2>
          <p>{song.description}</p>
        </section>
      )}

      {isOwner && !loading && (
        <>
          <SongArrangementEditor
            song={song}
            sections={sections}
            onSaved={refreshDetails}
          />

          <SongChordEditor
            song={song}
            sections={sections}
            chords={chords}
            onSaved={refreshDetails}
          />
        </>
      )}

      <div className="song-detail-section-heading">
        <div>
          <span className="song-detail-eyebrow">SONG STRUCTURE</span>
          <h2>Struktur dan Aransemen Lagu</h2>
        </div>

        <span className="song-detail-section-count">
          {sections.length} bagian
        </span>
      </div>

      {loading ? (
        <div className="song-detail-state">
          <RefreshCw className="song-detail-spin" size={25} />
          <p>Memuat struktur lagu...</p>
        </div>
      ) : error ? (
        <div className="song-detail-error">
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      ) : sections.length === 0 ? (
        <div className="song-detail-empty">
          <ListMusic size={34} />
          <h3>Struktur lagu belum tersedia</h3>
          <p>
            Lagu ini belum memiliki bagian, chord, atau tablature.
            Data dapat ditambahkan melalui editor struktur lagu jika kamu
            merupakan pemilik lagu.
          </p>
        </div>
      ) : (
        <>
          {hasPlayableData && (
            <FretboardPlayer
              sections={sections}
              tabs={tabs}
              chords={chords}
              chordShapes={chordShapes}
              tuning={song.tuning || 'E Standard'}
              bpm={song.bpm || 90}
            />
          )}

          <div className="song-detail-sections">
            {sections.map((section, index) => {
              const sectionChords = getSectionChords(section.id)
              const sectionTabs = getSectionTabs(section.id)

              return (
                <article
                  className="song-detail-section"
                  key={section.id}
                >
                  <div className="song-detail-section-title">
                    <div className="song-detail-section-number">
                      {String(index + 1).padStart(2, '0')}
                    </div>

                    <div>
                      <span>
                        {sectionLabels[section.section_type] || 'Bagian Lagu'}
                      </span>

                      <h3>
                        {text(
                          section.label,
                          sectionLabels[section.section_type] || 'Bagian Lagu'
                        )}
                      </h3>
                    </div>
                  </div>

                  {section.notes && (
                    <p className="song-detail-section-notes">
                      {section.notes}
                    </p>
                  )}

                  <div className="song-detail-content-block">
                    <h4>
                      <Guitar size={17} />
                      Chord
                    </h4>

                    {sectionChords.length > 0 ? (
                      <div className="song-detail-chord-list">
                        {sectionChords.map(chord => (
                          <div
                            className="song-detail-chord"
                            key={chord.id}
                          >
                            <strong>{chord.chord_name}</strong>
                            <span>
                              Bar {text(chord.bar_number, '1')}
                            </span>
                            <span>
                              {text(chord.beats, '?')} ketuk
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="song-detail-muted">
                        Belum ada chord pada bagian ini.
                      </p>
                    )}
                  </div>

                  <div className="song-detail-content-block">
                    <h4>
                      <AudioWaveform size={17} />
                      Tablature / Not Gitar
                    </h4>

                    {sectionTabs.length > 0 ? (
                      <div className="song-detail-tab-list">
                        {sectionTabs.map(tab => (
                          <div
                            className="song-detail-tab-row"
                            key={tab.id}
                          >
                            <span className="song-detail-tab-string">
                              Senar {tab.string_number}
                            </span>

                            <strong>Fret {tab.fret_number}</strong>

                            <span>
                              Bar {text(tab.bar_number, '1')}
                            </span>

                            <span>
                              Posisi {text(tab.position, '1')}
                            </span>

                            <span>
                              {text(tab.duration_beats, '1')} ketuk
                            </span>

                            {tab.technique && (
                              <span className="song-detail-technique">
                                {tab.technique}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="song-detail-muted">
                        Tablature belum tersedia pada bagian ini.
                      </p>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}

      <footer className="song-detail-footer">
        <Clock3 size={16} />
        <span>
          Detail lagu ini diambil langsung dari perpustakaan Guitar Music Studio.
        </span>
      </footer>
    </div>
  )
}
