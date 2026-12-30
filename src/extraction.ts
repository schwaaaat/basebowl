import {lot, dark, white, gold, mint, red, sin, cos, sat, ease} from './backlot'

// A cabinet game played absolutely straight until we pull back to the coin slot.
export const extraction=[{title:'REGIME CHANGE',cue:'out',sound:'chopper'}] as const

export const extractionSeconds=30, speechStart=10, extractionTitle=28.6, extractionOff=29.65
// RMS of regime.mp3 at 24 fps, quantized to 0..15 for muted playback and seeking.
const speechLevels=
  '0dedccfeda2588611fdca33ccca337fa7fbadcde75fdda99500e702fb1ae989fc9727cff703dfeb108fee79f6afcb718'+
  'eedc7983000000000000002fe14e9c6feca45dec200dc8619edbcefb1ea67ffa12dde86e8cfca61dffe7bdcccb531000'+
  '0000000000000000008ca2efef9bdbab9124debbaca53100000689fb9bba5200000df9198d16fad63efb626fddfd8b86'+
  'acedb00f5acccbe41bdb20000000000000004dfcb22dffc9efb79ed21ff625fffe6001deb5100000000000ffddfeacda'+
  '9ec9fefc13f79f618fdcbb5aa2efebfdaa44dff9bedddd702751'
function mouth(t:number){
  const frame=(t-speechStart)*24
  if(frame<0||frame>=speechLevels.length)return 0
  const i=Math.floor(frame),f=frame-i
  return (parseInt(speechLevels[i],16)*(1-f)+parseInt(speechLevels[i+1]??'0',16)*f)/15
}

