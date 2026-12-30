import {lot,dark,white,gold,red,sin,cos,ease,sat} from './backlot'

export const partyCallStart=4.78
// Mouth opening from the Kokoro call's 24 fps amplitude envelope.
const syllables='04b8689d8a56b8101ac71000ba8743000000'

export const features=[
  {title:'PARTY CRASHER',sound:'vest',cue:'clear'},
  {title:'LANE VIOLATION',sound:'crossing',cue:'clear'},
  {title:'CATCH LIMIT',sound:'pond',cue:'clear'},
  {title:'FINAL CALL',sound:'terminal',cue:'raid'},
] as const

let screen:HTMLImageElement|undefined
export function phoneScreen(image:HTMLImageElement){screen=image}

export function renderFeature(c:CanvasRenderingContext2D,index:number,n:number){
  const t=n*12
  const {transform,end,line,oval,box,path,label,mono,ball,pin,vertical,radial,city,set}=lot(c,n)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const cyan='#76f8ff',ink='#040d20'
  function camera(x:number,y:number,k:number,roll=0){
    transform(180,135,k,roll);c.translate(-x,-y)
  }
  function flare(x:number,y:number,r:number,color:string){
    if(r>0)oval(x,y,r,r,radial(x,y,r,white,color,'#ff520000'))
  }
  function burst(x:number,y:number,age:number,size=1){
    if(age<0||age>2)return
    const u=age/2
    transform(x,y,size)
    for(let i=0;i<32;i++){
      const a=i*2.4,r=(30+88*(i%7)/7)*Math.sqrt(u)
      const px=r*cos(a),py=r*sin(a)-62*u,k=(12+i%5*5)*(1-u)
      oval(px,py,k,k,radial(px,py,k+1,...(u<.32?[white,gold,'#f13414']:['#997467','#54404c',ink])))
    }
    flare(0,0,180*(1-sat(u*2)),gold)
    for(let i=0;i<55;i++){
      const x=(132+90*sin(7*i))*cos(i*9)*age,y=125*age*age-(48+182*sin(i*13))*age
      line(x,y,x+9*cos(i),y+7*sin(i),i%3?gold:white,2)
    }
    end()
  }
  function impact(age:number){
    if(age>=0&&age<.11)box(0,0,360,270,'rgba(255,244,198,'+(1-age/.11)+')')
  }
  function shadow(x:number,y:number,k:number){oval(x,y,28*k,6*k,'#02091a70')}
  function shoe(x:number,y:number){oval(x,y,14,7,ink,white,2)}
  function score(){
    const p=at(8.04,.2)
    if(!p)return
    transform(180,36,p)
    box(-105,-19,210,38,ink)
    box(-105,16,210,3,gold)
    label(index===3?'SPARE  /':'STRIKE  X',-41,0,21,gold,108)
    for(let j=0;j<10;j++){
      const x=25+j%5*16,y=j<5?-7:6
      oval(x,y,5,5,j===9&&index===3?cyan:red)
      line(x-2,y-2,x+2,y+2,white,1.5);line(x-2,y+2,x+2,y-2,white,1.5)
    }
    end()
  }
  if(index===0){
    const age=t-6.28,walk=at(.1,3.4)
    const close=at(2.82,.97)-at(5.96,.32)
    const shake=age<0?0:9*Math.exp(-4*age)
    camera(180+shake*sin(t*90),135-19*close+shake*cos(t*80),1+.91*close+.09*at(5.9,.5))
    set('#211243','#fa7954','#9b5d45',105)
    oval(276,64,31,31,'#ffe296')
    for(let i=0;i<17;i++){
      const h=26+17*sin(i*3.7)
      box(i*23,105-h,24,h,'#47283b')
      for(let j=0;j<3;j++)box(5+i*23+j*6,111-h,3,6,gold)
    }
    for(let i=0;i<24;i++){
      const x=i*16,y=24+19*sin(x*.018)
      line(x,y,x+16,24+19*sin((x+16)*.018),ink,2)
      flare(x,y,6,gold)
    }
    if(age>0){
      oval(180,155,98,40,'#613633')
      oval(180,155,91,33,radial(180,155,84,ink,'#281c27','#852e23'))
      for(let j=0;j<40;j++){
        const a=j*2.4,d=(age*48+17*j)%120
        oval(180+65*cos(a)+d*.11,157+23*sin(a)-d,1.6,2.4,d<60?gold:red)
      }
    }
    function guests(front:boolean){
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        if((sin(a)>.01)!==front)continue
        const k=.55+.14*sin(a),u=Math.max(0,age)
        const x=180+(126+41*sat(u*3))*cos(a),y=163+67*sin(a)
        shadow(x,y,k)
        const flight=sat(u/(1.08+.23*cos(j*9)))
        const fly=y-flight*(1-flight)*(461+155*cos(j*9))
        pin(x,fly,k,age>0?'dead':t>4?'shock':'look',flight*(j%2?7.85:-7.85)+.06*sin(5*t+j),j%3?'bow':'cap')
      }
    }
    guests(false)
    if(age<0){
      transform(180,262-93*walk+3*sin(t*17)*(1-walk))
      shadow(0,10,1.5)
      for(const d of [-1,1])shoe(17*d,5+d*9*sin(t*16)*(1-walk))
      const shout=parseInt(syllables[Math.floor((t-partyCallStart)*24)]??'0',16)/15
      transform(0,-47-2*shout)
      ball(0,0,41,0,'#405572','angry',shout)
      const cloth=vertical(-64,-16,white,'#f5dca7','#a67f71')
      path('M-41 -10 Q-55 -42 -30 -50 Q-23 -65 9 -61 Q48 -61 45 -24 L39 -10 Q0 -27 -41 -10Z',cloth,ink,3)
      path('M-44 -27 Q-4 -30 28 -56 Q53 -42 41 -15 Q7 -27 -41 -10Z',cloth,ink,2)
      path('M-39 -44 Q-14 -54 41 -15 Q10 -26 -41 -10 Q-51 -31 -39 -44Z',cloth,ink,2)
      path('M-40 -31 Q-9 -38 31 -19 M-33 -45 Q-10 -44 14 -30 M9 -40 L29 -51',null,'#a77d62',1.5)
      end()
      path('M-39 -28 L-26 -20 H26 L39 -28 L32 -2 H-32Z','#4f6043',ink,3)
      for(let j=-3;j<=3;j++){
        box(j*9-4,-20,8,18,'#912437')
        box(j*9-3,-19,3,14,'#ff6032')
      }
      transform(0,-47-2*shout)
      path('M-38 -6 Q-27 6 -15 2 Q-13 23 0 23 Q13 23 15 2 Q27 6 38 -6 Q37 18 26 24 L29 19 Q28 33 16 36 L17 32 L0 43 L-17 32 L-16 36 Q-30 31 -29 19 L-26 24 Q-38 17 -38 -6Z',vertical(1,42,'#412d31','#1a1422',ink),ink,2)
      for(const d of [-1,1]){
        transform(0,0);c.scale(d,1)
        path('M2 4 Q9 -2 21 5 L14 7 L2 6Z',ink)
        path('M32 8 Q31 17 23 20 M21 15 Q20 23 12 28 M12 25 L4 34',null,'#694842',1.7)
        end()
      }
      end()
      box(-12,-15,24,12,ink)
      label('0:0'+Math.ceil(-age),0,-9,8,red,22,mono)
      end()
    }
    guests(true)
    burst(180,143,age,1.45)
    end()
    if(t>=partyCallStart&&age<0)label(t<partyCallStart+.69?'ALLAHU':'ALLAHU ACKBOWL!',180,228,35,gold,319,undefined,ink)
    impact(age)
  }else if(index===1){
    const hit=t-6.27
    function duck(x:number,y:number,k:number,dead=false){
      transform(x,y,k)
      shadow(0,1,1.4)
      for(const d of [-1,1])oval(14*d,3+d*5*sin(16*t+x),15,5,'#ff9622',ink,2)
      pin(0,0,1,dead?'dead':'look')
      oval(-8,-25,19,12,gold,ink,2)
      path('M8 -81 L45 -76 Q22 -65 7 -73Z','#ff941e',ink,2)
      end()
    }
    function driver(){
      ball(0,0,48,0,'#b42340','look')
      oval(0,50,46,29,null,ink,9)
      oval(-41,40,11,12,white,ink,2)
      transform(40,12,.39,.15)
      box(-43,-73,86,149,ink);box(-36,-65,72,135,'#355779')
      oval(-19,-47,9,9,ink)
      end()
      oval(54,31,10,15,white,ink,2)
    }
    if(t<1.95){
      city(false)
      camera(180,135,1+.4*at(0,2))
      path('M-20 206 L52 53 Q177 22 309 56 L383 210Z','#77dfff99',ink,14)
      transform(183,124+3*sin(18*t));driver();end()
      box(0,188,360,85,'#da3231')
      box(0,195,360,6,'#ff8157')
      for(const x of [52,308])oval(x,225,31,20,white,ink,5)
      box(117,211,126,38,ink);label('NO  SPARES',180,230,20,gold,114,mono)
      end()
    }else if(t<4.33){
      city(true)
      camera(180,135,1.04+.1*at(2,2),-.09+.035*sin(t*4))
      oval(180,194,154,128,null,ink,22)
      box(114,5,132,260,ink);box(119,10,122,250,'#758ba3')
      if(screen?.naturalWidth)c.drawImage(screen,124,14,112,242)
      const p=at(2.62,1.28)
      ball(180,102+89*p,3+5*p,p*8)
      transform(241,235-8*sin(t*7),1,-.5)
      oval(0,55,42,59,white,ink,3)
      oval(0,-1,20,43,white,ink,3)
      end()
      end()
    }else{
      city(false)
      box(0,128,360,142,vertical(128,270,'#747988','#262c46'))
      for(let i=0;i<8;i++)path('M'+(i*48-10)+' 158 h28 l-18 73 h-31Z','#f6e7c5')
      const lead=290+29*(Math.min(t,6.27)-5)
      for(let i=0;i<10;i++){
        const x=lead-i*29,age=hit-i*.038
        const k=i?.35:.66
        if(age<0)duck(x,199+3*sin(i*9),k)
        else{
          const u=sat(age/(1.16+.12*sin(i*7)))
          transform(x,200-(110+29*cos(i*3))*4*u*(1-u),1,u*2*Math.PI)
          c.scale(1,1-.69*u**8);duck(0,0,k,true);end()
          for(let j=0;j<8;j++)oval(x+44*sin(j*8)*age,181+88*age*age-age*(90+84*cos(j)),3,1.7,white)
        }
      }
      if(t<6.25){
        box(20,57,70,44,gold);label('DUCK',55,79,20,ink,58,mono)
        line(55,101,55,147,ink,5)
      }
      transform(509-775*hit,194)
      path('M-193 4 L-184 -53 L-62 -69 L-21 -121 H100 L155 -55 L188 -43 V4Z','#de3233',ink,4)
      path('M-52 -66 L-12 -114 H91 L126 -66Z','#92d9ee',ink,4)
      transform(32,-92,.45);driver();end()
      box(-184,-44,42,14,gold)
      for(const x of [-123,124]){
        oval(x,0,33,33,ink);oval(x,0,21,21,'#b3cee1')
        for(let i=0;i<5;i++)oval(x+13*cos(t*32+i*1.257),13*sin(t*32+i*1.257),4,4,ink)
      }
      end()
      impact(hit)
    }
  }else if(index===2){
    const age=t-5.5
    function charge(x:number,y:number,r:number){
      transform(x,y,r/24,t<2?0:(t-2)*3)
      ball(0,0,24,0,'#11162a')
      box(-6,-29,12,7,ink)
      path('M0 -27 Q5 -49 19 -36',null,'#ffb941',3)
      if(t>.84)flare(19,-36,12+3*sin(t*45),gold)
      if(t>.84)for(let j=0;j<12;j++)line(19,-36,19+16*cos(j*9+t*10),-36+13*sin(j*9+t*10),gold,1)
      end()
    }
    function lake(){
      box(0,0,360,270,vertical(0,270,'#fb7454','#ffdf70','#268d92','#0a354e'))
      oval(240,64,33,33,'#fff8b7')
      for(let i=0;i<44;i++){
        const x=i*9,y=44+29*sin(i*.18)+12*cos(i*4)
        path('M'+x+' '+y+' l18 70 h-36Z','#225563')
      }
      box(0,98,360,172,vertical(98,270,'#60c1ae','#135573',ink))
      for(let i=0;i<120;i++){
        const x=181+191*sin(37*i+t*.22),y=99+i*41%172
        line(x-9,y,x+8,y,Math.abs(x-240)<32?'#ffcf7699':'#d3ffff40',1.4)
      }
    }
    if(t<3.93){
      lake()
      const toss=at(2.09,1.78),arm=at(1.74,.48)
      camera(180-64*(1-arm),135,1+.48*(1-arm))
      for(let j=0;j<5;j++)box(j*32,179,15,95,'#553833')
      box(0,166,148,21,'#ac6940');box(0,166,148,4,gold)
      ball(66,120,45,-.23+.54*arm,'#287a56','smug')
      path('M18 101 Q37 46 95 77 L118 96Z','#b69446',ink,3)
      line(94,138,137,124-29*arm,ink,9)
      oval(137,124-29*arm,14,12,white,ink,2)
      if(t<1.3){
        box(158,87,17,33,red);box(158,84,17,9,ink)
        flare(159,77,13,gold)
      }
      charge(137+141*toss,112-29*arm-92*4*toss*(1-toss)+77*toss,24-12*toss)
      end()
    }else if(age<1.05){
      box(0,0,360,270,vertical(0,270,'#51caae','#074167','#03122c'))
      for(let i=0;i<11;i++)path('M'+(i*39)+' 0 l-110 270 h31 l99 -270Z','#a6fff61a')
      for(let i=0;i<90;i++)oval(i*43%360,270-(i*71+t*41)%270,2,3,null,'#dffefe66',1)
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,u=Math.max(0,age)
        transform(180+136*cos(a),145+81*sin(a)-185*u*u,.47,.21*sin(t*4+i)+u*7)
        path('M-20 -22 L-56 -45 V2Z','#ff8343',ink,3)
        pin(0,0,1,age>0?'dead':'shock')
        end()
      }
      if(age<0)charge(180,162*at(3.93,1.52),21)
      burst(180,145,age,1.15)
      if(age>0)oval(180,145,age*262,age*201,null,cyan,8)
      impact(age)
    }else{
      lake()
      for(let i=0;i<10;i++){
        const u=at(6.56+i*.108,.43)
        if(!u)continue
        const x=44+68*(i%5),y=121+40*Math.floor(i/5)+3*sin(t*4+i)
        oval(x,y,32*u,7*u,null,cyan,1)
        transform(x,y,.44*u,1.57+.11*sin(i*11+t*3))
        pin(0,22,1,'dead')
        end()
      }
      for(let i=0;i<80;i++){
        const u=t-6.55,x=180+sin(i*11)*171*u
        const y=151-213*(1+cos(31*i))*u+312*u*u
        if(y<162)oval(x,y,2,5,cyan)
      }
    }
  }else{
    // Freeze the surveillance clock and blocking together. Only the visor flare moves.
    const f=Math.min(t,5.8)+Math.max(0,t-6.8),age=t-6.87
    const push=at(3.2,2.6)-at(7,1.2)
    camera(180-22*push,135-29*push,1+.53*push+.04*sin(f*3),-.022+.007*sin(f*5))
    box(-50,-50,460,370,vertical(0,270,'#153348','#819799','#18313b'))
    for(let j=-1;j<7;j++){
      const x=j*73-17
      box(x,7,70,193,'#152435')
      box(x+4,12,61,185,vertical(12,200,'#57788d','#11202b'))
      if(j!==1){
        transform(j===0?23:0,0)
        box(x+12,51,46,71,'#a8a79b')
        box(x+17,57,36,18,ink)
        label('PHONE',x+35,66,10,white,33,mono)
        for(let i=0;i<12;i++)box(x+31+7*(i%3),82+8*Math.floor(i/3),5,6,ink)
        if(j!==0)path('M'+(x+21)+' 83 q-9 11 0 25',null,ink,6)
        end()
      }
      line(x+10,17,x+47,17,'#b1eefa',3)
      line(x,200,x-55,300,'#aceffc44',2)
    }
    box(217,19,138,33,ink);label('←  GATES  7–10',286,36,14,gold,127,mono)
    const x=404-175*ease((f-.74)/5)
    function escort(x:number,y:number){
      shadow(x,y+33,1.2)
      ball(x,y,32,0,'#713525','angry')
      box(x-33,y-29,66,11,ink);box(x-21,y-39,42,13,ink)
      oval(x,y-30,6,7,gold)
    }
    escort(x+49,118)
    const turn=at(5.1,.7),yaw=(1-turn)*2.65+.16
    const caller=92+19*turn
    transform(caller,112,1,-.13+.17*turn)
    // The rear hemisphere has no finger holes. Rotate the cap and glasses
    // around the same axis so the caller turns over his right shoulder.
    oval(0,0,44,44,radial(-16,-26,68,'#b4d3de','#4a6273','#19253a',ink),ink,3)
    for(let i=0;i<5;i++){
      const y=3+i*8,w=Math.sqrt(41*41-y*y)
      path('M'+(-w)+' '+y+' Q0 '+(y+9)+' '+w+' '+y,null,'#9cbebe',4)
    }
    const facing=Math.max(0,cos(yaw))
    if(facing>0){
      transform(43*sin(yaw),0)
      c.scale(facing,1)
      for(const d of [-1,1])oval(d*16,-6,15,11,ink,'#98886c',2)
      line(-5,-7,5,-7,ink,5)
      if(t>=5.8&&t<6.87){
        const glow=at(5.8,.25)
        for(const d of [-1,1]){
          flare(d*16,-6,26*glow,'#ff1616')
          line(d*16-24*glow,-6,d*16+24*glow,-6,'#ff4949aa',2)
          oval(d*16,-6,4*glow,5*glow,white)
        }
      }
      end()
    }
    path('M-43 -18 Q-40 -51 0 -51 Q37 -51 43 -18 Q0 -11 -43 -18Z','#252736',ink,3)
    path('M0 -50 Q18 -40 19 -18 M0 -50 Q-18 -40 -19 -18',null,'#485464',1.6)
    oval(0,-51,5,2,ink)
    if(cos(yaw)<0){
      transform(-31*sin(yaw),-19)
      c.scale(-cos(yaw),1)
      path('M-15 1 Q-13 -15 0 -15 Q13 -15 15 1Z','#68808c',ink,2)
      box(-15,-5,30,6,ink)
      for(let i=-2;i<=2;i++)oval(i*5,-2,1,1,'#a9c0c6')
      end()
    }
    const brim=sin(yaw)
    line(8*brim,-18,58*brim+24*facing,-18,ink,7)
    end()
    const receiver=caller-38-13*turn
    path('M41 115 Q24 213 '+receiver+' 125',null,ink,3)
    transform(receiver,108+17*turn,1,-.24-.38*turn)
    path('M0 -18 Q-12 0 0 18',null,ink,9)
    for(const d of [-1,1])oval(0,d*18,8,7,'#273649',ink,3)
    oval(-8,3,9,11,white,ink,2)
    end()
    const fall=at(6.87,.86)
    transform(x-24*fall,203,1,1.48*fall)
    pin(0,0,1.09,age>=0?'dead':'look')
    box(-25,-41,50,26,'#ad6c43')
    for(const d of [-1,1])oval(9*d,-28,8,8,null,ink,3)
    end()
    escort(x+75,173)
    const aim=at(5.14,.66)-.78*at(7.12,.56)
    transform(caller+22,136,1,1.37*(1-aim)-.32*aim-.22*Math.max(0,sin(Math.PI*sat(age/.26))))
    line(0,0,38,0,ink,12)
    box(31,-8,33,11,ink);box(35,-1,10,17,ink)
    oval(35,5,10,10,white,ink,2)
    if(age>=0&&age<.17)flare(66,-4,41,gold)
    end()
    if(age>=0)for(let i=0;i<21;i++){
      const u=sat(age/1.32)
      transform(x+u*(130+54*cos(i*13)),106+213*u*u-152*u*sin(i*7),1,u*i)
      box(-4,-2,8,5,i%4?white:red);end()
    }
    end()
    for(let y=0;y<270;y+=3)box(0,y,360,1,'#00132a39')
    label('CAM  03    16:42:0'+Math.floor(f),103,244,13,white,180,mono,ink)
    if(t<5.8||t>=6.8)oval(331,23,4,4,red)
    impact(age)
  }
  score()
}
