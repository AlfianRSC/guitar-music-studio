
import { useState } from 'react'
import { Guitar, AudioLines, Clock3 } from 'lucide-react'
import SoundEngine from './SoundEngine'
import Tuner from './Tuner'
import Metronome from './Metronome'
import './PracticeRoom.css'

const tabs = [
  { id: 'sound', label: 'Sound Engine', icon: Guitar },
  { id: 'tuner', label: 'Guitar Tuner', icon: AudioLines },
  { id: 'metronome', label: 'Metronome', icon: Clock3 },
]

export default function PracticeRoom() {
  const [activeTab, setActiveTab] = useState('sound')

  return (
    <div className="practice-room">
      <div className="practice-heading">
        <div className="eyebrow muted">PRACTICE WORKSPACE</div>
        <h1>Ruang Latihan</h1>
        <p>Peralatan interaktif untuk membantu latihan gitar.</p>
      </div>

      <div className="practice-tabs" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeTab === id}
            className={activeTab === id ? 'practice-tab active' : 'practice-tab'}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="practice-panel">
        {activeTab === 'sound' && <SoundEngine />}
        {activeTab === 'tuner' && <Tuner />}
        {activeTab === 'metronome' && <Metronome />}
      </div>
    </div>
  )
}
