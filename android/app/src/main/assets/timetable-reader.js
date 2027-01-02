// Read a ruled timetable as two images: the schedule and its subject key.
function ttWords(tsv){
 return String(tsv||'').split('\n').map(row=>{
  const c=row.split('\t'),x=+c[6],y=+c[7],w=+c[8],h=+c[9];
  return {level:+c[0],x,y,w,h,cx:x+w/2,cy:y+h/2,text:c.slice(11).join(' ').trim()};
 }).filter(w=>w.level===5&&w.text&&w.h>0&&Number.isFinite(w.cx));
}
// Read start times from the header above the weekday rows. Times remain editable.
function ttTimeHeaders(words,headers){
 if(headers.length<2)return {axis:'cx',times:[]};
 const spread=k=>Math.max(...headers.map(([,w])=>w[k]))-Math.min(...headers.map(([,w])=>w[k]));
 const vertical=spread('cy')>=spread('cx'),axis=vertical?'cx':'cy';
 const first=Math.min(...headers.map(([,w])=>vertical?w.y:w.x));
 const dayEdge=Math.max(...headers.map(([,w])=>vertical?w.x+w.w:w.y+w.h));
 const candidates=[];
 for(const w of words){
  if(vertical?(w.cy>=first||w.x<=dayEdge):(w.cx>=first||w.y<=dayEdge))continue;
  const m=w.text.match(/(?:^|[^0-9])([0-2]?\d)[.:]([0-5]\d)/);if(!m)continue;
  let h=+m[1];if(h>23)continue;if(h>0&&h<8)h+=12;
  candidates.push({pos:w[axis],h,minute:+m[2],size:vertical?w.h:w.w});
 }
 const groups=[];
 for(const t of candidates.sort((a,b)=>a.pos-b.pos)){
  const last=groups.at(-1);
  if(last&&Math.abs(t.pos-last.pos)<Math.max(12,Math.min(t.size,last.size)*2)){
   last.minuteOfDay=Math.min(last.minuteOfDay,t.h*60+t.minute);
  }else groups.push({...t,minuteOfDay:t.h*60+t.minute});
 }
 return {axis,times:groups.map(t=>({pos:t.pos,time:String(Math.floor(t.minuteOfDay/60)).padStart(2,'0')+':'+String(t.minuteOfDay%60).padStart(2,'0')}))};
}
function ttClusterTime(cluster,clock){
 if(clock.times.length<3)return '';
 const pos=cluster.words.reduce((sum,w)=>sum+w[clock.axis],0)/cluster.words.length;
 return clock.times.reduce((a,b)=>Math.abs(pos-a.pos)<=Math.abs(pos-b.pos)?a:b).time;
}
function ttCanvasBlob(canvas){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not prepare image.')),'image/png'));
}
async function ttPrepareImages(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{
  await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error('Could not open the timetable image.'));im.src=url});
  const longest=Math.max(im.naturalWidth,im.naturalHeight);
  const scale=Math.min(2200/longest,Math.max(1,1600/longest));
  const canvas=document.createElement('canvas');canvas.width=Math.round(im.naturalWidth*scale);canvas.height=Math.round(im.naturalHeight*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const W=canvas.width,H=canvas.height,p=ctx.getImageData(0,0,W,H).data;
  const dark=(x,y)=>{const i=(y*W+x)*4;return Math.max(p[i],p[i+1],p[i+2])<105};
  const lines=[];
  for(let y=0;y<H;y++){
   let ink=0,left=W,right=-1;
   for(let x=0;x<W;x++)if(dark(x,y)){ink++;left=Math.min(left,x);right=x}
   if(ink>W*.48&&(!lines.length||y-lines[lines.length-1].y>4))lines.push({y,left,right});
  }
  let grid=null;
  for(let i=0;i+4<lines.length;i++){
   let j=i;
   while(j+1<lines.length){
    const a=lines[i],b=lines[j+1],gap=b.y-lines[j].y;
    if(gap>W*.065||Math.abs(b.left-a.left)>W*.026||Math.abs(b.right-a.right)>W*.026)break;
    if(j-i>=4){
     const prev=[1,2,3].map(k=>lines[j-k+1].y-lines[j-k].y).sort((x,y)=>x-y);
     if(prev[2]<prev[0]*1.25&&(gap<prev[1]*.62||gap>prev[1]*1.8))break;
    }
    j++;
   }
   if(j-i>=4&&lines[j].y<H-20){grid=[lines[i].y,lines[j].y];break}
  }
  if(!grid)return null;
  async function crop(top,bottom){
   const out=document.createElement('canvas');out.width=W;out.height=bottom-top;
   const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(canvas,0,top,W,bottom-top,0,0,W,bottom-top);
   const img=c.getImageData(0,0,W,out.height),d=img.data,h=out.height;
   for(let i=0;i<d.length;i+=4){const v=Math.max(d[i],d[i+1],d[i+2])<105?0:255;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255}
   const black=(x,y)=>d[(y*W+x)*4]===0;
   const erase=(x,y)=>{const i=(y*W+x)*4;d[i]=d[i+1]=d[i+2]=255};
   for(let y=0;y<h;y++){
    for(let x=0;x<W;){if(!black(x,y)){x++;continue}const a=x;while(x<W&&black(x,y))x++;
     if(x-a>Math.max(35,W*.035))for(let k=a;k<x;k++)erase(k,y)}
   }
   for(let x=0;x<W;x++){
    for(let y=0;y<h;){if(!black(x,y)){y++;continue}const a=y;while(y<h&&black(x,y))y++;
     if(y-a>Math.max(30,h*.06))for(let k=a;k<y;k++)erase(x,k)}
   }
   c.putImageData(img,0,0);return ttCanvasBlob(out);
  }
  const top=Math.max(0,grid[0]+2);
  const raw=document.createElement('canvas'),rawHeight=H-grid[1]-2,zoom=Math.min(2,3200/W);
  raw.width=Math.round(W*zoom);raw.height=Math.round(rawHeight*zoom);
  const rawCtx=raw.getContext('2d');rawCtx.imageSmoothingEnabled=true;
  rawCtx.drawImage(canvas,0,grid[1]+2,W,rawHeight,0,0,raw.width,raw.height);
  const rawGrid=document.createElement('canvas');rawGrid.width=W;rawGrid.height=grid[1]-1-top;
  rawGrid.getContext('2d').drawImage(canvas,0,top,W,rawGrid.height,0,0,W,rawGrid.height);
  return {grid:await crop(top,grid[1]-1),rawGrid:await ttCanvasBlob(rawGrid),legend:await crop(grid[1]+2,H),rawLegend:await ttCanvasBlob(raw),
   geometry:{pixels:p,width:W,height:H,top}};
 }finally{URL.revokeObjectURL(url)}
}
// Some OCR readers preserve table separators in text even when header boxes are lost.
function ttReadLegendText(text,section=''){
 if(!/subject\s*name/i.test(text||'')||!/\bslot\b/i.test(text||''))return [];
 const result=[];
 for(const line of String(text).split('\n')){
  const parts=line.split('|').map(s=>s.trim()).filter(Boolean);
  const sec=parts.findIndex(s=>/^(?:[A-Z](?:&[A-Z])?|[A-Z]\s*&\s*[A-Z])$/i.test(s));
  if(sec<0||sec+3>=parts.length)continue;
  const sectionValue=parts[sec].toUpperCase().replace(/\s/g,'');
  if(section&&!sectionValue.split('&').includes(section.toUpperCase()))continue;
  let slotIndex=-1;
  for(let i=sec+3;i<parts.length;i++)if(/^[A-Z]$/.test(parts[i])){slotIndex=i;break}
  if(slotIndex<0)continue;
  const name=parts.slice(sec+2,slotIndex).join(' ').replace(/[~=]+/g,'').trim();
  if(!/[a-z]{3}/i.test(name))continue;
  result.push({slot:parts[slotIndex],section:sectionValue,name,
   code:/^[a-z]{2,}[-]?\d{2,}$/i.test(parts[sec+1])?parts[sec+1]:'',weekly:0,days:Array(7).fill(0)});
 }
 return result;
}
function ttReadLegend(tsv,section=''){
 const words=ttWords(tsv),find=t=>words.filter(w=>ttNorm(w.text)===t).sort((a,b)=>a.y-b.y)[0];
 const subject=find('subject')||find('course')||find('title'),faculty=find('faculty')||find('teacher'),
  code=find('code')||find('course code'),slot=find('slot')||find('period code'),sec=find('sec')||find('section'),period=find('periods week')||
  words.filter(w=>/period|week/i.test(w.text)).sort((a,b)=>a.y-b.y)[0];
 const anchor=code||slot;
 if(!subject||!anchor)return [];
 const headerY=Math.max(subject.cy,anchor.cy,faculty?.cy||0,period?.cy||0);
 const boundary=[faculty,period,code,slot].filter(w=>w&&w.x>subject.x).sort((a,b)=>a.x-b.x)[0]?.x||Infinity;
 const near=(w,h)=>h&&Math.abs(w.cx-h.cx)<Math.max(h.w,25);
 const candidates=words.filter(w=>w.y>headerY+5&&(
  (near(w,code)&&/^[a-z]{2,}[-]?\d{2,}$/i.test(w.text))||
  (near(w,slot)&&/^[A-Z]$/.test(w.text))));
 const anchors=[];
 for(const w of candidates.sort((a,b)=>a.y-b.y)){
  if(!anchors.some(a=>Math.abs(a.cy-w.cy)<Math.max(a.h,w.h)*.65))anchors.push(w);
 }
 const result=[];
 for(const n of anchors.sort((a,b)=>a.y-b.y)){
  const row=words.filter(w=>Math.abs(w.cy-n.cy)<Math.max(n.h,w.h)*.65);
  const pad=Math.max(8,subject.h*.45);
  const name=row.filter(w=>w.x>=subject.x-pad&&w.x<boundary-pad).sort((a,b)=>a.x-b.x).map(w=>w.text).join(' ').replace(/[{}]/g,m=>m==='{'?'(':')');
  if(!/[a-z]{3}/i.test(name)||/total periods|faculty name|subject name/i.test(name))continue;
  const at=h=>h&&row.filter(w=>Math.abs(w.cx-h.cx)<Math.max(h.w*1.3,25))
   .sort((a,b)=>Math.abs(a.cx-h.cx)-Math.abs(b.cx-h.cx))[0]?.text;
  const count=period&&row.find(w=>w.x>=period.x-10&&/^\d{1,2}$/.test(w.text)&&+w.text>0&&+w.text<40);
  const rawSlot=at(slot)||(!code?n.text:'');
  const rowSection=(at(sec)||'').toUpperCase().replace(/[^A-Z0-9&]/g,'');
  if(section&&rowSection&&!rowSection.split('&').includes(section.toUpperCase()))continue;
  const rawCode=at(code)||'';
  result.push({slot:/^[a-z]$/i.test(rawSlot)?rawSlot.toUpperCase():'',code:/^[a-z]{2,}[-]?\d{2,}$/i.test(rawCode)?rawCode:'',name,section:rowSection,
   weekly:count?+count.text:0,days:Array(7).fill(0)});
 }
 return result;

}
// Count numbered periods covered by a cell. A suffix such as P2 may be a batch.
function ttCellPeriods(cluster,words,headers,day,geometry){
 if(!geometry)return null;
 const spread=k=>Math.max(...headers.map(([,w])=>w[k]))-Math.min(...headers.map(([,w])=>w[k]));
 if(spread('cy')<spread('cx'))return null;
 const rows=headers.map(([d,w])=>({d,y:w.cy})).sort((a,b)=>a.y-b.y),row=rows.find(r=>r.d===day);
 if(!row||rows.length<2)return null;
 const i=rows.indexOf(row),before=i?row.y-rows[i-1].y:rows[1].y-row.y,
  after=i+1<rows.length?rows[i+1].y-row.y:before;
 const y0=Math.max(0,Math.round(geometry.top+row.y-before*.30)),
  y1=Math.min(geometry.height-1,Math.round(geometry.top+row.y+after*.30));
 const x=cluster.words.reduce((n,w)=>n+w.cx,0)/cluster.words.length;
 const {pixels:p,width:W}=geometry,edges=[];
 for(let col=0;col<W;col++){
  let ink=0;
  for(let y=y0;y<=y1;y++){const k=(y*W+col)*4;if(Math.max(p[k],p[k+1],p[k+2])<155)ink++}
  if(ink>(y1-y0+1)*.72){if(!edges.length||col-edges[edges.length-1]>2)edges.push(col)}
 }
 const left=edges.filter(v=>v<x).at(-1),right=edges.find(v=>v>x);
 if(left===undefined||right===undefined||right-left<10)return null;
 const first=Math.min(...headers.map(([,w])=>w.y));
 const periods=words.filter(w=>w.cy<first&&/^\d{1,2}$/.test(w.text)&&+w.text>=1&&+w.text<=20&&w.cx>left+3&&w.cx<right-3);
 if(!periods.length||new Set(periods.map(w=>w.text)).size!==periods.length)return null;
 return {count:periods.length,pos:Math.min(...periods.map(w=>w.cx))};
}
function ttSubjectScore(text,sub){
 const clean=s=>ttNorm(s).split(' ').filter(w=>w&&!['and','of','the','for'].includes(w));
 const name=clean(sub.name),tokens=clean(text),joined=tokens.join('');
 if(!tokens.length)return 0;
 const slotToken=String(text).trim().match(/^([A-Z])(?:\d{1,2})?[:.]?$/);
 if(slotToken&&slotToken[1]===sub.slot)return 8;
 let score=0;
 for(let i=2;i<=name.length;i++){
  const acronym=name.slice(0,i).map(w=>w[0]).join('');
  if(acronym===joined)score=Math.max(score,6);
  else if(acronym.length>=3&&acronym.length===joined.length&&[...acronym].filter((c,j)=>c!==joined[j]).length===1)score=Math.max(score,4);
 }
 const similar=(a,b)=>a===b||(Math.min(a.length,b.length)>=3&&(a.startsWith(b)||b.startsWith(a)||a.slice(0,5)===b.slice(0,5)));
 for(const t of tokens)if(t.length>=3&&/[a-z]/.test(t)&&name.some(n=>similar(t,n)))score+=2;
 if(tokens.length===1&&tokens[0]===sub.slot.toLowerCase())score=1;
 return score;
}
function ttReadSchedule(tsv,subjects,geometry=null,batch=''){
 const words=ttWords(tsv);
 const headers=[...new Map(words.filter(w=>Object.hasOwn(ttNames,ttNorm(w.text))).map(w=>[ttNames[ttNorm(w.text)],w])).entries()];
 if(headers.length<3)return false;
 const spread=k=>Math.max(...headers.map(([,w])=>w[k]))-Math.min(...headers.map(([,w])=>w[k]));
 const axis=spread('cy')>=spread('cx')?'cy':'cx';
 const clock=ttTimeHeaders(words,headers);
 for(const s of subjects){s.days=Array(7).fill(0);s.sessions=[]}
 const groups=Array.from({length:7},()=>[]);
 for(const w of words){
  if(headers.some(([,h])=>h===w))continue;
  if(axis==='cy'&&w.cx<=Math.max(...headers.map(([,h])=>h.x+h.w)))continue;
  if(axis==='cx'&&w.cy<=Math.max(...headers.map(([,h])=>h.y+h.h)))continue;
  const nearest=headers.reduce((a,b)=>Math.abs(w[axis]-a[1][axis])<=Math.abs(w[axis]-b[1][axis])?a:b);
  groups[nearest[0]].push(w);
 }
 for(let day=0;day<7;day++){
  const clusters=[];
  for(const w of groups[day].sort((a,b)=>a.x-b.x)){
   const last=clusters[clusters.length-1];
   if(last&&w.x-last.right<Math.max(w.h,last.h)*1.65){last.words.push(w);last.right=Math.max(last.right,w.x+w.w);last.h=Math.max(last.h,w.h)}
   else clusters.push({words:[w],right:w.x+w.w,h:w.h});
  }
  for(const cluster of clusters){
   const suffix=cluster.words.map(w=>w.text.match(/^([A-Z])(\d{1,2})[:.]?$/)).find(Boolean);
   if(suffix&&batch&&batch!=='all'&&suffix[2]!==String(batch))continue;
   const text=cluster.words.map(w=>w.text).join(' ');
   const ranked=subjects.map(s=>({s,score:ttSubjectScore(text,s)})).sort((a,b)=>b.score-a.score);
   if(!ranked.length||ranked[0].score<2||(ranked[1]&&ranked[0].score===ranked[1].score))continue;
   if(suffix&&!batch)ranked[0].s.needsBatch=true;
   const cell=ttCellPeriods(cluster,words,headers,day,geometry);
   ranked[0].s.days[day]+=cell?.count||1;
   const timed=cell?{words:[{[clock.axis]:cell.pos}]}:cluster;
   ranked[0].s.sessions.push({day:(day+1)%7,time:ttClusterTime(timed,clock)});
  }
 }
 return true;
}
// Timetables often print subject names directly in cells and have no course key.
function ttReadDirect(tsv){
 const words=ttWords(tsv);
 const headers=[...new Map(words.filter(w=>Object.hasOwn(ttNames,ttNorm(w.text)))
  .map(w=>[ttNames[ttNorm(w.text)],w])).entries()];
 if(headers.length<3)return [];
 const spread=k=>Math.max(...headers.map(([,w])=>w[k]))-Math.min(...headers.map(([,w])=>w[k]));
 const vertical=spread('cy')>=spread('cx'),axis=vertical?'cy':'cx';
 const clock=ttTimeHeaders(words,headers);
 const positions=headers.map(([,w])=>w[axis]).sort((a,b)=>a-b);
 const gaps=positions.slice(1).map((v,i)=>v-positions[i]);
 const margin=Math.max(...gaps)/2;
 const groups=Array.from({length:7},()=>[]);
 for(const w of words){
  if(headers.some(([,h])=>h===w)||w[axis]<positions[0]-margin||w[axis]>positions.at(-1)+margin)continue;
  if(vertical&&w.x<=Math.max(...headers.map(([,h])=>h.x+h.w)))continue;
  if(!vertical&&w.y<=Math.max(...headers.map(([,h])=>h.y+h.h)))continue;
  const nearest=headers.reduce((a,b)=>Math.abs(w[axis]-a[1][axis])<=Math.abs(w[axis]-b[1][axis])?a:b);
  groups[nearest[0]].push(w);
 }
 const found=new Map();
 for(let day=0;day<7;day++){
  const clusters=[];
  // Cluster along the timetable's period axis. Slot labels above names stay together.
  for(const w of groups[day].sort((a,b)=>vertical?a.x-b.x:a.y-b.y)){
   const start=vertical?w.x:w.y,end=start+(vertical?w.w:w.h),last=clusters.at(-1);
   const tolerance=vertical?Math.max(w.h,last?.h||0)*1.65:Math.max(w.h,last?.h||0)*0.55;
   if(last&&start-last.end<tolerance){last.words.push(w);last.end=Math.max(last.end,end);last.h=Math.max(last.h,w.h)}
   else clusters.push({words:[w],end,h:w.h});
  }
  for(const cluster of clusters){
   const ordered=cluster.words.sort((a,b)=>Math.abs(a.cy-b.cy)<Math.min(a.h,b.h)*.6?a.x-b.x:a.y-b.y);
   const raw=ordered.map(w=>w.text).join(' ').trim();
   if(/\b(break|lunch|free|recess)\b/i.test(raw))continue;
   const multiplier=null; // Number suffixes may be batch labels, not durations.
   const name=raw.replace(/^([A-Z])\s*\d{1,2}\s*[:.]?\s+/,'')
    .replace(/^[A-Z]\s+(?=[A-Za-z])/,'').replace(/^[|—–-]+|[|—–-]+$/g,'').trim();
   const codeOnly=raw.match(/^([A-Z])(?:\d{1,2})?[:.]?$/);
   if(codeOnly||!/[a-z]{3}/i.test(name)||/^(day|time|period|slot|subject|faculty|extra|break|lunch)$/i.test(name))continue;
   const display=codeOnly?codeOnly[1]:name,id=ttNorm(display);if(!id)continue;
   if(!found.has(id))found.set(id,{slot:'',code:'',name:display,weekly:0,days:Array(7).fill(0),sessions:[]});
   const sub=found.get(id),n=multiplier?Math.min(12,+multiplier[2]):1;
   sub.days[day]+=n;sub.weekly+=n;
   sub.sessions.push({day:(day+1)%7,time:ttClusterTime(cluster,clock)});
  }
 }
 const result=[...found.values()];
 return result.length>=2&&new Set(result.flatMap(s=>s.days.map((n,i)=>n?i:-1).filter(i=>i>=0))).size>=3?result:[];
}
