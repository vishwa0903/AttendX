// Timetable recognition and semester estimates. Counts remain editable.
const ttDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const TT_ATTENDANCE_CLOSE='2027-04-21';
const ttNames={mon:0,monday:0,tue:1,tues:1,tuesday:1,wed:2,wednesday:2,thu:3,thur:3,thurs:3,thursday:3,fri:4,friday:4,sat:5,saturday:5,sun:6,sunday:6};
let ttDraft=null,ttBusy=false,ttText='',ttMessage='',ttDetected=[];
const ttNorm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function ttPlan(p){
 const saved=profile().timetablePlans?.[p.id];
 return {project:p.id,start:saved?.start&&saved.start<=TT_ATTENDANCE_CLOSE?saved.start:'2027-01-04',
  end:saved?.end&&saved.end<=TT_ATTENDANCE_CLOSE?saved.end:TT_ATTENDANCE_CLOSE,
  counts:JSON.parse(JSON.stringify(saved?.counts||{})),aliases:{...(saved?.aliases||{})}};
}
function ttWorkingCounts(start,end){
 const result=Array(7).fill(0);
 if(end>TT_ATTENDANCE_CLOSE)end=TT_ATTENDANCE_CLOSE;
 if(!/^2027-\d\d-\d\d$/.test(start)||!/^2027-\d\d-\d\d$/.test(end)||start>end)return result;
 for(let d=new Date(start+'T12:00:00');key(d)<=end;d.setDate(d.getDate()+1)){
  if(workingNumber(key(d)))result[(d.getDay()+6)%7]++;
 }
 return result;
}
function ttTotals(sub,plan){
 const counts=Array.from({length:7},(_,i)=>Math.max(0,Math.min(99,Number(plan.counts[sub.id]?.[i])||0)));
 const days=ttWorkingCounts(plan.start,plan.end);
 return [counts.reduce((a,b)=>a+b,0),counts.reduce((a,b,i)=>a+b*days[i],0)];
}
function ttPanel(){
 const projects=profile().projects;
 if(!projects.length)return '<section class="panel tt-analysis"><h2>Timetable analysis</h2><p>Create a project and add subjects first.</p></section>';
 if(!ttDraft||!projects.some(p=>p.id===ttDraft.project))ttDraft=ttPlan(projects[0]);
 const p=projects.find(x=>x.id===ttDraft.project),plan=ttDraft;
 return `<section class="panel tt-analysis"><h2>Timetable analysis</h2>
 <p>Scan your timetable, review classes per weekday and estimate the semester total.</p>
 <div class="tt-fields"><label>Project<select id="ttProject">${projects.map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>Semester starts<input id="ttStart" type="date" min="2027-01-01" max="${TT_ATTENDANCE_CLOSE}" value="${esc(plan.start)}"></label>
 <label>Attendance closes<input id="ttEnd" type="date" min="2027-01-01" max="${TT_ATTENDANCE_CLOSE}" value="${esc(plan.end)}"></label></div>
 <details class="tt-alias"><summary>Subject names on timetable</summary><p>Enter alternative names or course codes, separated by commas.</p>
 ${p.subjects.map(s=>`<label>${esc(s.name)}<input data-tt-alias="${esc(s.id)}" value="${esc(plan.aliases[s.id]||'')}" placeholder="e.g. MA8351, Maths IV"></label>`).join('')}</details>
 <div class="actions"><button class="secondary" data-tt-action="scan" ${ttBusy||!profile().routineImage?'disabled':''}>${ttBusy?'Reading image…':'Scan timetable image'}</button></div>
 <p class="tt-message" role="status">${esc(ttMessage||(!profile().routineImage?'Add a class timetable image above to scan it.':'Review every count after scanning.'))}</p>
 ${ttText?`<details><summary>Recognized text</summary><pre>${esc(ttText)}</pre></details>`:''}
 ${ttDetected.length?`<div class="tt-review"><h3>Detected subjects</h3><p>Review names and weekday counts before adding them. Compare each week total with the timetable.</p>
 ${ttDetected.map((s,i)=>`<div class="tt-review-row"><label>Subject name<input data-tt-name="${i}" value="${esc(s.name)}"></label>
 <label>Course code<input data-tt-code="${i}" value="${esc(s.code||'')}"></label>
 <div class="tt-review-days">${ttDays.map((d,j)=>`<label>${d.slice(0,3)}<input type="number" min="0" max="99" data-tt-detected="${i}" data-day="${j}" value="${s.days[j]}"></label>`).join('')}</div>
 <small data-tt-review-total="${i}">${s.days.reduce((a,b)=>a+b,0)} counted / ${s.weekly||'?'} listed per week</small></div>`).join('')}
 <button class="primary" data-tt-action="add-detected">Add detected subjects</button></div>`:''}
 <div class="tt-table-wrap"><table class="tt-table"><thead><tr><th>Subject</th>${ttDays.map(d=>`<th>${d.slice(0,3)}</th>`).join('')}<th>Week</th><th>Semester</th></tr></thead>
 <tbody>${p.subjects.map(s=>`<tr><th>${esc(s.name)}</th>${ttDays.map((d,i)=>`<td><input type="number" min="0" max="99" aria-label="${esc(s.name)} ${d}" data-tt-count="${esc(s.id)}" data-day="${i}" value="${plan.counts[s.id]?.[i]||0}"></td>`).join('')}
 <td data-tt-week="${esc(s.id)}"></td><td data-tt-total="${esc(s.id)}"></td></tr>`).join('')}</tbody>
 <tfoot><tr><th>Total</th><td colspan="7"></td><td data-tt-sum-week></td><td data-tt-sum-total></td></tr></tfoot></table></div>
 <p class="source-note">The NIT calendar closes class work and submits final attendance on April 21, 2027. Counts include that numbered day and exclude holidays. Choose April 20 if no classes are held on April 21. Lab periods count individually.</p>
 <button class="primary" data-tt-action="save">Save calculation</button></section>`;
}
function ttRefreshTotals(){
 if(!ttDraft)return;
 const p=profile().projects.find(x=>x.id===ttDraft.project);if(!p)return;
 let sumWeek=0,sumTotal=0;
 for(const s of p.subjects){
  const [week,total]=ttTotals(s,ttDraft);
  sumWeek+=week;sumTotal+=total;
  for(const el of document.querySelectorAll('[data-tt-week]'))if(el.dataset.ttWeek===s.id)el.textContent=week;
  for(const el of document.querySelectorAll('[data-tt-total]'))if(el.dataset.ttTotal===s.id)el.textContent=total;
 }
 const weekEl=document.querySelector('[data-tt-sum-week]'),totalEl=document.querySelector('[data-tt-sum-total]');
 if(weekEl)weekEl.textContent=sumWeek;
 if(totalEl)totalEl.textContent=sumTotal;
}
function ttParse(tsv,p,plan){
 const words=String(tsv||'').split('\n').slice(1).map(row=>{
  const c=row.split('\t');return {level:+c[0],x:+c[6]+(+c[8])/2,y:+c[7]+(+c[9])/2,text:c.slice(11).join(' ').trim()};
 }).filter(w=>w.level===5&&w.text&&Number.isFinite(w.x)&&Number.isFinite(w.y));
 const headers=words.filter(w=>Object.hasOwn(ttNames,ttNorm(w.text))).map(w=>({...w,day:ttNames[ttNorm(w.text)]}));
 const unique=[...new Map(headers.map(h=>[h.day,h])).values()];
 if(unique.length<3)return null;
 const spread=k=>Math.max(...unique.map(h=>h[k]))-Math.min(...unique.map(h=>h[k]));
 const axis=spread('x')>=spread('y')?'x':'y';
 const groups=Array.from({length:7},()=>[]);
 for(const w of words){
  if(headers.some(h=>h.x===w.x&&h.y===w.y))continue;
  const nearest=unique.reduce((a,b)=>Math.abs(w[axis]-a[axis])<=Math.abs(w[axis]-b[axis])?a:b);
  groups[nearest.day].push(w);
 }
 const counts={};
 for(const sub of p.subjects){
  const aliases=[sub.name,...String(plan.aliases[sub.id]||'').split(',')].map(ttNorm).filter(Boolean);
  counts[sub.id]=groups.map(group=>{
   // Reconstruct reading order for multi-word subject names.
   const text=' '+ttNorm(group.sort((a,b)=>Math.abs(a.y-b.y)<10?a.x-b.x:a.y-b.y).map(w=>w.text).join(' '))+' ';
   return Math.max(0,...aliases.map(alias=>text.split(' '+alias+' ').length-1));
  });
 }
 return counts;
}
// Read the slot legend when a timetable includes a subject and periods/week table.
function ttLegend(tsv){
 const words=String(tsv||'').split('\n').map(row=>{
  const c=row.split('\t'),left=+c[6],top=+c[7],width=+c[8],height=+c[9];
  return {level:+c[0],left,right:left+width,y:top+height/2,h:height,text:c.slice(11).join(' ').trim()};
 }).filter(w=>w.level===5&&w.text&&Number.isFinite(w.y)&&w.h>0);
 const lines=[];
 for(const w of words.sort((a,b)=>a.y-b.y||a.left-b.left)){
  const last=lines[lines.length-1];
  if(last&&Math.abs(last.y-w.y)<Math.max(3,Math.min(last.h,w.h)*0.65))last.words.push(w);
  else lines.push({y:w.y,h:w.h,words:[w]});
 }
 for(const l of lines)l.words.sort((a,b)=>a.left-b.left);
 const header=lines.findIndex(l=>l.words.some(w=>ttNorm(w.text)==='subject')&&
  l.words.some(w=>ttNorm(w.text)==='slot')&&l.words.some(w=>/period|week/i.test(w.text)));
 if(header<0)return [];
 const hw=lines[header].words,subject=hw.find(w=>ttNorm(w.text)==='subject'),
  faculty=hw.find(w=>ttNorm(w.text)==='faculty'),code=hw.find(w=>ttNorm(w.text)==='code'),
  periods=hw.find(w=>/period|week/i.test(w.text));
 if(!faculty||!code||!periods)return [];
 const result=[];
 for(const line of lines.slice(header+1)){
  const ws=line.words;
  if(ws.some(w=>/^total$/i.test(w.text)))break;
  const slot=ws.find(w=>w.left<code.left-4&&/^[A-Z]$/.test(w.text));
  const cw=ws.find(w=>w.left>=code.left-12&&w.left<subject.left-8&&/^[a-z0-9]{4,}$/i.test(w.text));
  const name=ws.filter(w=>w.left>=subject.left-8&&w.left<faculty.left-8).map(w=>w.text).join(' ');
  const count=ws.find(w=>w.left>=periods.left-15&&/^\d{1,2}$/.test(w.text));
  if(slot&&cw&&name&&count&&+count.text>0)result.push({slot:slot.text,code:cw.text,name,weekly:+count.text});
 }
 // Locate weekday rows above the legend and count slot labels in the grid.
 const grid=words.filter(w=>w.y<lines[header].y);
 const dayHeaders=[...new Map(grid.filter(w=>Object.hasOwn(ttNames,ttNorm(w.text)))
  .map(w=>[ttNames[ttNorm(w.text)],w])).entries()];
 if(dayHeaders.length>=3){
  const coord=(w,k)=>k==='x'?(w.left+w.right)/2:w.y;
  const axis=(Math.max(...dayHeaders.map(([,w])=>coord(w,'y')))-Math.min(...dayHeaders.map(([,w])=>coord(w,'y'))))>
   (Math.max(...dayHeaders.map(([,w])=>coord(w,'x')))-Math.min(...dayHeaders.map(([,w])=>coord(w,'x'))))?'y':'x';
  for(const s of result){
   s.days=Array(7).fill(0);
   for(const w of grid){
    if(axis==='y'&&w.left<=Math.max(...dayHeaders.map(([,h])=>h.right)))continue;
    const m=w.text.match(/^([A-Z])(?:\d+)?[:.]?$/);
    if(!m||m[1]!==s.slot||dayHeaders.some(([,h])=>h===w))continue;
    const nearest=dayHeaders.reduce((a,b)=>Math.abs(coord(w,axis)-coord(a[1],axis))<=Math.abs(coord(w,axis)-coord(b[1],axis))?a:b);
    s.days[nearest[0]]++;
   }
   const active=s.days.map((n,i)=>n?i:-1).filter(i=>i>=0);
   if(active.length===1)s.days[active[0]]=s.weekly;
  }
 }
 return result.map(s=>({...s,days:s.days||Array(7).fill(0)}));
}
function ttLoadScript(){
 if(window.Tesseract)return Promise.resolve();
 return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=resolve;s.onerror=()=>reject(Error('Could not load image reader.'));document.head.appendChild(s)});
}
function ttDecode64(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0))}
let ttNativePending=null;
window.attendxOcrResult=(id,tsv,text,error)=>{
 if(!ttNativePending||ttNativePending.id!==id)return;
 const pending=ttNativePending;ttNativePending=null;clearTimeout(pending.timer);
 error?pending.reject(Error(error)):pending.resolve({tsv,text});
};
function ttNativeScan(image){
 return new Promise(async (resolve,reject)=>{
  const id=uid(),timer=setTimeout(()=>{ttNativePending=null;reject(Error('Image reading timed out. Try a smaller, clearer image.'))},90000);
  ttNativePending={id,resolve,reject,timer};
  try{const encoded=await blobBase64(image);window.AttendXFiles.scanTimetable(encoded,image.type||'image/jpeg',id)}
  catch(e){clearTimeout(timer);ttNativePending=null;reject(e)}
 });
}
function ttTimed(promise,ms){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Image reading timed out. Try again with a clearer image.')),ms)})]).finally(()=>clearTimeout(timer));
}
async function ttScan(){
 if(ttBusy||!profile().routineImage)return;
 const plan=ttDraft,p=profile().projects.find(x=>x.id===plan.project);if(!p)return;
 ttBusy=true;ttDetected=[];ttMessage='Reading timetable image…';render();
 let worker;
 try{
  const image=await attachmentOp('readonly',profile().routineImage.id);if(!image)throw Error('Timetable image is missing. Upload it again.');
  const prepared=await ttPrepareImages(image);
  if(!window.AttendXFiles?.scanTimetable){
   await ttTimed(ttLoadScript(),20000);
   let workerError;
   const options={workerPath:'ocr/worker-bundle.js',corePath:'ocr/attendx-core.js',langPath:'ocr',cacheMethod:'none',
    logger:m=>{const el=document.querySelector('.tt-message');if(el&&m.status==='recognizing text')el.textContent='Reading image… '+Math.round(m.progress*100)+'%'},
    errorHandler:e=>{workerError=e}};
   const creating=Tesseract.createWorker('eng',1,options);
   creating.then(w=>{if(!ttBusy)w.terminate()}).catch(()=>{});
   worker=await ttTimed(creating,90000);
  }
  async function recognize(part,mode){
   if(window.AttendXFiles?.scanTimetable)return ttNativeScan(part);
   await worker.setParameters({tessedit_pageseg_mode:mode});
   return (await ttTimed(worker.recognize(part,{}, {text:true,tsv:true}),90000)).data;
  }
  if(prepared){
   const legend=await recognize(prepared.legend,'6');
   const subjects=ttReadLegend(legend.tsv);
   if(subjects.length){
    const grid=await recognize(prepared.grid,'11');
    const read=ttReadSchedule(grid.tsv,subjects);
    for(const s of subjects)if(!s.weekly)s.weekly=s.days.reduce((a,b)=>a+b,0);
    ttText=grid.text+'\n'+legend.text;ttDetected=subjects;
    const mismatches=subjects.filter(s=>s.days.reduce((a,b)=>a+b,0)!==s.weekly||!s.weekly).length;
    ttMessage=!read?'Weekdays could not be located. Enter the daily counts below.':
     mismatches?'Scan complete. Some counts need review before adding.':'Scan complete. Review names and daily counts before adding.';
    return;
   }
  }
  const result=await recognize(image,'3');
  ttText=result.text||'';
  if(!ttText.trim())throw Error('No readable text found. Try a sharper image.');
  const detected=ttLegend(result.tsv);
  if(detected.length){
   ttDetected=detected;ttMessage='Subject list detected. Review it below before adding subjects.';
   return;
  }
  if(!p.subjects.length){ttMessage='Could not identify the subject list. Try a clearer image including the subject and periods/week table.';return}
  const counts=ttParse(result.tsv,p,plan);
  if(counts){plan.counts=counts;ttMessage='Scan complete. Check the counts and correct any mistakes before saving.'}
  else ttMessage='Weekday headings were not clear. Enter counts manually or try a clearer image.';
 }catch(e){ttMessage=(e?.message||'Could not scan this image.')+' You can still enter counts manually.'}
 finally{if(worker)await worker.terminate().catch(()=>{});ttBusy=false;render()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-tt-action]');if(!b)return;
 if(b.dataset.ttAction==='scan')return ttScan();
 if(b.dataset.ttAction==='add-detected'){
  const p=profile().projects.find(x=>x.id===ttDraft?.project);if(!p)return;
  if(ttDetected.some(s=>!s.name.trim()||!s.days.some(Boolean))){toast('Enter a name and daily counts for every subject.');return}
  let added=0;
  for(const s of ttDetected){
   let sub=p.subjects.find(x=>ttNorm(x.name)===ttNorm(s.name)||(s.code&&ttNorm(x.name)===ttNorm(s.code)));
   if(!sub){
    sub={id:uid(),name:s.name.trim(),type:/\blab\b/i.test(s.name)?'Lab':'Theory',attended:0,missed:0,required:75,chapters:[],routine:null};
    p.subjects.push(sub);added++;
   }
   ttDraft.counts[sub.id]=s.days.slice();
   ttDraft.aliases[sub.id]=s.code;
  }
  ttDetected=[];ttMessage=added+' subjects added. Review weekday counts, then save calculation.';
  const saved=profile();saved.timetablePlans||={};saved.timetablePlans[ttDraft.project]=JSON.parse(JSON.stringify(ttDraft));
  if(!persist())ttMessage='Could not save changes. Please try again.';
  render();return;
 }
 if(b.dataset.ttAction==='save'){
  if(!ttDraft||!ttDraft.start||!ttDraft.end||ttDraft.start>ttDraft.end||ttDraft.start<'2027-01-01'||ttDraft.end>TT_ATTENDANCE_CLOSE){toast('Choose a valid range ending by April 21, 2027.');return}
  const current=profile();current.timetablePlans||={};current.timetablePlans[ttDraft.project]=JSON.parse(JSON.stringify(ttDraft));
  toast(persist()?'Calculation saved.':'Could not save calculation.');
 }
});
document.addEventListener('input',e=>{
 const t=e.target;if(!ttDraft)return;
 if(t.dataset.ttName!==undefined&&ttDetected[+t.dataset.ttName])ttDetected[+t.dataset.ttName].name=t.value;
 if(t.dataset.ttCode!==undefined&&ttDetected[+t.dataset.ttCode])ttDetected[+t.dataset.ttCode].code=t.value;
 if(t.dataset.ttDetected!==undefined&&ttDetected[+t.dataset.ttDetected]){
  const s=ttDetected[+t.dataset.ttDetected];s.days[+t.dataset.day]=Math.max(0,Math.min(99,Math.floor(Number(t.value)||0)));
  const label=document.querySelector('[data-tt-review-total="'+t.dataset.ttDetected+'"]');
  if(label)label.textContent=s.days.reduce((a,b)=>a+b,0)+' counted / '+(s.weekly||'?')+' listed per week';
 }
 if(t.dataset.ttCount){const id=t.dataset.ttCount,day=Number(t.dataset.day);ttDraft.counts[id]||=Array(7).fill(0);ttDraft.counts[id][day]=Math.max(0,Math.min(99,Math.floor(Number(t.value)||0)));ttRefreshTotals()}
 if(t.dataset.ttAlias)ttDraft.aliases[t.dataset.ttAlias]=t.value;
 if(t.id==='ttStart'){ttDraft.start=t.value;ttRefreshTotals()}
 if(t.id==='ttEnd'){ttDraft.end=t.value;ttRefreshTotals()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='ttProject'){ttDraft=ttPlan(profile().projects.find(p=>p.id===e.target.value));ttText='';ttMessage='';ttDetected=[];render()}
});
