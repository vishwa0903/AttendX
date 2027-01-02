// Read a ruled timetable as two images: the schedule and its subject key.
function ttWords(tsv){
 return String(tsv||'').split('\n').map(row=>{
  const c=row.split('\t'),x=+c[6],y=+c[7],w=+c[8],h=+c[9];
  return {level:+c[0],x,y,w,h,cx:x+w/2,cy:y+h/2,text:c.slice(11).join(' ').trim()};
 }).filter(w=>w.level===5&&w.text&&w.h>0&&Number.isFinite(w.cx));
}
function ttCanvasBlob(canvas){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not prepare image.')),'image/png'));
}
async function ttPrepareImages(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{
  await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error('Could not open the timetable image.'));im.src=url});
  const scale=Math.min(1,2200/Math.max(im.naturalWidth,im.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.round(im.naturalWidth*scale);canvas.height=Math.round(im.naturalHeight*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const W=canvas.width,H=canvas.height,p=ctx.getImageData(0,0,W,H).data;
  const dark=(x,y)=>{const i=(y*W+x)*4;return Math.max(p[i],p[i+1],p[i+2])<105};
  const lines=[];
  for(let y=0;y<H;y++){
   let ink=0;
   for(let x=0;x<W;x++)if(dark(x,y))ink++;
   if(ink>W*.55){if(!lines.length||y-lines[lines.length-1]>3)lines.push(y)}
  }
  let grid=null;
  for(let i=0;i+4<lines.length;i++){
   const gap=lines[i+1]-lines[i];if(gap<12)continue;
   let j=i+1;
   while(j+1<lines.length){const next=lines[j+1]-lines[j];if(next<gap*.68||next>gap*1.45)break;j++}
   if(j-i>=4&&lines[j]<H-20){grid=[lines[i],lines[j]];break}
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
  return {grid:await crop(Math.max(0,grid[0]+2),grid[1]-1),legend:await crop(grid[1]+2,H)};
 }finally{URL.revokeObjectURL(url)}
}
function ttReadLegend(tsv){
 const words=ttWords(tsv),find=t=>words.filter(w=>ttNorm(w.text)===t).sort((a,b)=>a.y-b.y)[0];
 const subject=find('subject'),faculty=find('faculty'),code=find('code');
 const period=words.filter(w=>/period|week/i.test(w.text)).sort((a,b)=>a.y-b.y)[0];
 if(!subject||!faculty||!code||!period||subject.x>=faculty.x)return [];
 const headerY=Math.max(subject.cy,faculty.cy,code.cy,period.cy);
 const codes=words.filter(w=>w.y>headerY+5&&Math.abs(w.cx-code.cx)<Math.max(code.w*1.3,25)&&/^[a-z0-9]{4,}$/i.test(w.text));
 const result=[];
 for(const n of codes.sort((a,b)=>a.y-b.y)){
  const row=words.filter(w=>Math.abs(w.cy-n.cy)<Math.max(n.h,w.h)*.65);
  const name=row.filter(w=>w.x>=subject.x-8&&w.x<faculty.x-8).sort((a,b)=>a.x-b.x).map(w=>w.text).join(' ').replace(/[{}]/g,m=>m==='{'?'(':')');
  if(!name||/total periods/i.test(name))continue;
  const cw=row.filter(w=>w.x>code.x-25&&w.x<subject.x-12&&/^[a-z0-9]{4,}$/i.test(w.text)).sort((a,b)=>Math.abs(a.cx-code.cx)-Math.abs(b.cx-code.cx))[0];
  const sw=row.find(w=>w.x<code.x-25&&/^[A-Z]$/i.test(w.text));
  const count=row.find(w=>w.x>=period.x-10&&/^\d{1,2}$/.test(w.text)&&+w.text>0&&+w.text<40);
  result.push({slot:sw?.text.toUpperCase()||'',code:cw?.text||n.text,name,weekly:count?+count.text:0,days:Array(7).fill(0)});
 }
 return result;
}
function ttSubjectScore(text,sub){
 const clean=s=>ttNorm(s).split(' ').filter(w=>w&&!['and','of','the','for'].includes(w));
 const name=clean(sub.name),tokens=clean(text),joined=tokens.join('');
 if(!tokens.length)return 0;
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
function ttReadSchedule(tsv,subjects){
 const words=ttWords(tsv);
 const headers=[...new Map(words.filter(w=>Object.hasOwn(ttNames,ttNorm(w.text))).map(w=>[ttNames[ttNorm(w.text)],w])).entries()];
 if(headers.length<3)return false;
 const spread=k=>Math.max(...headers.map(([,w])=>w[k]))-Math.min(...headers.map(([,w])=>w[k]));
 const axis=spread('cy')>=spread('cx')?'cy':'cx';
 for(const s of subjects)s.days=Array(7).fill(0);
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
   const text=cluster.words.map(w=>w.text).join(' ');
   const ranked=subjects.map(s=>({s,score:ttSubjectScore(text,s)})).sort((a,b)=>b.score-a.score);
   if(!ranked.length||ranked[0].score<2||(ranked[1]&&ranked[0].score===ranked[1].score))continue;
   const slot=cluster.words.map(w=>w.text.match(/^([A-Z])(\d{1,2})[:.]?$/)).find(m=>m&&(!ranked[0].s.slot||m[1]===ranked[0].s.slot));
   ranked[0].s.days[day]+=slot?Math.min(12,+slot[2]):1;
  }
 }
 return true;
}