export function renderExtraction(c:CanvasRenderingContext2D,_index:number,n:number){
  const t=n*extractionSeconds
  const {transform,end,box,path,oval,line,radial,vertical,label,mono,ball,pin,hazard}=lot(c,n)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const night='#070e1e', steel='#475b63',lime='#cdff52'
  function flag(x:number,y:number,s:number){
    transform(x,y,s)
    line(0,-9,0,101,night,5)
    oval(0,-7,5,5,gold)
    for(let i=0;i<24;i++){
      const h=4*sin(i*.22-7*t)
      for(let j=0;j<3;j++)box(4*i,h+j*17,4.4,17,[gold,'#1b47af',red][j])
      if(i%2===1&&i>=5&&i<=19)oval(4*i,23+h+.14*(i-12)**2,1.65,1.65,white)
    }
    end()
  }
  function palace(){
    box(-50,-50,460,360,vertical(-5,242,'#101336','#516285','#f18766'))
    oval(288,46,23,23,'#ffdc9c')
    for(let i=0;i<22;i++)oval(i*22-21,130+31*cos(i*12),53,40,'#192741')
    for(let i=0;i<43;i++){
      const x=i*9,y=98+51*sin(i*32)
      box(x,y,9,115,'#172034')
      for(let j=0;j<6;j++)if(sin(i*11+j*7)>.1)box(x+2,y+4+j*9,4,3,gold)
    }
    box(-30,177,420,93,vertical(177,270,'#7c6476',night))
    for(let i=-6;i<=6;i++)line(180+i*28,177,180+i*66,270,'#201732',1)
    for(let i=0;i<4;i++)line(-20,180+6*i*i,385,180+6*i*i,'#ffe49b39',2)
    flag(180,9,.61)
    box(48,86,264,92,'#b86154')
    for(let x=61;x<316;x+=34){
      box(x-8,99,17,72,'#331e3d')
      oval(x,100,8.5,11,'#331e3d')
      box(x-6,108,12,31,'#e79d61')
      box(x-3,108,2,31,'#683951')
      box(x+13,90,7,83,'#ffcb8d')
    }
    path('M36 91 V79 H119 L180 47 L241 79 H324 V91Z','#ffbe80',night,3)
    path('M138 77 L180 57 L222 77Z','#a74940')
    oval(180,70,7,7,gold)
    for(let i=0;i<4;i++)box(44-6*i,169+5*i,272+12*i,4,'#d18d76')
    for(const dir of [-1,1]){
      transform(180+dir*159,185,.84)
      path('M-9 0 Q14 -91 -5 -130 Q-2 -100 8 0Z',night)
      for(let i=-3;i<=3;i++){
        transform(0,-122,.87,i*.78+.12*sin(18*t))
        path('M0 0 Q-28 -43 -4 -73 L8 -56 L3 -52 Q18 -40 0 0',night)
        end()
      }
      end()
    }
  }
  function delta(x:number,y:number,r:number){
    transform(x,y,r/30)
    ball(0,0,30,0,'#54635b')
    path('M-32 -8 Q-29 -38 0 -37 Q32 -38 32 -8Z','#314448',night,3)
    line(-28,-11,29,-11,night,6)
    label('Δ',0,-23,15,white,16,mono)
    for(const [x,y] of [[-11,-6],[11,-6],[0,12]]){
      oval(x,y,10,10,night,steel,1)
      oval(x,y,7,7,radial(x-3,y-3,9,white,lime,'#139051'))
    }
    line(29,1,26,17,night,3)
    line(26,17,12,20,night,3)
    oval(14,20,5,3,night)
    end()
  }
  function hawk(x:number,y:number,s:number,a:number,beam=true){
    transform(x,y,s,a)
    if(beam)path('M61 11 L-32 295 H194Z',vertical(14,248,'#fffde097','#fff8c410'))
    path('M-41 -13 L-121 -22 L-139 -51 L-148 -51 L-141 -6 L-46 8Z','#233342',night,3)
    line(-110,-19,-113,-10,gold,4)
    transform(-139,-31,1,t*39)
    for(let j=0;j<4;j++){c.rotate(Math.PI/2);line(0,0,0,22,night,4)}
    end()
    oval(-139,-31,4,4,'#909794')
    path('M-49 -18 L-36 -32 H34 L68 -12 Q92 11 65 19 L-36 15 L-55 0Z',vertical(-31,16,'#5b7472','#223546',night),night,3)
    box(-21,-42,35,14,steel)
    oval(-22,-35,7,8,night)
    box(-31,-25,43,35,night)
    delta(-9,-8,14)
    path('M23 -26 L36 -26 L63 -9 H25Z','#73bacc',night,2)
    line(37,-25,45,-10,night,3)
    for(let j=0;j<11;j++)oval(-36+j*9,12,1,1,steel)
    for(const i of [-1,1]){
      line(i*37,14,i*42,25,night,5)
      oval(i*42,25,7,7,night)
      oval(i*42,25,3,3,steel)
    }
    line(0,-53,0,-40,night,6)
    oval(0,-53,116,5,'#08112960')
    line(-124*cos(47*t),-53-4*sin(47*t),124*cos(47*t),-53+4*sin(47*t),night,4)
    oval(63,12,5,4,white)
    oval(-143,-49,3,3,red)
    end()
  }
  function chief(x:number,y:number,s:number,shock:boolean,roll=0){
    transform(x,y,s,roll)
    pin(0,0,1,shock?'shock':'smug')
    path('M-24 -99 Q-40 -128 -8 -115 L0 -131 L14 -114 L30 -123 L21 -100Z',gold,dark,2)
    line(-23,-100,21,-100,red,4)
    oval(0,-101,6,6,mint,dark,1)
    for(let i=0;i<3;i++)line(-19+i*3,-49-i*3,20+i*3,-11-i*3,[red,'#1d57bc',gold][i],4)
    oval(-14,-23,8,8,gold,dark,1.6)
    label('P',-14,-22,12,dark,10,mono)
    end()
  }
  function claw(x:number,y:number,p:number){
    transform(x,y)
    line(0,-315,0,-27,night,8)
    line(2,-315,2,-27,steel,2)
    for(const d of [-1,1]){
      transform(0,-11,1,d*(p-.97)*.7)
      c.scale(d,1)
      path('M0 0 L34 19 L36 45 L13 62 L25 38 L23 26 L0 15Z',vertical(0,60,white,steel,white),night,3)
      end()
    }
    box(-19,-26,38,28,night)
    hazard(-16,-20,33,15)
    end()
  }
  if(t<2.12){
    palace()
    const p=at(0,2.15)
    hawk(410-165*p,78+19*p,.6,-.12)
    hawk(-143+271*p,93+6*sin(7*t),1.31,.08)
    box(14,199,196,43,'#091426dc')
    box(14,199,5,43,gold)
    label('CARACAS, VENEZUELA',115,212,15,white,169,mono)
    label('02:17   /   DELTA FORCE',115,231,11,mint,168,mono)
  }else if(t<3.95){
    box(0,0,360,270,vertical(0,260,'#14282e','#546566',night))
    box(16,24,328,172,night)
    box(24,33,312,154,'#1b3950')
    for(let i=0;i<66;i++)box(27+((i*75+t*37)%304),94+(i*59)%91,4,2,i%2?gold:red)
    for(let i=0;i<12;i++)oval(7+i*31,16,3,3,steel)
    delta(46,91,38)
    delta(152,119,72)
    const power=at(2.49,1.11)
    transform(174-15*at(3.63,.08),157)
    box(-52,-25,164,60,night)
    box(-43,-19,135,42,'#556870')
    for(let i=0;i<6;i++)box(69+i*9,-26,6,54,power>i/6?lime:steel)
    box(-36,-10,96,23,night)
    for(let i=0;i<8;i++)box(-31+i*11,-6,7,15,power>i/8?lime:'#263939')
    oval(114,1,13,26,mint,night,3)
    if(t>3.63){
      line(119,0,240,22,lime,26)
      line(119,0,240,22,white,11)
    }
    end()
    label('DISCOMBOBULATOR',180,220,27,lime,284,mono,night)
    label(power===1?'ARMED':'CHARGING',180,244,14,white,144,mono)
  }else if(t<7.48){
    palace()
    hawk(42,49,.54,.05,false)
    const lift=at(6.18,1.21),z=at(3.95,.63)
    for(let i=0;i<8;i++){
      const side=i<4?-1:1,x=180+side*(60+(i%4)*29)
      const lag=4.08+(side+1)*.125+(i%4)*side*.03
      const p=at(lag,.42),y=191+(i%2)*25
      transform(x+p*6*sin(i+t*14),y,.69,p*.39*sin(i+t*10))
      pin(0,0,1,p?'shock':'angry',0,'cap',1-.23*p*(1+cos(i+19*t)))
      if(p){
        const yy=-89*(1-.23*p*(1+cos(i+19*t)))
        for(const side of [-1,1]){
          transform(10*side,yy,1,t*21*side)
          oval(0,0,9,9,lime,night,1)
          path('M-6 -3 C-3 -12 9 -6 6 2 C3 9 -5 6 -4 0 Q-1 -5 2 0',null,night,2)
          end()
        }
        for(let j=0;j<3;j++)label('★',28*sin(t*8+j*2.1),-132+8*cos(t*8+j*2.1),14,gold,18,mono,night)
      }
      end()
    }
    const y=202-256*lift
    chief(180,y,1,t>4.36,.075*sin(t*19)*lift)
    if(t<4.83){
      const x=37+350*z
      for(let i=0;i<5;i++){
        const r=15+33*sat((t-4)*3)
        oval(x-i*22,125,r*.32,r,null,lime,4)
      }
      line(71,51,x,129,'#34ffb3ab',18)
      line(71,51,x,129,white,5)
    }
    if(t>=4.85)claw(180,y-115-173*(1-at(4.85,.95)),at(5.75,.36))
  }else if(t<8.9){
    const move=at(7.47,1.46)
    box(0,0,360,270,vertical(0,238,'#0e1e41','#a74c76','#ffbc75'))
    oval(250,143,62,62,'#ffda80')
    for(let i=0;i<37;i++)box((i*47+800-t*52)%400-20,202-43*sin(i*17),23,126,night)
    transform(60+263*move,71-22*move+5*sin(t*11),.89)
    hawk(0,0,1,.02,false)
    transform(0,16,1,.25*sin(t*8))
    chief(0,156,.89,true)
    line(0,-2,0,40,night,6)
    box(-19,38,38,18,night)
    hazard(-17,40,34,12)
    for(const s of [-1,1])line(14*s,47,22*s,99,steel,7)
    end()
    end()
  }else{
    box(0,0,360,270,vertical(0,270,'#491656','#140b35',night))
    for(let i=0;i<14;i++)line(i*31,0,i*31-41,270,'#801352',3)
    const close=at(9.95,1.65)-at(26.95,1.55)
    transform(277-75*close,106+20*close,1+.75*close)
    c.translate(-277,-106)
    box(20,9,209,248,night)
    box(26,14,197,235,'#ed164d')
    box(33,42,183,132,vertical(42,174,'#102448','#0c797a'))
    for(let i=0;i<9;i++)pin(46+20*i,178+10*cos(i*8),.38,'dead',sin(i*8)*.57)
    const drop=at(9.26,.38)
    chief(127,133+19*drop,.67,true,.33*drop)
    claw(127,56-at(9.34,.44)*91,1-at(9.05,.23))
    box(30,15,192,26,night)
    label('GRAB • A • PIN',125,29,18,gold,163,mono)
    for(let j=0;j<12;j++)oval(37+j*16,16,2,2,(j+Math.floor(t*8))%2?white:gold)
    path('M33 119 L96 43 H129 L33 154Z','#fff2')
    box(43,183,146,41,night)
    label('INSERT  25¢',116,201,18,lime,126,mono)
    const bounce=sin(Math.PI*at(9.51,.4))
    const open=mouth(t)
    transform(277,106-9*bounce+close*(1.5*sin(t*4)+2*open),1,close*(.055*sin(t*2.2)+.04*open))
    c.translate(-277,-106)
    ball(277,106,58,0,'#ff8414','smug',open)
    path('M217 98 C216 14 331 14 337 98',null,night,10)
    for(const x of [221,332])oval(x,99,11,23,'#294d70',night,3)
    end()
    line(236,143,206,166,night,9)
    line(205,175,201,133,steel,9)
    oval(201,129,12,12,red,night,2)
    oval(208,144,14,12,white,night,3)
    if(t>=9.58&&t<10.4)label('+1',275,33,28,lime,58,mono,night)
    end()
  }
}
