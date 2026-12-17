import React from 'react'
import {Sequence, useCurrentFrame} from 'remotion'
import board from './sequence.json'

type Shot = typeof board.items[number]
type Timing = Shot & {endFrame: number, sourceFps: string}
type Props = {
  timeline: {items: Timing[], mode: string}
  renderShot: (shot: Timing, localFrame: number) => React.ReactNode
}

function Layer({shot, renderShot}: {shot: Timing} & Pick<Props, 'renderShot'>) {
  return <>{renderShot(shot, useCurrentFrame())}</>
}

// Supply the production resolver's timings and the campaign's pinned renderer.
export function Cut({timeline, renderShot}: Props) {
  if (timeline.mode !== board.mode || timeline.items.length !== board.items.length)
    throw new Error('Resolve the matching board and mode before rendering')
  return <>{board.items.map(shot => {
    const timing = timeline.items.find(item => item.id === shot.id)
    if (!timing || timing.endFrame <= shot.startFrame ||
        Object.entries(shot).some(([key, value]) =>
          JSON.stringify(timing[key as keyof Shot]) !== JSON.stringify(value)))
      throw new Error('Resolve timeline for ' + shot.id)
    return <Sequence key={shot.id} name={shot.id} from={timing.startFrame}
      durationInFrames={timing.endFrame - timing.startFrame}>
      <Layer shot={timing} renderShot={renderShot}/>
    </Sequence>
  })}</>
}
