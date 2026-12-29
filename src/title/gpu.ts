/// <reference types="@webgpu/types" />
import code from './scene.wgsl?raw'

// Rasterize a narrow geodesic strip. Circular phase interpolates through stitch boundaries.
function seamMap(){
  const w=2048,h=w/2, data=new Uint8Array(w*h*4)
  const tau=Math.PI*2
  function point(t:number){
    return [.75*Math.cos(t)+.25*Math.cos(3*t),.75*Math.sin(t)-.25*Math.sin(3*t),Math.sqrt(.75)*Math.sin(2*t)]
  }
  const points=Array.from({length:8193},(_,i)=>point(tau*i/8192))
  const lengths=[0]
  for(let i=1;i<points.length;i++)
    lengths.push(lengths[i-1]+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])))
  for(let i=0;i<8192;i++){
    const [x,y,z]=points[i], [a,b,c]=points[i+1].map((v,k)=>(v-points[i][k])/(lengths[i+1]-lengths[i]))
    const phase=tau*108*lengths[i]/lengths[8192]
    const r=127+126*Math.cos(phase),g=127+126*Math.sin(phase)
    for(let j=-96;j<=96;j++){
      const d=j*.00125
      const u=Math.atan2(z+d*(x*b-y*a),x+d*(y*c-z*b))/tau+.5
      const v=Math.asin((y+d*(z*a-x*c))/Math.sqrt(1+d*d))/Math.PI+.5
      const k=(Math.floor(v*h)*w+(Math.floor(u*w)%w))*4
      data[k]=r;data[k+1]=g;data[k+2]=128+j;data[k+3]=255
    }
  }
  return data
}
export type Scene={draw:(values:number[],scale:number)=>void,destroy:()=>void}
export async function createScene(canvas:HTMLCanvasElement,progress:(n:number)=>void,lost:()=>void):Promise<Scene>{
  const adapter=await navigator.gpu?.requestAdapter()
  if(!adapter)throw Error('No adapter')
  progress(.1)
  const device=await adapter.requestDevice()
  progress(.2)
  const ctx=canvas.getContext('webgpu')!
  let disposed=false
  function destroy(){
    disposed=true
    ctx?.unconfigure()
    device.destroy()
  }
  device.lost.then(()=>{if(!disposed)lost()})
  try{
    const format=navigator.gpu.getPreferredCanvasFormat()
    ctx.configure({device,format,alphaMode:'opaque'})
    const module=device.createShaderModule({code})
    progress(.3)
    for(const m of (await module.getCompilationInfo()).messages)
      if(m.type!=='info')throw Error(m.lineNum+' '+m.message)
    progress(.4)
    const pipeline=device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format}]}})
    const flags=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST
    const seam=device.createTexture({size:[2048,1024],format:'rgba8unorm',usage:flags})
    const strip=seamMap()
    progress(.5)
    device.queue.writeTexture({texture:seam},strip,{bytesPerRow:8192},[2048,1024])
    progress(.6)
    const volume=device.createTexture({dimension:'3d',size:[64,64,64],format:'r8unorm',usage:flags})
    const noise=new Uint8Array(64**3)
    let seed=517
    for(let i=0;i<noise.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0; noise[i]=seed>>>24}
    progress(.7)
    device.queue.writeTexture({texture:volume},noise,{bytesPerRow:64,rowsPerImage:64},[64,64,64])
    const sampler=device.createSampler({magFilter:'linear',minFilter:'linear',addressModeU:'repeat',addressModeV:'repeat',addressModeW:'repeat'})
    const buffer=device.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    progress(.8)
    const pipe=await pipeline
    const group=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:
      [{buffer},sampler,seam.createView(),volume.createView()].map((resource,binding)=>({binding,resource}))})
    progress(.9)
    return {destroy,draw(values,scale){
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h||disposed)return
      const s=Math.min(scale,device.limits.maxTextureDimension2D/Math.max(w,h))
      if(canvas.width!==Math.round(w*s))canvas.width=Math.max(1,Math.round(w*s))
      if(canvas.height!==Math.round(h*s))canvas.height=Math.max(1,Math.round(h*s))
      device.queue.writeBuffer(buffer,0,new Float32Array([canvas.width,canvas.height,...values]))
      const encoder=device.createCommandEncoder()
      const pass=encoder.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
      pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.draw(3);pass.end()
      device.queue.submit([encoder.finish()])
    }}
  }catch(e){destroy();throw e}
}
