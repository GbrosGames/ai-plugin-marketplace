// The media clock is in original source seconds. Audio runs at natural pitch.
let context
const cache = new Map()
const active = new Set()

export function silence() {
  for (const node of active) node.stop()
  active.clear()
}

export async function prepare(cues) {
  if (!cues.length) return
  context ??= new AudioContext()
  await context.resume()
  await Promise.all(cues.map(async cue=>{
    if (!cache.has(cue.url)) cache.set(cue.url, (async ()=>{
      const response=await fetch(cue.url)
      if (!response.ok) throw Error()
      return context.decodeAudioData(await response.arrayBuffer())
    })())
    try {
      cue.buffer=await cache.get(cue.url)
      if (cue.transient>=cue.buffer.duration) throw Error()
    } catch {
      cache.delete(cue.url)
      throw Error('Cannot decode or locate transient: '+cue.id)
    }
  }))
}

export function sync(media, cues, muted) {
  silence()
  if (muted || media.paused || media.seeking || !cues.length) return
  const now=context.currentTime, position=media.currentTime
  for (const cue of cues) {
    const delay=(cue.time-position)/media.playbackRate+cue.offset-cue.transient
    if (delay<=-cue.buffer.duration) continue
    const node=context.createBufferSource(), gain=context.createGain()
    gain.gain.value=10**(cue.db/20)
    node.buffer=cue.buffer
    node.connect(gain).connect(context.destination)
    node.onended=()=>active.delete(node)
    active.add(node)
    node.start(now+Math.max(0,delay),Math.max(0,-delay))
  }
}
