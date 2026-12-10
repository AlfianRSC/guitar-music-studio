import PracticeRoom from './components/PracticeRoom'
import { useState } from 'react'
import {
  Activity, AudioLines, BookOpen, ChevronRight, CircleHelp, Clock3,
  Guitar, Headphones, Home, Library, Menu, Mic2, Music2, Play,
  Settings2, Sparkles, Target, X
} from 'lucide-react'
import './styles/App.css'

const navItems = [
  { id: 'studio', label: 'Studio', icon: Home },
  { id: 'latihan', label: 'Latihan', icon: Target },
  { id: 'perpustakaan', label: 'Perpustakaan', icon: Library },
]

const practiceItems = [
  { title: 'Chord & Progression', desc: 'Pelajari bentuk chord dan perpindahannya.', icon: Guitar, tag: 'DASAR', tone: 'mint' },
  { title: 'Fretboard Explorer', desc: 'Kenali nada di setiap senar dan fret.', icon: AudioLines, tag: 'INTERAKTIF', tone: 'blue' },
  { title: 'Rhythm Trainer', desc: 'Bangun timing dan konsistensi permainan.', icon: Activity, tag: 'RITME', tone: 'orange' },
]

function Sidebar({ active, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><Guitar size={22} /></div>
        <div><strong>Guitar Music</strong><span>STUDIO</span></div>
      </div>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button key={id} className={`nav-link ${active === id ? 'active' : ''}`} onClick={() => onNavigate(id)}>
            <Icon size={18} /><span>{label}</span>{active === id && <span className="active-dot" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card">
          <div className="help-icon"><CircleHelp size={18} /></div>
          <strong>Butuh bantuan?</strong>
          <p>Pelajari cara menggunakan Guitar Music Studio.</p>
          <button onClick={() => onNavigate('bantuan')}>Pusat bantuan <ChevronRight size={14} /></button>
        </div>
        <button className="nav-link settings-link" onClick={() => onNavigate('pengaturan')}><Settings2 size={18} /><span>Pengaturan</span></button>
        <div className="profile">
          <div className="avatar">G</div>
          <div className="profile-copy"><strong>Guest User</strong><span>Mode pengunjung</span></div>
          <span className="profile-menu">•••</span>
        </div>
      </div>
    </aside>
  )
}

function Header({ onMenu }) {
  return (
    <header className="mobile-header">
      <button className="icon-button" onClick={onMenu} aria-label="Buka menu"><Menu size={21} /></button>
      <div className="mobile-brand"><span className="brand-mark small"><Guitar size={17} /></span><strong>Guitar Music Studio</strong></div>
      <div className="avatar small-avatar">G</div>
    </header>
  )
}

function Dashboard({ onNavigate }) {
  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> YOUR CREATIVE SPACE</div>
          <h1>Selamat datang di <span>Studio.</span></h1>
          <p className="welcome-subtitle">Tempat untuk belajar, berlatih, dan mengeksplorasi permainan gitar.</p>
        </div>
        <div className="date-chip"><Clock3 size={15} /> Ruang latihan pribadi</div>
      </div>

      <section className="hero-card">
        <div className="hero-copy">
          <div className="hero-kicker"><span className="live-dot" /> GUITAR WORKSPACE</div>
          <h2>Temukan suara.<br /><em>Bangun kemampuan.</em></h2>
          <p>Mulai dari mengenal fretboard hingga membangun rutinitas latihan yang konsisten.</p>
          <button className="primary-button" onClick={() => onNavigate('latihan')}>Mulai eksplorasi <ChevronRight size={17} /></button>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="guitar-illustration"><Guitar size={142} strokeWidth={0.8} /></div>
          <div className="sound-wave wave-one" /><div className="sound-wave wave-two" />
          <span className="note note-one">♪</span><span className="note note-two">♫</span>
        </div>
        <div className="hero-index">01 <span>/ 03</span></div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div><div className="eyebrow muted">GET STARTED</div><h2>Jelajahi studio</h2></div>
          <span className="section-caption">Pilih area untuk memulai</span>
        </div>
        <div className="feature-grid">
          {practiceItems.map(({ title, desc, icon: Icon, tag, tone }) => (
            <button className="feature-card" key={title} onClick={() => onNavigate('latihan')}>
              <div className={`feature-icon ${tone}`}><Icon size={21} /></div>
              <span className="feature-tag">{tag}</span>
              <h3>{title}</h3><p>{desc}</p>
              <span className="card-arrow"><ChevronRight size={17} /></span>
            </button>
          ))}
        </div>
      </section>

      <section className="bottom-grid">
        <div className="routine-card">
          <div className="routine-icon"><Activity size={19} /></div>
          <div className="routine-content"><span className="eyebrow muted">YOUR PROGRESS</span><h3>Perjalanan dimulai dari satu sesi.</h3><p>Aktivitas latihan dan progres Anda akan muncul di sini setelah fitur latihan diaktifkan.</p></div>
          <div className="progress-ring"><span>—</span></div>
        </div>
        <div className="library-promo">
          <div className="library-icon"><BookOpen size={19} /></div>
          <span className="eyebrow muted">REFERENCE LIBRARY</span>
          <h3>Simpan inspirasi musikmu.</h3>
          <p>Kumpulan chord, skala, dan materi belajar akan tersedia di perpustakaan.</p>
          <button className="text-button" onClick={() => onNavigate('perpustakaan')}>Lihat perpustakaan <ChevronRight size={15} /></button>
        </div>
      </section>
      <footer className="app-footer"><span>GUITAR MUSIC STUDIO</span><span>Ruang kreatif untuk perjalanan bermusik.</span></footer>
    </>
  )
}

