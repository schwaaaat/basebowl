import {lot,white,dark,red,gold,mint,sin,cos,ease} from './backlot'

export function renderAutomation(c:CanvasRenderingContext2D,n:number){
  const t=14*n
  const {box,oval,line,path,label,mono,transform,end,pin,vertical,radial,city}=lot(c,n)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const fired=t>=2.6, done=t>=10.32
  function machine(x:number,y:number,r:number){
    transform(x,y,r/40)
    oval(0,39,41,6,'#080a2199')
    oval(0,0,40,40,vertical(-40,40,'#101834','#accfee','#fff','#465779','#091120','#a3b6ca','#212643'),dark,2)
    transform(0,0,1,t*6)
    for(const a of [0,2.1,4.2])oval(26*cos(a),26*sin(a),5,5,dark,'#b5d7ee',1)
    end()
    path('M-39 -11 L0 -3 L39 -11 L37 7 L0 15 L-37 7Z',dark)
    line(-30,-3,0,5,red,5);line(0,5,30,-3,red,5)
    const scan=21*sin(t*11)
    oval(scan,3,21,21,radial(scan,3,21,'#fff','#ff2104aa','#ff000000'))
    oval(scan,3,3,4,white)
    end()
  }
  if(t<4.7||done){
    box(0,0,360,270,vertical(0,270,'#05142c','#206680','#090e22'))
    for(let j=0;j<12;j++){
      box(32*j,0,30,270,'#020b2544')
      for(let i=0;i<15;i++)box(j*32+5,i*18,5,2,sin(i*9+j+t*5)>.6?mint:'#346287')
    }
    const zoom=done?1.13:1+.06*at(0,2.5)
    transform(180,96,zoom);c.translate(-180,-96)
    box(60,32,240,121,'#7194ad')
    box(63,35,234,115,dark)
    box(69,41,222,27,fired&&!done?red:'#12645e')
    label('PIN A.I.   /   '+(done?'COMPLETE':fired?'RESTRUCTURING':'LIVE DEMO'),180,55,16,white,212,mono)
    const rows=['PRODUCTIVITY','EMPLOYEES','PINS REMAINING']
    const values=[done?'100%':fired?'99%':'12%',fired?'0':'3',done?'0':'8,000,000']
    for(let j=0;j<3;j++){
      box(69,71+j*26,222,23,'#182d44')
      label(rows[j]!,132,83+j*26,14,white,120,mono)
      label(values[j]!,242,83+j*26,16,j===1&&fired&&!done?'#ff7460':mint,89,mono)
    }
    end()
    box(0,222,360,48,'#14324e')
    line(0,222,360,222,'#8bc6e2',4)
    if(done)return
    for(let j=0;j<3;j++){
      const x=65+115*j,y=238-18*Math.max(0,sin(t*9+j))*(fired?0:at(1,.4))
      transform(x,y,.83,.055*sin(t*6+j))
      pin(0,0,1,fired?'shock':'smug',0,'bow')
      for(const d of [-1,1])oval(10*d,-89,10,10,'#9deeff40',dark,3)
      line(-4,-107,-9,-114,dark,2)
      line(0,-107,0,-116,dark,2)
      end()
      if(fired){
        transform(x,280-67*at(2.6+j*.12,.3),1,.06*(j-1))
        box(-47,-17,94,38,white)
        label('FIRED',0,3,23,red,84,mono)
        end()
      }
    }
    if(!fired){
      box(74,233,212,27,dark)
      label('WE AUTOMATED OUR JOBS!',180,247,15,gold,203,mono)
    }
  }else if(t<8.45){
    city(true)
    for(let i=0;i<3;i++){
      const s=t-4.7-i*.81
      const x=181*s-72,y=174+37*i,k=.46+i*.26
      for(let j=0;j<4;j++){
        const px=97+70*j+13*s,age=(x+35*k-px)/181
        if(age<0)pin(px,y-6*Math.abs(sin(t*17+j)),k*.66,'shock',.18)
        else if(age<.84)for(let h=0;h<15;h++){
          transform(px+age*(58+122*cos(h*7)),y+age*(388*age-185-143*sin(h*11)),k,h+t*12)
          path('M-9 -3 L6 -8 L10 4 L-3 8Z',h%4?white:red,dark,1)
          end()
        }
      }
      machine(x,y-41*k,41*k)
    }
  }else{
    box(0,0,360,270,'#050b21')
    for(let i=0;i<90;i++)oval(i*71%360,i*i*13%270,1,1,white)
    transform(180,133,1-.24*at(8.45,1.8))
    oval(0,0,111,111,radial(-32,-51,168,'#8feefa','#0863c3','#070f37'),'#a8faff',3)
    path('M-98 -41 L-58 -87 L-11 -71 L-32 -47 L-20 -20 L-49 -4 L-32 12 L-3 19 L-21 51 L-42 87 L-58 39 L-48 17 L-81 -9Z M7 -62 L62 -78 L97 -28 L60 -25 L37 1 L24 -22 L4 -20 L35 12 L9 65 L-7 8 L-22 -5Z','#6ed093')
    for(let i=0;i<24;i++){
      const u=at(8.46+i*.055,.41),x=82*cos(i*5)*sin(i*3),y=85*sin(i*5)
      if(u>0)oval(x,y,36*u,36*u,radial(x,y,36*u,white,gold,red,'#ff000000'))
    }
    end()
    machine(360-120*(t-8.45),215-48*(t-8.45),24+21*(t-8.45))
  }
}
