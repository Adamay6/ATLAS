import { useCallback, useEffect, useRef, useState } from "react"

type Mode = "demo" | "perso"
type Voice = { id: string; name: string; native?: SpeechSynthesisVoice }
type State = "idle" | "requesting" | "listening" | "transcribing" | "preparing" | "speaking"
const rate = 16000
const maxSeconds = 20

async function local<T>(mode: Mode, op: string, data: unknown, signal: AbortSignal): Promise<T> {
  if (location.protocol !== "http:" || location.hostname !== "127.0.0.1") throw Error()
  const res = await fetch("/ml/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Atlas-Client": "2" },
    body: JSON.stringify({ schema: 2, mode, data }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  const v = await res.json()
  if (!res.ok || v.error) throw Error()
  return v
}

function encode(samples: Int16Array) {
  const b = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
  let s = ""
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}

// Coupe de préférence les longues réponses entre deux mots.
function* phrases(text: string) {
  while (text.length > 300) {
    const cut = text.lastIndexOf(" ", 300)
    const end = cut > 150 ? cut : 300
    yield text.slice(0, end)
    text = text.slice(end).trimStart()
  }
  if (text) yield text
}

const beat = () => window.dispatchEvent(new Event("atlas:voicebeat"))

async function playWindows(
  mode: Mode,
  name: string,
  text: string,
  signal: AbortSignal,
  state: (value: State) => void,
) {
  const context = new AudioContext()
  let frame = 0
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame)
      void context.close()
    },
    { once: true },
  )
  await context.resume()
  for (const phrase of phrases(text)) {
    signal.throwIfAborted()
    state("preparing")
    const { wav } = await local<{ wav: string }>(
      mode,
      "synthesize",
      { text: phrase, voice: name },
      signal,
    )
    const buffer = await context.decodeAudioData(
      Uint8Array.from(atob(wav), (c) => c.charCodeAt(0)).buffer,
    )
    signal.throwIfAborted()
    const source = context.createBufferSource()
    source.buffer = buffer
    const meter = context.createAnalyser()
    meter.fftSize = 512
    source.connect(meter).connect(context.destination)
    const level = new Float32Array(meter.fftSize)
    let last = 0
    const pulse = (now: number) => {
      if (now - last > 130) {
        meter.getFloatTimeDomainData(level)
        if (level.some((n) => Math.abs(n) > 0.03)) {
          beat()
          last = now
        }
      }
      frame = requestAnimationFrame(pulse)
    }
    await new Promise<void>((resolve) => {
      const done = () => {
        signal.removeEventListener("abort", done)
        cancelAnimationFrame(frame)
        resolve()
      }
      signal.addEventListener("abort", done, { once: true })
      source.onended = done
      source.start()
      state("speaking")
      frame = requestAnimationFrame(pulse)
    })
  }
}

function playBrowser(
  voice: SpeechSynthesisVoice,
  text: string,
  signal: AbortSignal,
  state: (value: State) => void,
) {
  return new Promise<void>((resolve, reject) => {
    if (!voice.localService) return reject()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice.lang
    utterance.voice = voice
    utterance.onstart = () => {
      if (!signal.aborted) state("speaking")
    }
    utterance.onboundary = () => {
      if (!signal.aborted) beat()
    }
    utterance.onend = () => resolve()
    utterance.onerror = () => reject()
    signal.addEventListener(
      "abort",
      () => {
        speechSynthesis.cancel()
        resolve()
      },
      { once: true },
    )
    speechSynthesis.speak(utterance)
  })
}

