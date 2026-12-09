
export class GuitarAudioEngine {
  constructor() {
    this.context = null
    this.master = null
    this.volume = 0.65
  }

  async init() {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) {
      throw new Error('Browser tidak mendukung Web Audio API')
    }

    if (!this.context) {
      this.context = new AudioContextClass()
      this.master = this.context.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.context.destination)
    }

    if (this.context.state === 'suspended') {
      await this.context.resume()
    }
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value))

    if (this.master) {
      this.master.gain.setTargetAtTime(
        this.volume,
        this.context.currentTime,
        0.02
      )
    }
  }

  async playNote(frequency, duration = 2) {
    await this.init()

    const ctx = this.context
    const now = ctx.currentTime

    // Membuat noise sebagai sumber getaran senar
    const bufferSize = Math.floor(ctx.sampleRate / frequency)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }

    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const delay = ctx.createDelay()
    delay.delayTime.value = 1 / frequency

    const feedback = ctx.createGain()
    feedback.gain.value = 0.992

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = Math.max(1200, frequency * 18)

    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.linearRampToValueAtTime(0.8, now + 0.01)
    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      now + duration
    )

    noise.connect(delay)
    delay.connect(filter)
    filter.connect(feedback)
    feedback.connect(delay)

    delay.connect(envelope)
    envelope.connect(this.master)

    noise.start(now)
    noise.stop(now + duration + 0.05)

    window.setTimeout(() => {
      noise.disconnect()
      delay.disconnect()
      filter.disconnect()
      feedback.disconnect()
      envelope.disconnect()
    }, (duration + 0.3) * 1000)
  }

  async playString(stringIndex, fret = 0) {
    const openStrings = [
      82.4069,  // E2 - senar 6
      110.0,    // A2 - senar 5
      146.832,  // D3 - senar 4
      195.998,  // G3 - senar 3
      246.942,  // B3 - senar 2
      329.628   // E4 - senar 1
    ]

    const baseFrequency = openStrings[stringIndex]

    if (!baseFrequency) return

    const frequency =
      baseFrequency * Math.pow(2, fret / 12)

    await this.playNote(frequency)
  }

  dispose() {
    if (this.context && this.context.state !== 'closed') {
      this.context.close()
    }

    this.context = null
    this.master = null
  }
}
