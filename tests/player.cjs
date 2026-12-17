// Exercise a generated candidate with the real Remotion Player and a diagnostic layer.
const {chromium} = require('playwright')
const {buildSync} = require('esbuild')
const assert = require('node:assert/strict')
const path = require('node:path')
const dir = path.resolve(process.argv[2])
const {outputFiles} = buildSync({
  stdin: {loader:'tsx',resolveDir:dir,contents:`
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    import {Player} from '@remotion/player'
    import {Cut} from './Cut'
    import timeline from './timeline.json'
    const ref=React.createRef()
    const Scene=()=> <Cut timeline={timeline} renderShot={(shot,frame)=>
      <span>{shot.id + ':' + frame}</span>}/>
    createRoot(document.getElementById('root')).render(<Player ref={ref} component={Scene}
      compositionWidth={320} compositionHeight={180} fps={60} durationInFrames={timeline.frames}/>)
    window.seek=frame=>ref.current.seekTo(frame)
  `},
  bundle:true,write:false,nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean)
})
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const page=await browser.newPage()
    page.on('pageerror',console.error)
    await page.setContent('<div id="root"></div>')
    await page.addScriptTag({content:outputFiles[0].text})
    await page.waitForTimeout(300)
    assert.equal(await page.locator('span').count(),0)
    for (const [frame,label] of [[120,'title:0'],[228,'title:108'],[299,'title:179'],
                                 [300,'take:0'],[324,'take:24'],[395,'take:95']]){
      await page.evaluate(f=>window.seek(f),frame)
      await page.getByText(label,{exact:true}).waitFor({timeout:3000})
    }
    console.log('Remotion Player boundary checks passed')
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
