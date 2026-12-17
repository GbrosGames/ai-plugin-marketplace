import {prepare, silence, sync} from './sound.js'
const state = await (await fetch('/state')).json()
const $ = id => document.getElementById(id)
const nav = document.querySelector('nav')
const stage = $('stage')
const fields = ['copy','style','crop','startFrame','inFrame','outFrame','speed','notes']
const rate = value => {
  if (!/^\d+(?:\/\d+|\.\d+)?$/.test(value)) throw Error('Use a positive rate, e.g. 3/2')
  const [a,b=1] = String(value).split('/')
  if (!Number.isFinite(a/b) || a/b <= 0) throw Error('Invalid rate')
  return a/b
}
const source = x => state.sources[x.asset ? 'asset:'+x.asset : 'motion:'+x.motion]
function check(board) {
  if ((board.mode ?? state.mode)!==state.mode) throw Error('Board mode differs from project')
  if (board.version !== 1 || !Array.isArray(board.items) || !board.items.length)
    throw Error('Expected v1 items')
  const seen = new Set()
  for (const x of board.items) {
    if (typeof x.id !== 'string' || !x.id || seen.has(x.id)) throw Error('Invalid or duplicate ID')
    seen.add(x.id)
    if (!!x.asset === !!x.motion || !/^[1-9]\d*(\/[1-9]\d*)?$/.test(x.speed))
      throw Error('Use one source and rational speed for '+x.id)
    if (![x.inFrame,x.outFrame,x.startFrame].every(Number.isSafeInteger) ||
        x.startFrame < 0 || x.inFrame < 0 || x.outFrame <= x.inFrame ||
        x.outFrame > source(x)?.frames) throw Error('Invalid range for '+x.id)
    rate(x.speed)
    if (source(x)?.role==='proxy' && !(x.allowProxy===true && x.purpose==='technical-wall'))
      throw Error('Proxy requires technical-wall and allowProxy: '+x.id)
    if (x.choices && (!Array.isArray(x.choices) || x.choices.some(c=>!c || !(c.asset || c.motion))))
      throw Error('Invalid choices')
  }
}
let board = state.sequence
const saved = JSON.parse(localStorage.getItem(state.key) || 'null')
if (saved) {
  try { check(saved.board); board=saved.board } catch { saved.selected=null }
}
let selected = saved?.selected || board.items[0].id
const current = () => board.items.find(x=>x.id===selected)
const say = message => $('status').textContent = message
$('project').textContent = state.project + '  /  ' + state.mode.toUpperCase() +
  (state.fixture?' · Fixture preview':'')
