
const SAMPLE_BASE = '/sounds/guitar/';

const STRINGS = [
  {
    name: 'LowE',
    notes: [
      'A2','A3','As2','As3','B3','C3','C4','Cs3','D3','Ds3',
      'E2','E3','F2','F3','Fs2','Fs3','G2','G3','Gs2','Gs3'
    ]
  },
  {
    name: 'A',
    notes: [
      'A2','A3','As2','As3','B2','B3','C3','C4','Cs3','Cs4',
      'D3','D4','Ds3','Ds4','E3','E4','F3','F4','Fs3','G3','Gs3'
    ]
  },
  {
    name: 'D',
    notes: [
      'A3','A4','As3','As4','B3','C4','Cs4','D3','D4','Ds3',
      'Ds4','E3','E4','F3','F4','Fs3','Fs4','G3','G4','Gs3','Gs4'
    ]
  },
  {
    name: 'G',
    notes: [
      'A3','A4','As3','As4','B3','B4','C4','C5','Cs4','Cs5',
      'D4','D5','Ds4','Ds5','E4','F4','Fs4','G3','G4','Gs3','Gs4'
    ]
  },
  {
    name: 'B',
    notes: [
      'A4','As4','B3','B4','C4','C5','Cs4','Cs5','D4','D5',
      'Ds4','Ds5','E4','E5','F4','F5','Fs4','Fs5','G4','G5','Gs4'
    ]
  },
  {
    name: 'HighE',
    notes: [
      'A4','A5','As4','As5','B4','B5','C5','C6','Cs5','D5',
      'Ds5','E4','E5','F4','F5','Fs4','Fs5','G4','G5','Gs4','Gs5'
    ]
  }
];

const OPEN_NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

const NOTE_VALUES = {
  C: 0, Cs: 1, D: 2, Ds: 3,
  E: 4, F: 5, Fs: 6, G: 7,
  Gs: 8, A: 9, As: 10, B: 11
};

function noteToMidi(note) {
  const match = note.match(/^([A-G]s?)(-?\d+)$/);

  if (!match) {
    throw new Error(`Invalid note: ${note}`);
  }

  return (Number(match[2]) + 1) * 12 + NOTE_VALUES[match[1]];
}

function midiToNote(midi) {
  const names = [
    'C', 'Cs', 'D', 'Ds', 'E', 'F',
    'Fs', 'G', 'Gs', 'A', 'As', 'B'
  ];

  const octave = Math.floor(midi / 12) - 1;
  return `${names[midi % 12]}${octave}`;
}

export class GuitarAudioEngine {
  constructor() {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error('Browser tidak mendukung Web Audio API.');
    }

    this.context = new AudioContextClass();

    this.master = this.context.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.context.destination);

    this.volume = 0.8;
    this.sampleCache = new Map();
    this.activeVoices = new Set();

    // Nomor generasi untuk membatalkan pemuatan suara tertunda.
    this.playbackGeneration = 0;

    this.disposed = false;
  }

  async resume() {
    if (this.disposed) {
      throw new Error('Audio engine sudah dihentikan.');
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));

    if (this.master && !this.disposed) {
      this.master.gain.setTargetAtTime(
        this.volume,
        this.context.currentTime,
        0.015
      );
    }
  }

  getVelocityLayer(velocity = 0.75) {
    if (velocity < 0.34) return 'Vel01';
    if (velocity < 0.68) return 'Vel02';
    return 'Vel03';
  }

  getClosestSample(stringIndex, targetMidi, velocity) {
    const string = STRINGS[stringIndex];

    if (!string) {
      throw new Error('Nomor senar tidak valid.');
    }

    const layer = this.getVelocityLayer(velocity);

    let closestNote = null;
    let smallestDifference = Infinity;

    for (const note of string.notes) {
      const difference = Math.abs(
        noteToMidi(note) - targetMidi
      );

      if (difference < smallestDifference) {
        smallestDifference = difference;
        closestNote = note;
      }
    }

    const filename =
      `INSGuitarSteel_String${string.name}_${layer}_${closestNote}_01.ogg`;

    return {
      filename,
      sampleMidi: noteToMidi(closestNote),
      targetMidi
    };
  }

  async loadSample(filename) {
    if (this.disposed) {
      throw new Error('Audio engine sudah dihentikan.');
    }

    if (this.sampleCache.has(filename)) {
      return this.sampleCache.get(filename);
    }

    const promise = (async () => {
      const response = await fetch(
        `${SAMPLE_BASE}${filename}`
      );

      if (!response.ok) {
        throw new Error(`Sampel tidak ditemukan: ${filename}`);
      }

      const data = await response.arrayBuffer();

      if (this.disposed) {
        throw new Error('Audio engine sudah dihentikan.');
      }

      return await this.context.decodeAudioData(data);
    })();

    this.sampleCache.set(filename, promise);

    try {
      return await promise;
    } catch (error) {
      this.sampleCache.delete(filename);
      throw error;
    }
  }

  async playString(
    stringIndex,
    fret = 0,
    velocity = 0.75
  ) {
    // Simpan generasi saat permintaan suara dimulai.
    const requestGeneration = this.playbackGeneration;

    await this.resume();

    if (requestGeneration !== this.playbackGeneration) {
      return false;
    }

    if (stringIndex < 0 || stringIndex > 5) {
      throw new Error('Nomor senar harus antara 0 sampai 5.');
    }

    if (fret < 0 || fret > 24) {
      throw new Error('Fret harus antara 0 sampai 24.');
    }

    const targetMidi =
      noteToMidi(OPEN_NOTES[stringIndex]) + fret;

    const sample = this.getClosestSample(
      stringIndex,
      targetMidi,
      velocity
    );

    const buffer = await this.loadSample(sample.filename);

    // Jangan memainkan sampel yang sudah dibatalkan.
    if (
      requestGeneration !== this.playbackGeneration ||
      this.disposed ||
      this.context.state === 'closed'
    ) {
      return false;
    }

    const source = this.context.createBufferSource();
    const voiceGain = this.context.createGain();

    source.buffer = buffer;

    source.playbackRate.value = Math.pow(
      2,
      (sample.targetMidi - sample.sampleMidi) / 12
    );

    voiceGain.gain.setValueAtTime(
      0,
      this.context.currentTime
    );

    voiceGain.gain.linearRampToValueAtTime(
      1,
      this.context.currentTime + 0.005
    );

    source.connect(voiceGain);
    voiceGain.connect(this.master);

    this.activeVoices.add(source);

    source.onended = () => {
      this.activeVoices.delete(source);

      try {
        source.disconnect();
        voiceGain.disconnect();
      } catch {
        // Node mungkin sudah terputus.
      }
    };

    source.start();

    return true;
  }

  stopAll() {
    // Batalkan seluruh permintaan suara yang masih tertunda.
    this.playbackGeneration += 1;

    for (const voice of this.activeVoices) {
      try {
        voice.stop();
      } catch {
        // Voice mungkin sudah selesai.
      }
    }

    this.activeVoices.clear();
  }

  dispose() {
    if (this.disposed) return;

    this.stopAll();

    this.disposed = true;

    this.master.disconnect();

    if (this.context.state !== 'closed') {
      this.context.close();
    }

    this.sampleCache.clear();
  }
}