export function useVoice(mode: Mode, onText: (transcript: string) => void) {
  const [state, setState] = useState<State>("idle")
  const [error, setError] = useState("")
  const [available, setAvailable] = useState(false)
  const [voices, setVoices] = useState<Voice[]>([])
  const [selected, setVoice] = useState("")
  const [version, reload] = useState(0)
  const current = useRef<AbortController | null>(null)
  const finishRef = useRef<(() => void) | null>(null)
  const receive = useRef(onText)
  useEffect(() => {
    receive.current = onText
  }, [onText])

  const stop = useCallback(() => {
    current.current?.abort()
    current.current = null
    finishRef.current = null
    setState("idle")
    setError("")
  }, [])

  useEffect(() => {
    const status = new AbortController()
    const hide = () => {
      if (document.hidden) stop()
    }
    document.addEventListener("visibilitychange", hide)
    window.addEventListener("pagehide", stop)
    const browserVoices = () => {
      setVoices(
        (window.speechSynthesis?.getVoices() ?? [])
          .filter((v) => v.localService && /^fr(-|$)/i.test(v.lang))
          .map((native) => ({
            id: native.voiceURI,
            name: native.name,
            native,
          })),
      )
    }
    async function discover() {
      const result = await local<{ available: boolean; voices: string[] }>(
        mode,
        "voice_status",
        {},
        status.signal,
      ).catch(() => ({ available: false, voices: [] }))
      if (status.signal.aborted) return
      setAvailable(
        result.available && !!navigator.mediaDevices?.getUserMedia && "AudioWorkletNode" in window,
      )
      if (result.voices.length && "AudioContext" in window) {
        setVoices(result.voices.map((name) => ({ name, id: name })))
      } else {
        browserVoices()
        window.speechSynthesis?.addEventListener("voiceschanged", browserVoices)
      }
    }
    void discover()
    return () => {
      status.abort()
      stop()
      document.removeEventListener("visibilitychange", hide)
      window.removeEventListener("pagehide", stop)
      window.speechSynthesis?.removeEventListener("voiceschanged", browserVoices)
    }
  }, [mode, stop, version])

  const active = voices.find((v) => v.id === selected) ?? voices[0]

  async function speak(raw: string) {
    stop()
    const text = raw.trim()
    if (!text || !active) return
    const { signal } = (current.current = new AbortController())
    setState("preparing")
    try {
      if (active.native) await playBrowser(active.native, text, signal, setState)
      else await playWindows(mode, active.name, text, signal, setState)
      if (!signal.aborted) stop()
    } catch {
      if (signal.aborted) return
      stop()
      setError("La lecture locale a échoué. Vérifie la voix choisie.")
    }
  }

  async function start() {
    stop()
    if (!available) return setError("Dictée locale indisponible. Vérifie l’installation de Vosk.")
    const { signal } = (current.current = new AbortController())
    setState("requesting")
    try {
      const context = new AudioContext({ sampleRate: rate })
      let stream: MediaStream | undefined
      let node: AudioWorkletNode | undefined
      let timer = 0
      const release = () => {
        clearTimeout(timer)
        stream?.getTracks().forEach((track) => track.stop())
        node?.port.close()
        if (context.state !== "closed") void context.close()
      }
      signal.addEventListener("abort", release, { once: true })
      await context.resume()
      await context.audioWorklet.addModule("/ml/voice-processor.js")
      signal.throwIfAborted()
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      if (signal.aborted) return release()
      stream.getAudioTracks()[0].addEventListener("ended", stop, { once: true })
      node = new AudioWorkletNode(context, "atlas-capture", {
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: "explicit",
      })
      const samples = new Int16Array(rate * maxSeconds)
      let count = 0
      const finish = async () => {
        if (signal.aborted || !finishRef.current) return
        finishRef.current = null
        signal.removeEventListener("abort", release)
        release()
        setState("transcribing")
        try {
          if (count < rate / 4)
            return setError("Dictée trop courte. Réessaie en parlant plus longtemps.")
          const data = { rate, pcm: encode(samples.subarray(0, count)) }
          const { text } = await local<{ text: string }>(mode, "transcribe", data, signal)
          if (signal.aborted) return
          if (text) receive.current(text)
          else setError("Aucune parole reconnue. Rapproche-toi du micro ou écris ta question.")
        } catch {
          if (!signal.aborted) setError("Dictée interrompue. Vérifie le moteur vocal local.")
        } finally {
          samples.fill(0)
          if (!signal.aborted) setState("idle")
        }
      }
      finishRef.current = finish
      node.port.onmessage = ({ data }: MessageEvent<Int16Array>) => {
        const part = data.subarray(0, samples.length - count)
        samples.set(part, count)
        count += part.length
        if (count === samples.length) void finish()
      }
      context.createMediaStreamSource(stream).connect(node)
      setState("listening")
      timer = window.setTimeout(finish, maxSeconds * 1000)
    } catch (e) {
      if (signal.aborted) return
      stop()
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Micro refusé. Autorise le micro pour ATLAS ou écris ta question."
          : "Micro indisponible. Vérifie le périphérique et ses autorisations.",
      )
    }
  }
  return {
    listening: state === "listening",
    requesting: state === "requesting",
    transcribing: state === "transcribing",
    preparing: state === "preparing",
    speaking: state === "speaking",
    available,
    canSpeak: !!active,
    error,
    start,
    finish: () => finishRef.current?.(),
    stop,
    speak,
    voices,
    voice: active?.id ?? "",
    setVoice,
    refresh: () => reload((v) => v + 1),
  }
}
