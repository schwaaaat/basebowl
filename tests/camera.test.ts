import test from 'node:test'
import assert from 'node:assert/strict'
import {center,rack,type Frame} from '../src/contracts'
import {followPlay} from '../src/overhead'

test('the spare shot keeps a displaced last pin, runner and return together, then lets a miss go',()=>{
  const follow=followPlay()
  const pin=rack(1)[9]
  pin.pos.x+=2
  const f:Frame={
    tick:470,events:[{kind:'return',tick:470}],base:1,inside:false,lean:1,
    ball:{x:17,y:.39,z:-17},fielder:{x:17,y:0,z:-17},runner:{x:8,y:0,z:-8},pins:[pin]
  }
  follow.update(f)
  for(const yaw of [0,.34,-.26]){
    const box=follow.race(f,yaw)
    for(const p of [pin.pos,center(1),f.runner,f.ball]){
      const x=p.x-box.x,z=p.z-box.z
      assert.ok(Math.abs(x*Math.cos(yaw)-z*Math.sin(yaw))<box.width/2)
      assert.ok(Math.abs(x*Math.sin(yaw)+z*Math.cos(yaw))<box.depth/2)
    }
  }
  f.tick+=42
  f.events=[]
  f.ball={x:12,y:.39,z:-11}
  follow.update(f)
  f.tick+=72
  f.ball={x:2,y:.39,z:-1}
  follow.update(f)
  const finish=follow.race(f,0)
  assert.ok(finish.x-finish.width/2>f.ball.x)

  // Replaying starts at tick zero. The previous miss must not suppress a new chase.
  follow.update({...f,tick:0,base:undefined})
  const chase=follow.race(f,0)
  assert.ok(chase.x-chase.width/2<f.ball.x)
})
