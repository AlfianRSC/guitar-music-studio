import { useState } from 'react';
import './styles/App.css';

const navigation = [
  { id: 'studio', label: 'Studio', icon: '⌂' },
  { id: 'practice', label: 'Latihan', icon: '♫' },
  { id: 'library', label: 'Perpustakaan', icon: '▤' },
];

export default function App() {
  const [activePage, setActivePage] = useState('studio');

  const activeItem = navigation.find((item) => item.id === activePage);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Guitar Music Studio home">
          <span className="brand-mark">G</span>
          <span className="brand-name">Guitar Music<br />Studio</span>
        </a>

        <p className="nav-caption">WORKSPACE</p>
        <nav className="primary-nav" aria-label="Navigasi utama">
          {navigation.map((item) => (
            <button
              className={`nav-item ${activePage === item.id ? 'active' : ''}`}
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              aria-current={activePage === item.id ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <span className="status-dot" />
          <span>Versi awal · Tahap 1</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark">G</span>
            <span>Guitar Music Studio</span>
          </div>
          <span className="topbar-label">DIGITAL GUITAR WORKSPACE</span>
          <button className="profile-button" type="button" aria-label="Profil pengguna">
            <span>AL</span>
          </button>
        </header>

        <section className="page-content">
          <div className="welcome-row">
            <div>
              <p className="eyebrow">GUITAR MUSIC STUDIO</p>
              <h1>{activePage === 'studio' ? 'Selamat datang di Studio' : activeItem?.label}</h1>
              <p className="page-description">
                Ruang digital untuk belajar, berlatih, dan mengeksplorasi gitar.
              </p>
            </div>
            <div className="welcome-decoration" aria-hidden="true">
              <span className="decoration-circle circle-one" />
              <span className="decoration-circle circle-two" />
              <span className="decoration-line" />
            </div>
          </div>

          <div className="section-heading">
            <div>
              <h2>Workspace</h2>
              <p>Fondasi aplikasi sudah disiapkan.</p>
            </div>
            <span className="stage-label">TAHAP 1</span>
          </div>

          <div className="workspace-grid">
            <article className="workspace-card main-card">
              <div className="card-icon guitar-icon" aria-hidden="true">♬</div>
              <div className="card-copy">
                <h3>Guitar Studio</h3>
                <p>Area utama untuk fitur gitar digital yang akan dikembangkan pada tahap berikutnya.</p>
              </div>
              <span className="coming-soon">Belum aktif</span>
            </article>

            <article className="workspace-card">
              <div className="card-icon practice-icon" aria-hidden="true">⌁</div>
              <div className="card-copy">
                <h3>Practice Tools</h3>
                <p>Ruang untuk alat bantu latihan gitar.</p>
              </div>
              <span className="coming-soon">Belum aktif</span>
            </article>

            <article className="workspace-card">
              <div className="card-icon library-icon" aria-hidden="true">▤</div>
              <div className="card-copy">
                <h3>Music Library</h3>
                <p>Ruang untuk menyimpan materi dan referensi musik.</p>
              </div>
              <span className="coming-soon">Belum aktif</span>
            </article>
          </div>

          <div className="foundation-note">
            <span className="note-symbol" aria-hidden="true">i</span>
            <p>
              Ini adalah kerangka awal. Belum ada audio, fretboard, autentikasi,
              maupun database yang diaktifkan.
            </p>
          </div>
        </section>

        <footer className="page-footer">
          <span>Guitar Music Studio</span>
          <span>Built for every screen</span>
        </footer>
      </main>
    </div>
  );
}