function SimplePage({ page }) {
  if (page === 'latihan') return <PracticeRoom />
  const content = {
    latihan: { icon: Target, eyebrow: 'PRACTICE ROOM', title: 'Ruang Latihan', desc: 'Area latihan gitar akan dikembangkan di tahap berikutnya. Di sini nantinya tersedia fretboard interaktif, chord, rhythm trainer, tuner, dan metronome.' },
    perpustakaan: { icon: BookOpen, eyebrow: 'YOUR LIBRARY', title: 'Perpustakaan', desc: 'Kumpulan referensi chord, tangga nada, progresi, dan materi belajar akan disimpan di sini.' },
    bantuan: { icon: CircleHelp, eyebrow: 'SUPPORT', title: 'Pusat Bantuan', desc: 'Panduan penggunaan Guitar Music Studio akan tersedia di bagian ini.' },
    pengaturan: { icon: Settings2, eyebrow: 'PREFERENCES', title: 'Pengaturan', desc: 'Pengaturan aplikasi dan preferensi pengguna akan ditambahkan pada tahap berikutnya.' },
  }
  const item = content[page] || content.latihan
  const Icon = item.icon
  return <div className="placeholder-page"><div className="placeholder-icon"><Icon size={28} /></div><div className="eyebrow muted">{item.eyebrow}</div><h1>{item.title}</h1><p>{item.desc}</p><div className="coming-soon"><Sparkles size={16} /> Sedang disiapkan untuk tahap pengembangan berikutnya</div></div>
}

export default function App() {
  const [active, setActive] = useState('studio')
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = (page) => { setActive(page); setMenuOpen(false) }
  return (
    <div className="app-shell">
      <Sidebar active={active} onNavigate={navigate} />
      {menuOpen && <div className="mobile-overlay" onClick={() => setMenuOpen(false)}><div className="mobile-drawer" onClick={e => e.stopPropagation()}><div className="drawer-top"><strong>Menu</strong><button className="icon-button" onClick={() => setMenuOpen(false)}><X size={20} /></button></div>{navItems.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-link ${active === id ? 'active' : ''}`} onClick={() => navigate(id)}><Icon size={18} />{label}</button>)}</div></div>}
      <main className="main-area">
        <Header onMenu={() => setMenuOpen(true)} />
        <div className="page-content">
          {active === 'studio' ? <Dashboard onNavigate={navigate} /> : <SimplePage page={active} />}
        </div>
      </main>
      <nav className="mobile-bottom-nav">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={active === id ? 'selected' : ''} onClick={() => navigate(id)}><Icon size={19} /><span>{label}</span></button>)}
      </nav>
    </div>
  )
}