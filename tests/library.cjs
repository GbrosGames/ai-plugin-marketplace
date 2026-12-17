// Optional real library test for review.cjs. All project writes go into the temp folder.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))

function observe() {
  window.events=[]
  const start=AudioBufferSourceNode.prototype.start
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(destination,...args){
    if (destination instanceof GainNode) this.gainNode=destination
    return connect.call(this,destination,...args)
  }
  AudioBufferSourceNode.prototype.start=function(at,offset,...args){
    const video=document.querySelector('video')
    const entry={time:video.currentTime,delay:at-this.context.currentTime,offset,
      gain:this.gainNode.gain.value,peak:this.buffer.getChannelData(0).some(x=>Math.abs(x)>0.001)}
    window.events.push(entry)
    this.addEventListener('ended',()=>entry.ended=true)
    return start.call(this,at,offset,...args)
  }
}

module.exports=async ({browser,test,download,temp})=>{
  const [library,index,samples,generators,dist]=process.argv.slice(3).map(p=>path.resolve(p))
  const project=path.join(temp,'private review')
  fs.mkdirSync(project)
  const write=(file,obj)=>fs.writeFileSync(path.join(project,file+'.json'),JSON.stringify(obj))
  const catalog=read(path.join(library,'catalog.json'))
  const motion=catalog.motions.find(m=>m.id==='outline-word-fill')
  const pin=catalog.sounds.find(s=>s.id==='motion.pin.d5')
  const external=read(index).assets[0]
  const promo={version:1,project:'External review',assets:index,sequence:'sequence.json',
    catalog:'@library/catalog.json',fps:'60/1',designSystem:'studio',sampleRate:48000}
  write('promo',promo)
  write('promo.local',{libraryRoot:library,mediaRoots:[samples,generators]})
  const title={id:'title',motion:motion.id,style:'studio',inFrame:12,outFrame:84,startFrame:120,
    speed:'3/2',crop:'cover',cues:[{marker:'fill',sound:pin.id,gainDb:-9,offsetSamples:480}]}
  write('sequence',{version:1,items:[title,{id:'proof',asset:external.id,inFrame:0,outFrame:48,
    speed:'1/1',startFrame:216}]})
  await test(browser,project,async page=>{
    const video=page.locator('video')
    const get=()=>page.evaluate(()=>events)
    assert.match(await page.innerText('#project'),/REVIEW/)
    assert.match(await page.innerText('#warnings'),/pending/)
    const state=await page.evaluate(async()=>await (await fetch('/state')).json())
    assert.deepEqual(state.sources['motion:'+motion.id].holds,motion.holds)
    assert.equal(JSON.stringify(state).includes('Samples/'),false)
    for (const style of ['studio','unity-pro','unity-personal']) {
      await page.fill('#style',style)
      await page.locator('#style').blur()
      await page.click('#trim')
      await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.5)
      const playing=await video.evaluate(v=>[v.muted,v.playbackRate,v.style.objectFit,v.src])
      assert.deepEqual(playing.slice(0,3),[true,1.5,'cover'])
      assert(playing[3].endsWith(state.sources['motion:'+motion.id].previews[style].url))
      const cue=(await get()).at(-1)
      assert(cue.peak)
      assert(Math.abs(cue.gain-10**(-9/20))<0.0001)
      assert(Math.abs(cue.delay-((54/30-cue.time)/1.5+0.01-pin.transientSample/48000))<0.005)
      const exportData=await download(page)
      assert.equal(exportData.mediaHashes['motion:'+motion.id+':'+style],motion.previews[style].sha256)
      assert.equal(exportData.mediaHashes['sound:'+pin.id],pin.sha256)
      assert.equal(exportData.items[0].style,style)
      assert.equal(exportData.mode,'review')
    }
    await page.waitForFunction(()=>events.at(-1)?.ended)
    await page.click('#audio')
    const count=(await get()).length
    await page.click('#trim')
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.6)
    assert.equal((await get()).length,count)
    await page.click('#audio')
    await page.locator('#seek').evaluate(s=>{s.value=20;s.dispatchEvent(new Event('input'))})
    await page.waitForFunction(n=>events.length>n+1,count)
    await page.click('#stop')
    await page.waitForFunction(()=>events.every(e=>e.ended))
    await page.click('nav button:nth-child(2)')
    await page.click('#full')
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.1)
    assert.equal(await video.evaluate(v=>v.videoWidth),1920)
    await page.click('nav button:first-child')
    await page.fill('#style','nonexistent')
    await page.locator('#style').blur()
    assert.match(await page.innerText('#stage'),/Unavailable/)
    assert.equal(await video.count(),0)
    console.log('Real MP4 styles, WAV timing, mute, seek, restart and external master passed')
  },observe)
  promo.catalog='broken.json'
  write('promo',promo)
  write('broken',{...catalog,motions:[{...motion,previews:{studio:{
    ...motion.previews.studio,path:'@library/'+motion.previews.studio.path}}}],
    sounds:[{...pin,path:'missing.wav'}]})
  await test(browser,project,async page=>{
    assert.match(await page.innerText('#warnings'),/Missing sound/)
    await page.click('#trim')
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.5)
    assert.equal(await page.evaluate(()=>events.length),0)
    console.log('Missing WAV diagnostic passed')
  },observe)
  if (!dist) return
  write('promo.local',{libraryRoot:dist,mediaRoots:[samples,generators]})
  write('promo',{...promo,mode:'delivery',catalog:'@library/catalog.json'})
  const clean={version:1,items:[{...title,cues:[]}]}
  write('sequence',clean)
  await test(browser,project,async page=>{
    const result=await download(page)
    assert.equal(result.mode,'delivery')
    const importBoard=async (board,expected)=>{
      await page.setInputFiles('#file',{name:'board.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(board))})
      await page.waitForFunction(msg=>document.querySelector('#status').textContent.includes(msg),expected)
      assert.deepEqual(await download(page),result)
    }
    await importBoard({...clean,mode:'review'},'mode differs')
    await importBoard({...clean,mediaHashes:{}},'Changed hash')
    await importBoard({version:1,items:[{id:'proof',asset:external.id,inFrame:0,outFrame:48,
      speed:'1/1',startFrame:0}]},'Pending')
    await page.fill('#style','unknown')
    await page.locator('#style').blur()
    await page.click('#export')
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Delivery blocked'))
    console.log('Delivery browser import and export gates passed')
  })
}
