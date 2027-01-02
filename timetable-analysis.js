// Timetable recognition and semester estimates. Counts remain editable.
const ttDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const ttNames={mon:0,monday:0,tue:1,tues:1,tuesday:1,wed:2,wednesday:2,thu:3,thur:3,thurs:3,thursday:3,fri:4,friday:4,sat:5,saturday:5,sun:6,sunday:6};
let ttDraft=null,ttBusy=false,ttText='',ttMessage='';
const ttNorm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function ttPlan(p){
 const saved=profile().timetablePlans?.[p.id];
 return {project:p.id,start:saved?.start||'2027-01-04',end:saved?.end||'2027-05-21',
  counts:JSON.parse(JSON.stringify(saved?.counts||{})),aliases:{...(saved?.aliases||{})}};
}
function ttWorkingCounts(start,end){
 const result=Array(7).fill(0);
 if(!/^2027-\d\d-\d\d$/.test(start)||!/^2027-\d\d-\d\d$/.test(end)||start>end)return result;
 for(let d=new Date(start+'T12:00:00');key(d)<=end&&key(d)<='2027-07-31';d.setDate(d.getDate()+1)){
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
 <label>Semester starts<input id="ttStart" type="date" min="2027-01-01" max="2027-07-31" value="${esc(plan.start)}"></label>
 <label>Semester ends<input id="ttEnd" type="date" min="2027-01-01" max="2027-07-31" value="${esc(plan.end)}"></label></div>
 <details class="tt-alias"><summary>Subject names on timetable</summary><p>Enter alternative names or course codes, separated by commas.</p>
 ${p.subjects.map(s=>`<label>${esc(s.name)}<input data-tt-alias="${esc(s.id)}" value="${esc(plan.aliases[s.id]||'')}" placeholder="e.g. MA8351, Maths IV"></label>`).join('')}</details>
 <div class="actions"><button class="secondary" data-tt-action="scan" ${ttBusy||!profile().routineImage||!p.subjects.length?'disabled':''}>${ttBusy?'Reading image…':'Scan timetable image'}</button></div>
 <p class="tt-message" role="status">${esc(ttMessage||(!profile().routineImage?'Add a class timetable image above to scan it.':'Review every count after scanning.'))}</p>
 ${ttText?`<details><summary>Recognized text</summary><pre>${esc(ttText)}</pre></details>`:''}
 <div class="tt-table-wrap"><table class="tt-table"><thead><tr><th>Subject</th>${ttDays.map(d=>`<th>${d.slice(0,3)}</th>`).join('')}<th>Week</th><th>Semester</th></tr></thead>
 <tbody>${p.subjects.map(s=>`<tr><th>${esc(s.name)}</th>${ttDays.map((d,i)=>`<td><input type="number" min="0" max="99" aria-label="${esc(s.name)} ${d}" data-tt-count="${esc(s.id)}" data-day="${i}" value="${plan.counts[s.id]?.[i]||0}"></td>`).join('')}
 <td data-tt-week="${esc(s.id)}"></td><td data-tt-total="${esc(s.id)}"></td></tr>`).join('')}</tbody></table></div>
 <p class="source-note">Uses numbered working days in the supplied January 2027 academic calendar. Holidays are excluded. Counts are class sessions per day; adjust labs and any scan errors manually.</p>
 <button class="primary" data-tt-action="save">Save calculation</button></section>`;
}
function ttRefreshTotals(){
 if(!ttDraft)return;
 const p=profile().projects.find(x=>x.id===ttDraft.project);if(!p)return;
 for(const s of p.subjects){
  const [week,total]=ttTotals(s,ttDraft);
  for(const el of document.querySelectorAll('[data-tt-week]'))if(el.dataset.ttWeek===s.id)el.textContent=week;
  for(const el of document.querySelectorAll('[data-tt-total]'))if(el.dataset.ttTotal===s.id)el.textContent=total;
 }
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
 ttBusy=true;ttMessage='Reading timetable image…';render();
 let worker;
 try{
  const image=await attachmentOp('readonly',profile().routineImage.id);if(!image)throw Error('Timetable image is missing. Upload it again.');
  let result;
  if(window.AttendXFiles?.scanTimetable){
   result=await ttNativeScan(image);
  }else{
   await ttTimed(ttLoadScript(),20000);
   let workerError;
   const options={workerPath:'ocr/worker-bundle.js',corePath:'ocr/attendx-core.js',langPath:'ocr',cacheMethod:'none',
    logger:m=>{const el=document.querySelector('.tt-message');if(el&&m.status==='recognizing text')el.textContent='Reading image… '+Math.round(m.progress*100)+'%'},
    errorHandler:e=>{workerError=e}};
   const creating=Tesseract.createWorker('eng',1,options);
   creating.then(w=>{if(!ttBusy)w.terminate()}).catch(()=>{});
   worker=await ttTimed(creating,90000);
   const {data}=await ttTimed(worker.recognize(image,{}, {text:true,tsv:true}),90000);
   if(workerError)throw Error('The image reader could not finish.');
   result=data;
  }
  ttText=result.text||'';
  if(!ttText.trim())throw Error('No readable text found. Try a sharper image.');
  const counts=ttParse(result.tsv,p,plan);
  if(counts){plan.counts=counts;ttMessage='Scan complete. Check the counts and correct any mistakes before saving.'}
  else ttMessage='Weekday headings were not clear. Enter counts manually or try a clearer image.';
 }catch(e){ttMessage=(e?.message||'Could not scan this image.')+' You can still enter counts manually.'}
 finally{if(worker)await worker.terminate().catch(()=>{});ttBusy=false;render()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-tt-action]');if(!b)return;
 if(b.dataset.ttAction==='scan')return ttScan();
 if(b.dataset.ttAction==='save'){
  if(!ttDraft||ttDraft.start>ttDraft.end||ttDraft.start<'2027-01-01'||ttDraft.end>'2027-07-31'){toast('Choose a valid range within January–July 2027.');return}
  const current=profile();current.timetablePlans||={};current.timetablePlans[ttDraft.project]=JSON.parse(JSON.stringify(ttDraft));
  toast(persist()?'Calculation saved.':'Could not save calculation.');
 }
});
document.addEventListener('input',e=>{
 const t=e.target;if(!ttDraft)return;
 if(t.dataset.ttCount){const id=t.dataset.ttCount,day=Number(t.dataset.day);ttDraft.counts[id]||=Array(7).fill(0);ttDraft.counts[id][day]=Math.max(0,Math.min(99,Math.floor(Number(t.value)||0)));ttRefreshTotals()}
 if(t.dataset.ttAlias)ttDraft.aliases[t.dataset.ttAlias]=t.value;
 if(t.id==='ttStart'){ttDraft.start=t.value;ttRefreshTotals()}
 if(t.id==='ttEnd'){ttDraft.end=t.value;ttRefreshTotals()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='ttProject'){ttDraft=ttPlan(profile().projects.find(p=>p.id===e.target.value));ttText='';ttMessage='';render()}
});
