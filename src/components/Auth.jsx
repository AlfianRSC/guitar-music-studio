
import { useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { Guitar } from 'lucide-react'
import './Auth.css'

export default function Auth() {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')

    if (!isSupabaseConfigured) {
      setError('Konfigurasi Supabase belum tersedia. Periksa file .env.')
      return
    }

    if (mode === 'register' && name.trim().length < 2) {
      setError('Nama minimal terdiri dari 2 karakter.')
      return
    }

    if (password.length < 6) {
      setError('Password minimal 6 karakter.')
      return
    }

    setLoading(true)

    try {
      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: name.trim(),
            },
          },
        })

        if (error) throw error

        if (data.session) {
          setMessage('Registrasi berhasil. Selamat datang!')
        } else {
          setMessage('Registrasi berhasil. Periksa email untuk konfirmasi akun sebelum login.')
          setMode('login')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan. Silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo"><Guitar size={27} /></div>
          <div>
            <strong>Guitar Music</strong>
            <span>STUDIO</span>
          </div>
        </div>

        <div className="auth-heading">
          <span className="eyebrow muted">YOUR MUSIC JOURNEY</span>
          <h1>{mode === 'login' ? 'Selamat datang kembali.' : 'Mulai perjalanan musikmu.'}</h1>
          <p>
            {mode === 'login'
              ? 'Masuk untuk melanjutkan latihan gitar.'
              : 'Buat akun untuk menyimpan progres latihanmu.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label>
              Nama
              <input
                type="text"
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Nama kamu"
                autoComplete="name"
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Minimal 6 karakter"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? 'Memproses...'
              : mode === 'login' ? 'Masuk ke Studio' : 'Buat Akun'}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
              setMessage('')
            }}
          >
            {mode === 'login' ? 'Daftar sekarang' : 'Login'}
          </button>
        </div>
      </section>
    </main>
  )
}
