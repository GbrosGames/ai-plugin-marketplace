// Run with Node 18+, Playwright, Chrome, Python and FFmpeg.
const {chromium} = require('playwright')
const {spawn,execFileSync} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'review-'))
const kit = process.env.PROMO_PLUGIN || path.resolve(__dirname,'../plugins/promo-kit')

async function test(browser, project, run, init) {
  const proc = spawn('python',[path.join(kit,'review.py'),project,'--port','0'],{stdio:['ignore','pipe','inherit']})
  try {
    const url = await new Promise((resolve,reject)=>{
      proc.stdout.once('data',data=>resolve(String(data).trim()))
      proc.once('exit',()=>reject(Error('Launcher exited')))
    })
    const page = await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(5000)
    if (init) await page.addInitScript(init)
    await page.goto(url)
    await page.waitForSelector('nav button')
    await run(page)
    assert.deepEqual(errors,[])
    await page.close()
  } finally { proc.kill() }
}

async function download(page) {
  const event=page.waitForEvent('download')
  await page.click('#export')
  return JSON.parse(fs.readFileSync(await (await event).path(),'utf8'))
}

async function main() {
  const browser=await chromium.launch({channel:'chrome'})
  try {
    await test(browser,path.join(kit,'fixture'),async page=>{
      assert.match(await page.innerText('#info'),/24\/1/)
      await page.click('#choices button:nth-child(2)')
      await page.click('#down')
      await page.fill('#notes','hold')
      await page.fill('#inFrame','3')
      await page.click('#save')
      await page.reload()
      const board=await download(page)
      assert.equal(board.items[1].motion,'wipe')
      assert.equal(board.items[1].inFrame,3)
      assert.equal(await page.inputValue('#notes'),'hold')
      await page.click('#up')
      page.on('dialog',dialog=>dialog.accept())
      await page.setInputFiles('#file',{name:'board.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(board))})
      await page.waitForSelector('nav button:nth-child(2)[aria-pressed=true]')
      assert.deepEqual(await download(page),board)
      for (const width of [1160,390]) {
        await page.setViewportSize({width,height:820})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,width+'.png')})
      }
      const long={...board,items:Array.from({length:35},(_,i)=>({...board.items[0],id:'shot'+i,startFrame:i*48}))}
      await page.setInputFiles('#file',{name:'long.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(long))})
      await page.click('nav button:nth-child(33)')
      await page.click('#save')
      const scroll=await page.locator('nav').evaluate(n=>n.scrollTop)
      assert(scroll>0)
      await page.reload()
      await page.waitForSelector('nav button:nth-child(33)[aria-pressed=true]')
      assert.equal(await page.locator('nav').evaluate(n=>n.scrollTop),scroll)
    })
    const loops=path.join(temp,'loops')
    execFileSync('python',[path.join(kit,'audition.py'),loops])
    await test(browser,loops,async page=>{
      for (const id of ['high','low']) {
        await page.getByText(id,{exact:true}).click()
        await page.waitForFunction(()=>document.querySelector('audio')?.currentTime>0)
        assert.equal(await page.locator('audio').evaluate(a=>a.duration),6)
        assert.equal((await download(page)).items[0].asset,id)
      }
    })
    if (process.argv[2]) await test(browser,process.argv[2],async page=>{
      const {mode,mediaHashes,...sequence}=await download(page)
      assert.equal(mode,'review')
      assert.equal(Object.keys(mediaHashes).length,2)
      assert.deepEqual(sequence,JSON.parse(fs.readFileSync(path.join(process.argv[2],'sequence.json'))))
      await page.click('nav button:nth-child(2)')
      await page.click('#full')
      await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0)
      assert.equal(await page.locator('video').evaluate(v=>v.duration),3)
      await page.click('#trim')
      await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=0.4)
      assert.equal(await page.locator('video').evaluate(v=>v.playbackRate),1.5)
      await page.fill('#inFrame','31')
      await page.click('#save')
      assert.match(await page.innerText('#warnings'),/contact/)
    })
    if (process.argv[3]) await require('./library.cjs')({browser,test,download,temp})
    console.log('Review tests passed')
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