function report(issues) {
  $('info').textContent = [state.fps+' fps', 'Consecutive trims only. Gaps and overlaps omitted.',
    ...state.problems,...issues].join(' · ')
}
report(state.issues)
async function checked(data) {
  check(data)
  const result=await (await fetch('/check',{method:'POST',body:JSON.stringify(data)})).json()
  if (result.error) throw Error(result.error)
  report(result.issues)
  return result.board
}
function save() {
  check(board)
  localStorage.setItem(state.key,JSON.stringify({board,selected,scroll:nav.scrollTop}))
  say('Saved locally')
}
function attempt(fn) {
  try { fn() } catch(e) { say(e.message) }
}
function button(parent,label,active,action) {
  const b = document.createElement('button')
  b.textContent = label
  b.setAttribute('aria-pressed',active)
  b.onclick = () => attempt(action)
  parent.append(b)
}
let timer, card=false, muted=false, generation=0
function stop() {
  generation++
  clearTimeout(timer)
  silence()
  stage.querySelector('video,audio')?.pause()
  stage.getAnimations({subtree:true}).forEach(a=>a.pause())
}
function preview(play=false, full=false, sequence=false) {
  stop()
  const token=generation
  stage.replaceChildren()
  const x=current(), record=source(x), style=x.style || state.style
  const variant=record?.previews?.[style]
  const src=x.motion ? {...record,...variant} : record
  const styles=Object.keys(record?.previews || {})
  $('styles').replaceChildren(...(styles.length?styles:['ink','paper']).map(s=>new Option(s,s)))
  $('style').placeholder=state.style
  $('audio').hidden=true
  $('seek').hidden=true
  $('clock').textContent=''
  $('card').hidden=src?.kind!=='image'
  $('card').setAttribute('aria-pressed',card)
  stage.style.maxWidth=card && src?.kind==='image' ? '320px' : ''
  const warnings=[]
  function rights(info,id) {
    if (info?.role==='proxy') warnings.push('PROXY · technical wall only')
    if (info?.approved!==true || info?.finishedMedia!==true)
      warnings.push('Review only · permissions pending: '+id)
    if (info?.fixture || info?.reviewOnly) warnings.push('Review only: '+id)
  }
  if (x.asset) rights(src,x.asset)
  const fps=rate(src?.fps || state.fps)
  const speed=full ? 1 : rate(x.speed)
  const start=full ? 0 : x.inFrame/fps
  const end=(full ? src?.frames : x.outFrame)/fps
  const cues=[]
  for (const c of x.cues || []) {
    if (x.mute || c.mute) continue
    const marker=src?.markers?.[c.marker]
    if (!(marker>=x.inFrame && marker<x.outFrame)) {
      if (!c.optional) warnings.push('Required marker missing or outside trim: '+c.marker)
      continue
    }
    const audio=state.sources['sound:'+c.sound]
    if (!audio?.url) {warnings.push('Missing sound: '+c.sound); continue}
    rights(audio,c.sound)
    const sample=c.transient ? audio.transients?.[c.transient] : audio.transientSample ?? 0
    if (!Number.isInteger(sample) || sample<0) {warnings.push('Invalid transient: '+c.sound);continue}
    cues.push({id:c.sound,url:audio.url,time:marker/fps,db:c.gainDb ?? 0,
      offset:(c.offsetSamples || 0)/state.sampleRate, transient:sample/(audio.sampleRate || state.sampleRate)})
  }
  $('warnings').textContent=warnings.join(' · ')
  $('caption').textContent=x.id+' / '+(x.asset || x.motion+' · '+style)+' · '+(full?'Full source':'Selected range')
  if (!src?.url && !(record && x.motion && state.fixture && !styles.length)) {
    stage.textContent='Unavailable · '+(x.asset || x.motion+' / '+style)
    if (cues.length) $('warnings').textContent+=' · Cues unavailable without picture'
    return
  }
  const next=()=>{
    if (token!==generation) return
    stop()
    const following=board.items[board.items.indexOf(x)+1]
    if (sequence && following) {
      selected=following.id
      draw(true,false,true)
    }
  }
  if (src.url) {
    const media=document.createElement(src.kind==='image'?'img':src.kind)
    media.style.objectFit=full ? 'contain' : x.crop || 'contain'
    media.onerror=()=>{if(token===generation){stop();say('Cannot decode '+(x.asset || x.motion))}}
    stage.append(media)
    if (src.kind!=='image') {
      const seek=$('seek')
      seek.hidden=false
      seek.min=Math.round(start*fps)
      seek.max=Math.round(end*fps)-1
      const update=()=>{
        const frame=Math.floor(media.currentTime*fps)
        seek.value=frame
        $('clock').textContent='Source frame '+frame+' / '+seek.max+' · '+speed+'×'
      }
      seek.value=seek.min
      seek.oninput=()=>{silence();media.currentTime=Number(seek.value)/fps;update()}
      const valid=()=>token===generation && media.isConnected
      const native=!cues.length && (src.kind==='audio' || x.withAudio)
      const resync=()=>{if(valid()) sync(media,cues,muted || x.mute)}
      const volume=()=>{
        media.muted=!!(muted || x.mute || !native)
        $('audio').hidden=!native && !cues.length
        $('audio').disabled=!!x.mute
        $('audio').textContent=muted || x.mute?'Unmute':'Mute'
        $('audio').setAttribute('aria-pressed',muted || !!x.mute)
        resync()
      }
      $('audio').onclick=()=>{muted=!muted;volume()}
      volume()
      $('caption').textContent+=cues.length?' · WAV cues: '+cues.map(c=>c.id).join(', '):
        native?' · Source audio':' · Silent preview'
      if (src.kind==='audio') media.controls=true
      media.onloadedmetadata=()=>{
        if (!valid()) return
        media.currentTime=start
        media.playbackRate=speed
        update()
        if (play) prepare(cues).then(()=>valid() && media.play()).catch(e=>{
          if(valid()) say(e.message)
        })
      }
      media.onended=next
      media.onpause=media.onwaiting=media.onseeking=()=>{if(valid()) silence()}
      media.onseeked=()=>{if(valid()){update();resync()}}
      const monitor=()=>{
        if (!valid() || media.paused) return
        update()
        if (media.currentTime>=end) next()
        else timer=setTimeout(monitor,15)
      }
      media.onplaying=()=>{if(valid()){clearTimeout(timer);resync();monitor()}}
      media.src=src.url
      return
    }
    media.src=src.url
  } else {
    $('caption').textContent+=' · Illustrative motion · no library picture or cue playback'
    const title = document.createElement('div')
    title.textContent = x.copy || x.motion
    if (x.style==='paper') title.style.cssText='background:#f6efd9;color:#202526'
    stage.append(title)
    const from = x.motion==='wipe' ? {clipPath:'inset(0 100% 0 0)'} :
      x.motion==='rise' ? {transform:'translateY(60%)',opacity:0} : {transform:'scale(1.6)',opacity:0}
    const anim = title.animate([from,{transform:'none',opacity:1,clipPath:'inset(0)'}],
      {duration:600,fill:'both',easing:'ease-out'})
    anim.playbackRate = speed
    anim.currentTime = play ? start*1000 : 600
    if (!play) anim.pause()
  }
  if (play) timer = setTimeout(next,1000*(end-start)/speed)
}
function draw(play=false,full=false,sequence=false) {
  const x = current(), scroll = nav.scrollTop
  $('count').textContent = 'Sequence  /  '+board.items.length
  nav.replaceChildren()
  board.items.forEach((item,i)=>button(nav,String(i+1).padStart(2,'0')+'   '+item.id,
    item===x,()=>{selected=item.id;draw();save()}))
  nav.scrollTop = scroll
  $('choices').replaceChildren()
  for (const c of x.choices || []) {
    button($('choices'),c.label || c.asset || c.motion,
      c.asset ? c.asset===x.asset : c.motion===x.motion,()=>{
        const alt = {...x}
        delete alt.asset
        delete alt.motion
        Object.assign(alt,c.asset ? {asset:c.asset} : {motion:c.motion})
        if (x.choices.some(choice=>choice.settings)) alt.settings=c.settings
        check({...board,items:[alt]})
        board.items[board.items.indexOf(x)] = alt
        delete board.mediaHashes
        draw(true)
        save()
      })
  }
  for (const field of fields) {
    $(field).value = x[field] ?? (field==='crop'?'contain':'')
    $(field).onchange = () => attempt(()=>{
      let value = $(field).type==='number' ? $(field).valueAsNumber : $(field).value
      if (field==='style' && !value) value=state.style
      const updated = {...x,[field]:value}
      try { check({...board,items:[updated]}) }
      catch(e) { $(field).value=x[field]; throw e }
      if (field==='style' && value!==x.style) delete board.mediaHashes
      Object.assign(x,updated)
      save()
      if (field!=='notes') preview()
    })
  }
  preview(play,full,sequence)
}
function move(step) {
  const list=board.items, i=list.indexOf(current()), j=i+step
  if (!list[j]) return
  const duration = x => (x.outFrame-x.inFrame)*rate(state.fps)/rate(source(x)?.fps||state.fps)/rate(x.speed)
  const first=list[Math.min(i,j)], last=list[Math.max(i,j)]
  const gap = last.startFrame-first.startFrame-duration(first)
  const start=first.startFrame
  const after=Math.round(start+duration(last)+gap)
  if (after<start) throw Error('Adjust overlap before moving')
  last.startFrame=start
  first.startFrame=after
  ;[list[i],list[j]]=[list[j],list[i]]
  draw()
  save()
}
$('up').onclick=()=>attempt(()=>move(-1))
$('down').onclick=()=>attempt(()=>move(1))
$('play').onclick=()=>{selected=board.items[0].id;draw(true,false,true)}
$('trim').onclick=()=>preview(true)
$('full').onclick=()=>preview(true,true)
$('stop').onclick=stop
// Sound controls are bound to the current media element.
$('card').onclick=()=>{card=!card;preview()}
$('save').onclick=()=>attempt(save)
$('load').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if (!file) return
  try {
    const incoming=await checked(JSON.parse(await file.text()))
    if (!confirm('Replace this local draft? Export first to keep a copy.')) return
    board=incoming
    if (!current()) selected=board.items[0].id
    draw()
    save()
  } catch(e) { say(e.message) }
}
$('export').onclick=async ()=>{
  try {
    const output=await checked(board)
    const link=document.createElement('a')
    link.download='sequence.json'
    link.href=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  } catch(e) { say(e.message) }
}
draw()
nav.scrollTop=saved?.scroll || 0
nav.onscroll=()=>attempt(save)
if (saved) say('Restored local draft')
