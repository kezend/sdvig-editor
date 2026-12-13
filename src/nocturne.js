// Three single-ink and two-ink spreads. Units are 700 × 1000 per leaf.
// The same unobstructed areas on both sides are available to the reading layer.
(()=>{
  const serif='Georgia, "Times New Roman", serif',sans='Onest, Arial, sans-serif',TAU=2*Math.PI;
  const duo=new WeakMap(),clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  function printed(src,tone){
    const stored=duo.get(src);
    if(stored?.tone===tone)return stored.plate;
    const w=src.width,h=src.height,s=Math.min(1,2000/Math.max(w,h));
    const plate=document.createElement('canvas');
    plate.width=Math.max(1,Math.round(w*s));plate.height=Math.max(1,Math.round(h*s));
    const g=plate.getContext('2d',{willReadFrequently:true});
    g.drawImage(src,0,0,plate.width,plate.height);
    let img=g.getImageData(0,0,plate.width,plate.height),a=img.data,r=122208;
    g.fillStyle=tone;
    const hex=g.fillStyle,base=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    for(let i=0;i<a.length;i+=4){
      const v=(a[i]*.29+a[i+1]*.61+a[i+2]*.10)/255;
      r^=r<<13;r^=r>>>17;r^=r<<5;
      const z=clamp((v-.035)*1.16+((r&255)-128)*.00096,0,1);
      for(let c=0;c<3;c++)a[i+c]=base[c]+(255-base[c])*z;
    }
    g.putImageData(img,0,0);duo.set(src,{tone,plate});return plate
  }
  window.nocturne=function(g,src,lines=[],images=[],variant=0,seed=347,opts={}){
    const which=Math.abs(variant|0)%3,paper=['#fffefb','#f6efdf','#211513'][which];
    const ink=opts.color||['#141416','#705392','#f5e7bf'][which];
    const S=src.width/src.height>=1.06,W=S?1400:700,ar=(src.width/W)/(src.height/1000);
    const density=clamp(opts.density||1,.5,1.5),scale=clamp(opts.scale||1,.5,1.5);
    const offset=clamp(opts.offset||0,-.3,.3),read=!!opts.reading;
    let rn=(seed+which*97371)>>>0;
    const random=()=>{rn=(Math.imul(rn,1664525)+1013904223)>>>0;return rn/4294967296};
    const imagesIn=images.filter(a=>a.w>.02&&a.h>.023).sort((a,b)=>b.w*b.h-a.w*a.h);
    if(!imagesIn.length)imagesIn.push({x:0,y:0,w:1,h:1});
    const real=lines.filter(t=>t.text?.trim()&&t.w>0&&t.h>0).map(t=>({...t,text:t.text.trim().replace(/\s+/gu,' ')}));
    const pages=real.filter(t=>t.y>.82&&/^\d{1,4}$/.test(t.text)).map(t=>t.text);
    const source=real.filter(t=>!/^\d{1,4}$/.test(t.text)&&t.w*src.width>t.h*src.height*.83).sort((a,b)=>b.h-a.h);
    const byLine=(a,b)=>Math.abs(a.y-b.y)<.01?a.x-b.x:a.y-b.y;
    const title=source.filter(t=>t.h>=source[0].h*.69).sort(byLine).slice(0,4);
    const tokens=rows=>rows.map(t=>t.text).join(' ').replace(/(\p{L})- (\p{Ll})/gu,'$1$2').split(' ').filter(Boolean);
    const body=tokens(source.slice().sort((a,b)=>Math.floor(a.x*9)-Math.floor(b.x*9)||a.y-b.y));
    const titleList=tokens(title).map(s=>s.replace(/^[.,—«»:\-]+|[.,:«»?!]+$/gu,'')).filter(t=>t.length>2&&!/^[\d.]+$/.test(t));
    const main=titleList[0]||body[0]||'',next=titleList.find(t=>t!==main)||body.find(t=>t!==main)||main;
    const digits=[...new Set([...pages,...real.flatMap(t=>t.text.match(/\d{1,4}/g)||[])])];
    const bit=(i,n)=>body.length?body.slice(i%body.length,i%body.length+n).join(' '):'';
    function phrase(arr,n=19){
      let out='';
      for(const token of arr){
        if(out&&out.length+1+token.length>n)break;
        out+=(out?' ':'')+token;
      }
      return out
    }
    const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
    const hold=f=>{g.save();try{f()}finally{g.restore()}};
    const spin=(x,y,a,f)=>hold(()=>{g.translate(x,y);g.rotate(a);f()});
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const set=(s,f)=>g.font=s+'px '+f;
    function tile(id,x,y,w,h,zoom=1,cx=.5,cy=.5,mode='normal'){
      const b=imagesIn[id%imagesIn.length],plate=mode==='violet'?printed(src,ink):src;
      const sw=b.w*plate.width,sh=b.h*plate.height,k=Math.min(sw/(w*ar),sh/h)/zoom;
      hold(()=>{
        if(mode==='mono')g.filter='grayscale(1) contrast(1.3)';
        if(mode==='warm')g.filter='sepia(.35) saturate(.86) contrast(1.08)';
        if(mode==='violet')g.globalCompositeOperation='multiply';
        g.drawImage(plate,b.x*plate.width+(sw-w*ar*k)*cx,b.y*plate.height+(sh-h*k)*cy,w*ar*k,h*k,x,y,w,h)
      })
    }
    function type(s,x,y,w,h,f=sans,c=ink){
      if(!s||!(w>0&&h>0))return;
      set(120,f);
      const m=g.measureText(s),up=m.actualBoundingBoxAscent||92,left=m.actualBoundingBoxLeft||0;
      hold(()=>{g.fillStyle=c;g.translate(x,y);g.scale(w/Math.max(1,m.width,(m.actualBoundingBoxRight||m.width)+left),h/Math.max(1,up+(m.actualBoundingBoxDescent||0)));g.fillText(s,left,up)})
    }
    function label(t,x,y,w,size=10,f=sans,c=ink){
      if(!t)return;
      set(size,f);g.fillStyle=c;
      g.fillText(t,x,y,w)
    }
    function note(start,x,y,width,em,lead,n,face,centre=false){
      if(!body.length||read)return;
      let cursor=start;
      for(let i=0;i<n;i++){
        const s=centre?phrase(body.slice(cursor%body.length,cursor%body.length+10),27):bit(cursor,Math.max(1,Math.round(width/(em*3.3))));
        cursor+=s.split(' ').length;
        if(centre){const ratio=clamp(s.length/26,.42,1);type(s.toUpperCase(),x+width*(1-ratio)/2,y+i*lead,width*ratio,em,face)}
        else{label(s,x,y+lead*i,width,em,face)}
      }
    }
    function burst(cx,cy,r,letters=true){
      const spines=2*Math.round(8+5*density),pitch=TAU/spines;
      const long=1.01+random()*.13,edge=1.16+random()*.5;
      g.strokeStyle=ink;
      for(let i=0;i<spines;i++){
        const angle=pitch*i;
        const l=r*(.49+.51*Math.pow(Math.abs(Math.sin(angle)),3))*(i%2===0?.96:long);
        const inner=r*.102;
        spin(cx,cy,angle,()=>{
          const thick=inner*Math.sin(pitch*.4);
          g.lineWidth=Math.max(.75,r*.008);
          g.beginPath();g.moveTo(inner,-thick);g.lineTo(l,-thick*edge);
          g.lineTo(l,thick*edge);g.lineTo(inner,thick);g.closePath();g.stroke()
        })
      }
      if(letters&&body.length){
        const m=13;
        for(let i=0;i<m;i++){
          const a=TAU*i/m-.7+offset*.63;
          const x=Math.cos(a)*r*1.42,y=Math.sin(a)*r*1.25;
          spin(cx+x,cy+y,a+Math.PI/2,()=>{
            const word=body[(i*3+1)%body.length].toUpperCase();
            let w=clamp(word.length*r*.032,r*.105,r*.43);
            type(word,-w/2,0,w,r*.053)
          })
        }
      }
    }
    function starPage(){
      const titleWidth=S?416:355,x=S?142:94;
      const words=phrase([main,next,...titleList.slice(2,5)],25);
      if(words){
        label(main.toUpperCase(),x,41,titleWidth*.56,11);
        type(words.toUpperCase(),x+offset*60,61,titleWidth,clamp(72*scale,42,83));
        spin(47,721,-Math.PI/2,()=>label(bit(0,9).toUpperCase(),0,0,382,11));
        spin(652,440,Math.PI/2,()=>label(bit(12,9).toUpperCase(),0,0,350,11));
        note(4,137,175,424,31,35.8,20,sans,true);
      }else tile(0,133,46,438,97,1.25,.5,.23,'mono');
      if(!body.length)tile(0,157,191,376,673,1,.5,.5,'mono');
      if(!S){burst(551,88,53,true);return}
      const radius=clamp((read?175:222)*(.8+.2*scale),120,read?183:226);
      burst(1050+offset*56,read?261:397,radius);
      spin(739,382,-Math.PI/2,()=>label(next.toUpperCase(),0,0,156,12));
      spin(1359,265,Math.PI/2,()=>label(main.toUpperCase(),0,0,204,12));
      if(!read){
        const s=phrase(body.slice(13%body.length),26).toUpperCase();
        type(s,800,792,500,42);label(bit(24,16),833,871,461,14,serif)
      }
    }
    function stepped(t,x,y,x1,y1,em){
      if(!t)return;
      const chars=Array.from(t.toUpperCase()),n=chars.length;
      for(let i=0;i<n;i++){
        const p=i/Math.max(1,n-1),j=i%4===3?1:0;
        label(chars[i],x+p*(x1-x),y+p*(y1-y)-j*1.5,em,em)
      }
    }
    function lavender(){
      const a=main.toUpperCase(),b=next.toUpperCase(),ladder=titleList.find(t=>t.length>=9&&t.length<=14)||a;
      const titleText=phrase(titleList,13).toUpperCase()||a;
      const trailing=titleList.slice(titleText.split(' ').length);
      const continuation=titleText.includes(b)?(trailing[0]||b).toUpperCase():b;
      type(titleText,53,56,537,clamp(67*scale,47,81));label(bit(2,6).toUpperCase(),137,42,362,11);
      const shot=(i,x,y,w,h,r,k=1)=>spin(x,y,r,()=>tile(i,0,0,w,h,k,.47,.44,'violet'));
      if(!body.length){
        shot(0,66,479,356,375,.022,1.19);
        shot(2,325,692,271,207,-.15,1.37);
        if(S){
          shot(1,767,116,410,226,.015,1.12);
          shot(2,969,333,341,217,-.09,1.68);
          shot(1,1047,556,178,119,.16,1.64);
        }
      }
      shot(0,107+offset*56,170,197,179,-.121,1.13);
      shot(1,345,161,163,97,.15,1.01);
      shot(2,345,252,124,98,.1,1.48);
      shot(3,485,340,122,147,.16,1.27);
      const digit=i=>digits.length?digits[i%digits.length]:titleList[i%Math.max(1,titleList.length)]?.slice(0,1)||'';
      type(digit(0),50,172,41,31);
      label(bit(5,4),56,223,57,9);
      type(digit(1),540,217,43,38);
      stepped(b,317,221,349,322,11);
      stepped(a,465,310,595,327,10);
      label(bit(9,6),492,523,164,11);
      label(bit(15,4),483,537,164,11);
      note(15,67,405,351,14,16.5,9,sans);
      note(70,67,589,496,18,19,17,sans);
      if(!S)return;
      type(continuation,756,35,560,52);
      type(digit(2),733,379,41,45);
      stepped(ladder,772,433,891,503,13);
      spin(864,499,Math.PI/2,()=>label(bit(5,5).toUpperCase(),0,0,137,13));
      type(digit(3),863,583,50,53);
      stepped(b,911,628,1034,667,12);
      spin(954,659,Math.PI/2,()=>label(bit(16,10).toUpperCase(),0,0,168,12));
      type(digit(4),984,772,51,55);
      stepped(ladder,1037,813,1222,867,14);
      shot(0,757,684,125,187,-.139,1.46);
      shot(1,840,822,127,103,.073,1.72);
      const tail=bit(4,18).toUpperCase();
      label(tail,1020,922,296,11);
      note(56,798,134,501,17,18.8,14,sans);
      note(156,921,441,407,15,17,9,sans);
      note(211,1058,632,273,13,15,9,sans)
    }
    function crayon(points,col,width,weight=4){
      hold(()=>{
        g.strokeStyle=col;g.lineCap='round';g.lineJoin='round';
        for(let p=0;p<weight;p++){
          g.globalAlpha=.18+.47*random();
          g.lineWidth=width*(p===0?.76:.06+.19*random());
          let dy=(random()-.5)*width;
          g.beginPath();
          for(let k=0;k<points.length-1;k++){
            const a=points[k],b=points[k+1],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.7);
            for(let i=0;i<steps;i++){
              let t=i/steps;
              g.lineTo(a[0]+(b[0]-a[0])*t+dy+(random()-.5)*width*.36,a[1]+(b[1]-a[1])*t+dy+(random()-.5)*width*.33)
            }
          }
          g.stroke()
        }
      })
    }
    function inkNote(x,y,w,h,tilt=0){
      spin(x,y,tilt,()=>{
        const n=Math.round(11*density),p=[];
        for(let j=0;j<n;j++){
          const z=w*j/n,step=w/n,top=h*(.2+random()*.84),ang=(random()-.5)*h;
          for(let k=0;k<26;k++){
            const t=k/26,u=t*TAU;
            const dy=-top*Math.sin(u+t*.8)*Math.sin(Math.PI*t)*(j%3===0?1.49:.84);
            p.push([z+t*step-.37*dy+Math.cos(2*u)*3,dy+ang*.42*Math.sin(Math.PI*t)])
          }
        }
        crayon(p,ink,1.8,5);
        crayon([[0,9],[w*.28,3],[w*.61,7],[w,0]],ink,1.34)
      })
    }
    function brown(){
      const a=cap(main),b=next;
      const line=(t,x,y,w,h)=>{type(t,x,y,w,h,serif);crayon([[x-7,y+h+6],[x+.24*w,y+h+1],[x+.67*w,y+h+6],[x+w+8,y+h+1]],ink,2.1)};
      if(a){
        line(a,53,51,505+scale*54,100);
        line(b,128+offset*96,158,506,84);
        line(phrase(body.slice(4%body.length),24),47,260,548,55)
      }else{
        tile(0,40,59,566,261,1,.55,.5,'warm');
        tile(0,137,328,401,312,1.5,.68,.81,'warm');
        if(S)tile(1,850,118,436,387,1.12,.38,.41,'warm')
      }
      inkNote(27,51,259,34,-.051);inkNote(472,278,164,43,.112);
      tile(0,438,733,205,138,1.09,.49,.36,'warm');
      crayon([[365,869],[418,846],[461,888],[453,852],[542,859],[587,824],[591,877],[664,886]],ink,1.41,3);
      if(!S)inkNote(399,935,220,30,-.07);
      label(bit(6,5),434,902,228,10);
      note(8,57,385,527,20,22.7,14,serif);
      note(88,57,738,353,17.5,19,9,serif);
      if(!S)return;
      if(!read){
        const pieces=[6,10,15].map(k=>phrase(body.slice(k%body.length),21));
        pieces.forEach((t,i)=>type(t,784+(i%2)*45,89+i*83,517-(i%2)*43,66,serif));
        note(21,836,390,477,18.3,20.4,7,serif);
        note(47,945,556,386,16.5,17.8,7,serif)
      }
      inkNote(737,465,188,38,-1.36);
      tile(1,744,575,156,99,1,.52,.55,'warm');
      const lower=pages[1]||digits.at(-1)||main;
      type(lower,1004,719,298,204,sans);
      const glyphs=[[751,915],[794,854],[824,727],[773,769],[781,748],[847,726],[891,747],[898,792],[842,835],[785,822],[876,834],[917,855],[934,900],[924,925],[870,946],[792,921],[768,894],[908,866],[1013,753],[923,920],[1001,831],[1044,869],[1036,765],[1121,751],[1112,842],[1169,801],[1196,886],[1277,744],[1337,792]];
      crayon(glyphs,ink,6.1,9);
      inkNote(889,725,312,43,.12);
      label(bit(30,8),817,955,304,12,serif)
    }
    hold(()=>{
      g.scale(src.width/W,src.height/1000);g.globalAlpha=1;g.globalCompositeOperation='source-over';
      g.textAlign='left';g.textBaseline='alphabetic';box(0,0,W,1000,paper);
      [starPage,lavender,brown][which]();
      if(pages[0])label(pages[0],35,970,71,12);
      if(S&&pages[1])label(pages[1],1344,970,49,12)
    })
  };
})();
