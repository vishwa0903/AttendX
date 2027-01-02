// Timetable recognition and semester estimates. Counts remain editable.
const ttDays=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const ttNames={mon:0,monday:0,tue:1,tues:1,tuesday:1,wed:2,wednesday:2,thu:3,thur:3,thurs:3,thursday:3,fri:4,friday:4,sat:5,saturday:5,sun:6,sunday:6};
let ttDraft=null,ttBusy=false,ttText='',ttMessage='',ttDetected=[],ttClearMissing=false,ttReminder=15,ttSection='',ttBatch='',ttManual=null;
const ttNorm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function ttPlan(p){
 const saved=profile().timetablePlans?.[p.id];
 const end=new Date();end.setDate(end.getDate()+112);
 return {project:p.id,start:saved?.start||key(new Date()),end:saved?.end||key(end),
  calendar:saved?(saved.calendar||'nit2027'):'custom',holidays:[...(saved?.holidays||[])],
  counts:JSON.parse(JSON.stringify(saved?.counts||{})),aliases:{...(saved?.aliases||{})}};
}
function ttWorkingCounts(start,end,plan={}){
 const result=Array(7).fill(0);
 if(!/^\d{4}-\d\d-\d\d$/.test(start)||!/^\d{4}-\d\d-\d\d$/.test(end)||start>end)return result;
 const first=new Date(start+'T12:00:00'),last=new Date(end+'T12:00:00');
 if(!Number.isFinite(+first)||!Number.isFinite(+last)||(+last-+first)/86400000>3660)return result;
 const holidays=new Set(plan.holidays||[]);
 for(let d=first,n=0;n<=3660&&key(d)<=end;n++,d.setDate(d.getDate()+1)){
  const date=key(d),working=plan.calendar==='nit2027'?!!workingNumber(date):!holidays.has(date);
  if(working)result[(d.getDay()+6)%7]++;
 }
 return result;
}
function ttTotals(sub,plan){
 const counts=Array.from({length:7},(_,i)=>Math.max(0,Math.min(99,Number(plan.counts[sub.id]?.[i])||0)));
 const days=ttWorkingCounts(plan.start,plan.end,plan);
 return [counts.reduce((a,b)=>a+b,0),counts.reduce((a,b,i)=>a+b*days[i],0)];
}
function ttMatchSubject(s,p,plan){
 if(s.matchId!==undefined)return s.matchId;
 const name=ttNorm(s.name),code=ttNorm(s.code);
 return p.subjects.find(sub=>ttNorm(sub.name)===name||String(plan.aliases[sub.id]||'').split(',').some(a=>ttNorm(a)===name)||(code&&(
  ttNorm(sub.name)===code||String(plan.aliases[sub.id]||'').split(',').some(a=>ttNorm(a)===code))))?.id||'';
}
function ttEnsureSessions(s){
 s.sessions||=[];
 s.sessions=s.sessions.filter(v=>s.days[(v.day+6)%7]>0);
 for(let i=0;i<7;i++)if(s.days[i]>0&&!s.sessions.some(v=>v.day===(i+1)%7))s.sessions.push({day:(i+1)%7,time:''});
 s.sessions.sort((a,b)=>(a.day+6)%7-(b.day+6)%7||a.time.localeCompare(b.time));
}
function ttSessionFields(s,i){
 ttEnsureSessions(s);
 return s.sessions.map((v,j)=>`<div class="routine-row">
 <select data-tt-time-day="${i}" data-session="${j}" aria-label="Class weekday">${ttDays.map((d,k)=>s.days[k]?`<option value="${(k+1)%7}" ${v.day===(k+1)%7?'selected':''}>${d}</option>`:'').join('')}</select>
 <input type="time" data-tt-time="${i}" data-session="${j}" value="${esc(v.time||'')}" aria-label="Class start time">
 <button class="textbtn" data-tt-action="remove-time" data-index="${i}" data-session="${j}">Remove</button></div>`).join('');
}
function ttManualPanel(){
 if(!ttManual)return '';
 const m=ttManual;
 return `<section class="tt-review"><h3>Match timetable slots</h3>
 <p>Enter the slot shown in each numbered period. Leave breaks and empty periods blank. Repeat a lab slot across its periods.</p>
 <label>Number of periods per day<input type="number" id="ttManualPeriods" min="1" max="16" value="${m.periods}"></label>
 <div class="tt-table-wrap"><table class="tt-table"><thead><tr><th>Day</th>
 ${Array.from({length:m.periods},(_,i)=>`<th>${i+1}<input type="time" data-manual-time="${i}" value="${esc(m.times[i]||'')}" aria-label="Period ${i+1} start time"></th>`).join('')}</tr></thead>
 <tbody>${ttDays.map((d,j)=>`<tr><th>${d}</th>${Array.from({length:m.periods},(_,i)=>`<td><input data-manual-cell="${j},${i}" value="${esc(m.cells[j][i]||'')}" maxlength="12" aria-label="${d} period ${i+1} slot"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="actions"><button class="primary" data-tt-action="review-manual">Review subjects and times</button>
 <button class="secondary" data-tt-action="close-manual">Cancel</button></div></section>`;
}
function ttManualSubjects(m){
 const map=new Map();
 for(let day=0;day<7;day++)for(let i=0;i<m.periods;i++){
  const slot=String(m.cells[day][i]||'').trim().toUpperCase();if(!slot)continue;
  if(!map.has(slot))map.set(slot,{slot,code:'',name:'',days:Array(7).fill(0),weekly:0,sessions:[]});
  const s=map.get(slot);s.days[day]++;s.weekly++;
  if(i===0||String(m.cells[day][i-1]||'').trim().toUpperCase()!==slot)
   s.sessions.push({day:(day+1)%7,time:m.times[i]||''});
 }
 return [...map.values()];
}
function ttPanel(){
 const projects=profile().projects;
 if(!projects.length)return '<section class="panel tt-analysis"><h2>Timetable analysis</h2><p>Create a project and add subjects first.</p></section>';
 if(!ttDraft||!projects.some(p=>p.id===ttDraft.project))ttDraft=ttPlan(projects[0]);
 const p=projects.find(x=>x.id===ttDraft.project),plan=ttDraft;
 return `<section class="panel tt-analysis"><h2>Timetable analysis</h2>
 <p>Scan your timetable, review classes per weekday and estimate the semester total.</p>
 <div class="tt-fields"><label>Project<select id="ttProject">${projects.map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>Semester starts<input id="ttStart" type="date" value="${esc(plan.start)}"></label>
 <label>Semester ends<input id="ttEnd" type="date" value="${esc(plan.end)}"></label></div>
 <label>Academic calendar<select id="ttCalendar"><option value="custom" ${plan.calendar==='custom'?'selected':''}>My semester calendar</option><option value="nit2027" ${plan.calendar==='nit2027'?'selected':''}>NIT January 2027 calendar</option></select></label>
 ${plan.calendar==='custom'?`<label>Holiday dates (one YYYY-MM-DD per line)<textarea id="ttHolidays" rows="3" placeholder="2027-01-26">${esc(plan.holidays.join('\n'))}</textarea></label>
 <p class="source-note">Only dates you list are excluded. Weekends count only if your timetable has classes on those days.</p>`:''}
 <details class="tt-alias"><summary>Subject names on timetable</summary><p>Enter alternative names or course codes, separated by commas.</p>
 ${p.subjects.map(s=>`<label>${esc(s.name)}<input data-tt-alias="${esc(s.id)}" value="${esc(plan.aliases[s.id]||'')}" placeholder="e.g. MA8351, Maths IV"></label>`).join('')}</details>
 <div class="tt-fields"><label>Section (if listed)<input id="ttSection" value="${esc(ttSection)}" placeholder="e.g. B"></label>
 <label>Lab batch (if applicable)<input id="ttBatch" value="${esc(ttBatch)}" placeholder="e.g. 2 or all"></label></div>
 <p class="source-note">For combined timetables, enter your section and lab batch before scanning. Use “all” only if every numbered batch applies to you.</p>
 <div class="actions"><button class="secondary" data-tt-action="scan" ${ttBusy||!profile().routineImage?'disabled':''}>${ttBusy?'Reading image…':'Scan timetable image'}</button></div>
 <button class="secondary" data-tt-action="manual" ${ttBusy?'disabled':''}>Enter slot timetable manually</button>
 <p class="tt-message" role="status">${esc(ttMessage||(!profile().routineImage?'Add a class timetable image above to scan it.':'Review every count after scanning.'))}</p>
 ${ttManualPanel()}
 ${ttText?`<details><summary>Recognized text</summary><pre>${esc(ttText)}</pre></details>`:''}
 ${ttDetected.length?`<div class="tt-review"><h3>Detected subjects</h3><p>Review names and weekday counts before adding them. Compare each week total with the timetable.</p>
 ${ttDetected.map((s,i)=>`<div class="tt-review-row">${s.slot?`<b>Slot ${esc(s.slot)}</b>`:''}<label>Subject name<input data-tt-name="${i}" value="${esc(s.name)}" placeholder="Enter subject name"></label>
 <label>Use subject<select data-tt-match="${i}"><option value="">Create new subject</option>${p.subjects.map(sub=>`<option value="${esc(sub.id)}" ${ttMatchSubject(s,p,plan)===sub.id?'selected':''}>${esc(sub.name)}</option>`).join('')}</select></label>
 <label>Course code<input data-tt-code="${i}" value="${esc(s.code||'')}"></label>
 <div class="tt-review-days">${ttDays.map((d,j)=>`<label>${d.slice(0,3)}<input type="number" min="0" max="99" data-tt-detected="${i}" data-day="${j}" value="${s.days[j]}"></label>`).join('')}</div>
 <details class="tt-alias" open><summary>Class start times</summary><div data-tt-sessions="${i}">${ttSessionFields(s,i)}</div>
 <button class="secondary" data-tt-action="add-time" data-index="${i}">Add another time</button></details>
 <small data-tt-review-total="${i}">${s.days.reduce((a,b)=>a+b,0)} counted / ${s.weekly||'?'} listed per week</small>
 <button class="textbtn" data-tt-action="remove-subject" data-index="${i}">Remove from review</button>
 ${ttDetected.length>1?`<div class="actions"><select data-tt-merge-target="${i}" aria-label="Merge subject into"><option value="">Merge into another detected subject</option>
 ${ttDetected.map((other,j)=>j===i?'':`<option value="${j}">${esc(other.name)}</option>`).join('')}</select>
 <button class="secondary" data-tt-action="merge" data-index="${i}">Merge</button></div>`:''}</div>`).join('')}
 <label><input type="checkbox" id="ttClearMissing" ${ttClearMissing?'checked':''}> Clear timetable counts for subjects not in this scan</label>
 <label>Class notification<select id="ttReminder">${[[0,'No reminder'],[5,'5 minutes before'],[15,'15 minutes before'],[30,'30 minutes before'],[60,'1 hour before']].map(([n,l])=>`<option value="${n}" ${ttReminder===n?'selected':''}>${l}</option>`).join('')}</select></label>
 <button class="secondary" data-tt-action="enable-notifications">Enable notifications</button>
 <small>Review the start times for each class and lab before applying.</small>
 <small>Clearing counts leaves subjects and attendance records intact.</small>
 <button class="primary" data-tt-action="add-detected">Apply timetable</button></div>`:''}
 <div class="tt-table-wrap"><table class="tt-table"><thead><tr><th>Subject</th>${ttDays.map(d=>`<th>${d.slice(0,3)}</th>`).join('')}<th>Week</th><th>Semester</th></tr></thead>
 <tbody>${p.subjects.map(s=>`<tr><th>${esc(s.name)}</th>${ttDays.map((d,i)=>`<td><input type="number" min="0" max="99" aria-label="${esc(s.name)} ${d}" data-tt-count="${esc(s.id)}" data-day="${i}" value="${plan.counts[s.id]?.[i]||0}"></td>`).join('')}
 <td data-tt-week="${esc(s.id)}"></td><td data-tt-total="${esc(s.id)}"></td></tr>`).join('')}</tbody></table></div>
 <p class="source-note">${plan.calendar==='nit2027'?'Uses numbered working days in the NIT January 2027 calendar.':'Uses your semester dates and listed holidays.'} Counts are periods per day; review labs and scan errors.</p>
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
 ttBusy=true;ttDetected=[];ttManual=null;ttClearMissing=false;ttMessage='Reading timetable image…';render();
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
   let legend=await recognize(prepared.legend,'6');
   let subjects=ttReadLegend(legend.tsv,ttSection.trim());
   // Preserve the original text when thresholding has removed small letters.
   if(subjects.length<2){
    const raw=await recognize(prepared.rawLegend,'6');
    let retry=ttReadLegend(raw.tsv,ttSection.trim());
    if(retry.length<2){const lines=ttReadLegendText(raw.text,ttSection.trim());if(lines.length>retry.length)retry=lines}
    if(retry.length>subjects.length){legend=raw;subjects=retry}
   }
   const unique=new Map();let ambiguous=false;
   for(const s of subjects){
    const old=unique.get(s.slot);
    if(!s.slot){continue}
    if(old&&ttNorm(old.name)!==ttNorm(s.name))ambiguous=true;
    else if(!old)unique.set(s.slot,s);
   }
   if(ambiguous){ttMessage='This timetable has different subjects for the same slot. Enter your section and scan again.';return}
   if(unique.size)subjects=[...unique.values()];
   if(subjects.length){
    let grid=await recognize(prepared.grid,'11');
    const original=JSON.parse(JSON.stringify(subjects)),batch=ttBatch.trim().toLowerCase();
    let read=ttReadSchedule(grid.tsv,subjects,prepared.geometry,batch);
    let matched=subjects.filter(s=>s.days.some(Boolean));
    if(!read||matched.length<Math.ceil(subjects.length/2)){
     const rawGrid=await recognize(prepared.rawGrid,'11');
     const retry=JSON.parse(JSON.stringify(original));
     const retryRead=ttReadSchedule(rawGrid.tsv,retry,prepared.geometry,batch);
     const retryMatched=retry.filter(s=>s.days.some(Boolean));
     if(retryRead&&retryMatched.length>matched.length){grid=rawGrid;subjects=retry;read=retryRead;matched=retryMatched}
    }
    const active=new Set(matched.flatMap(s=>s.days.map((n,i)=>n?i:-1).filter(i=>i>=0)));
    if(!read||!matched.length||active.size<2||matched.length<Math.ceil(subjects.length/2)){
     ttText=grid.text+'\n'+legend.text;
     ttMessage='The image could not be matched reliably. Upload the original clear timetable, or enter its slots below.';
     return;
    }
    subjects=matched;
    for(const s of subjects)if(!s.weekly)s.weekly=s.days.reduce((a,b)=>a+b,0);
    ttText=grid.text+'\n'+legend.text;ttDetected=subjects;
    const mismatches=subjects.filter(s=>s.days.reduce((a,b)=>a+b,0)!==s.weekly||!s.weekly).length;
    ttMessage=!read?'Weekdays could not be located. Try the original image or enter slots manually.':
     subjects.some(s=>s.needsBatch)?'Numbered slots may identify lab batches. Enter your batch and scan again.':
     matched.length<original.length?'Some slots could not be matched. Check missing subjects using manual slot entry.':
     mismatches?'Scan complete. Some counts need review before adding.':'Scan complete. Review names, times and daily counts before applying.';
    return;
   }
   const grid=await recognize(prepared.grid,'11');
   const direct=ttReadDirect(grid.tsv);
   if(direct.length){
    ttText=grid.text||'';ttDetected=direct;
    ttMessage='Subjects read directly from the timetable. Review each name and weekday count.';return;
   }
  }
  const result=await recognize(image,'11');
  ttText=result.text||'';
  if(!ttText.trim())throw Error('No readable text found. Try a sharper image.');
  const direct=ttReadDirect(result.tsv);
  if(direct.length){
   ttDetected=direct;ttMessage='Timetable read. Review the detected subjects and counts.';return;
  }
  if(!p.subjects.length){ttMessage='Could not identify the subject list. Try a clearer image including the subject and periods/week table.';return}
  const counts=ttParse(result.tsv,p,plan);
  if(counts&&Object.values(counts).some(days=>days.some(Boolean))){
   ttDetected=p.subjects.filter(s=>counts[s.id]?.some(Boolean)).map(s=>({name:s.name,code:'',slot:'',matchId:s.id,
    days:counts[s.id],weekly:counts[s.id].reduce((a,b)=>a+b,0)}));
   ttMessage='Review the matched subjects and counts before applying.';
  }
  else ttMessage='Weekday headings were not clear. Enter counts manually or try a clearer image.';
 }catch(e){ttMessage=(e?.message||'Could not scan this image.')+' You can enter the slot timetable manually.'}
 finally{if(worker)await worker.terminate().catch(()=>{});ttBusy=false;render()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-tt-action]');if(!b)return;
 if(b.dataset.ttAction==='scan')return ttScan();
 if(b.dataset.ttAction==='manual'){
  ttDetected=[];ttManual={periods:8,times:[],cells:Array.from({length:7},()=>[])};render();return;
 }
 if(b.dataset.ttAction==='close-manual'){ttManual=null;render();return}
 if(b.dataset.ttAction==='review-manual'){
  const subjects=ttManual&&ttManualSubjects(ttManual);
  if(!subjects?.length){toast('Enter at least one slot first.');return}
  ttDetected=subjects;ttManual=null;ttMessage='Enter each slot’s subject name and review its periods and start times.';render();return;
 }
 if(b.dataset.ttAction==='remove-subject'){ttDetected.splice(+b.dataset.index,1);render();return}
 if(b.dataset.ttAction==='enable-notifications'){
  if(window.AttendXFiles?.requestNotifications){window.AttendXFiles.requestNotifications();return}
  if('Notification' in window)Notification.requestPermission().then(p=>toast(p==='granted'?'Notifications enabled.':'Notifications are not enabled.'));
  else toast('Notifications are unavailable in this browser.');
  return;
 }
 if(b.dataset.ttAction==='add-time'||b.dataset.ttAction==='remove-time'){
  const i=+b.dataset.index,s=ttDetected[i];if(!s)return;
  ttEnsureSessions(s);
  if(b.dataset.ttAction==='remove-time')s.sessions.splice(+b.dataset.session,1);
  else s.sessions.push({day:(Math.max(0,s.days.findIndex(Boolean))+1)%7,time:''});
  const el=document.querySelector('[data-tt-sessions="'+i+'"]');if(el)el.innerHTML=ttSessionFields(s,i);
  return;
 }
 if(b.dataset.ttAction==='merge'){
  const i=+b.dataset.index,choice=document.querySelector('[data-tt-merge-target="'+i+'"]')?.value;
  if(choice===''||choice===undefined)return;
  const j=+choice,from=ttDetected[i],to=ttDetected[j];if(!from||!to||i===j)return;
  ttEnsureSessions(to);ttEnsureSessions(from);
  to.days=to.days.map((n,k)=>n+from.days[k]);to.weekly=(to.weekly||0)+(from.weekly||0);
  to.sessions.push(...from.sessions);
  ttDetected.splice(i,1);render();return;
 }
 if(b.dataset.ttAction==='add-detected'){
  const p=profile().projects.find(x=>x.id===ttDraft?.project);if(!p)return;
  if(ttDetected.some(s=>!s.name.trim()||!s.days.some(Boolean))){toast('Enter a name and daily counts for every subject.');return}
  if(ttDetected.some(s=>s.needsBatch)){toast('Enter your lab batch and scan again first.');return}
  for(const s of ttDetected)ttEnsureSessions(s);
  if(ttReminder&&ttDetected.some(s=>s.sessions.some(v=>!/^\d{2}:\d{2}$/.test(v.time)))){toast('Set class start times or choose No reminder.');return}
  let added=0;const used=new Set();
  const selected=ttDetected.map(s=>ttMatchSubject(s,p,ttDraft)).filter(Boolean);
  if(new Set(selected).size!==selected.length){toast('Choose each existing subject only once.');return}
  for(const s of ttDetected){
   let sub=p.subjects.find(x=>x.id===ttMatchSubject(s,p,ttDraft));
   if(!sub){
    sub={id:uid(),name:s.name.trim(),type:/\blab\b/i.test(s.name)?'Lab':'Theory',attended:0,missed:0,required:75,chapters:[],routine:null};
    p.subjects.push(sub);added++;
   }
   used.add(sub.id);
   ttDraft.counts[sub.id]=s.days.slice();
   sub.routine={sessions:s.sessions.map(v=>({...v})).filter(v=>v.time),reminder:ttReminder};
   if(s.code)ttDraft.aliases[sub.id]=s.code;
  }
  if(ttClearMissing)for(const sub of p.subjects)if(!used.has(sub.id))ttDraft.counts[sub.id]=Array(7).fill(0);
  ttDetected=[];ttClearMissing=false;ttMessage='Timetable applied. '+added+' new subjects added. Review weekday counts.';
  const saved=profile();saved.timetablePlans||={};saved.timetablePlans[ttDraft.project]=JSON.parse(JSON.stringify(ttDraft));
  if(!persist())ttMessage='Could not save changes. Please try again.';
  render();return;
 }
 if(b.dataset.ttAction==='save'){
  if(!ttDraft||!ttDraft.start||!ttDraft.end||ttDraft.start>ttDraft.end||
   (+new Date(ttDraft.end)-+new Date(ttDraft.start))/86400000>3660){toast('Choose a valid semester date range.');return}
  if(ttDraft.calendar==='nit2027'&&(ttDraft.start<'2027-01-01'||ttDraft.end>'2027-07-31')){toast('The NIT calendar covers January–July 2027.');return}
  const current=profile();current.timetablePlans||={};current.timetablePlans[ttDraft.project]=JSON.parse(JSON.stringify(ttDraft));
  toast(persist()?'Calculation saved.':'Could not save calculation.');
 }
});
document.addEventListener('input',e=>{
 const t=e.target;if(!ttDraft)return;
 if(ttManual&&t.dataset.manualCell!==undefined){const [d,i]=t.dataset.manualCell.split(',').map(Number);ttManual.cells[d][i]=t.value;return}
 if(ttManual&&t.dataset.manualTime!==undefined){ttManual.times[+t.dataset.manualTime]=t.value;return}
 if(t.dataset.ttName!==undefined&&ttDetected[+t.dataset.ttName])ttDetected[+t.dataset.ttName].name=t.value;
 if(t.dataset.ttCode!==undefined&&ttDetected[+t.dataset.ttCode])ttDetected[+t.dataset.ttCode].code=t.value;
 if(t.id==='ttClearMissing')ttClearMissing=t.checked;
 if(t.id==='ttSection')ttSection=t.value;
 if(t.id==='ttBatch')ttBatch=t.value;
 if(t.dataset.ttTime!==undefined&&ttDetected[+t.dataset.ttTime]?.sessions?.[+t.dataset.session])ttDetected[+t.dataset.ttTime].sessions[+t.dataset.session].time=t.value;
 if(t.id==='ttHolidays'){ttDraft.holidays=[...new Set(t.value.split(/[\s,]+/).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)))];ttRefreshTotals()}
 if(t.dataset.ttDetected!==undefined&&ttDetected[+t.dataset.ttDetected]){
  const s=ttDetected[+t.dataset.ttDetected];s.days[+t.dataset.day]=Math.max(0,Math.min(99,Math.floor(Number(t.value)||0)));
  const i=+t.dataset.ttDetected;ttEnsureSessions(s);
  const times=document.querySelector('[data-tt-sessions="'+i+'"]');if(times)times.innerHTML=ttSessionFields(s,i);
  const label=document.querySelector('[data-tt-review-total="'+t.dataset.ttDetected+'"]');
  if(label)label.textContent=s.days.reduce((a,b)=>a+b,0)+' counted / '+(s.weekly||'?')+' listed per week';
 }
 if(t.dataset.ttCount){const id=t.dataset.ttCount,day=Number(t.dataset.day);ttDraft.counts[id]||=Array(7).fill(0);ttDraft.counts[id][day]=Math.max(0,Math.min(99,Math.floor(Number(t.value)||0)));ttRefreshTotals()}
 if(t.dataset.ttAlias)ttDraft.aliases[t.dataset.ttAlias]=t.value;
 if(t.id==='ttStart'){ttDraft.start=t.value;ttRefreshTotals()}
 if(t.id==='ttEnd'){ttDraft.end=t.value;ttRefreshTotals()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='ttManualPeriods'&&ttManual){
  ttManual.periods=Math.max(1,Math.min(16,Math.floor(Number(e.target.value)||1)));render();return;
 }
 if(e.target.dataset.ttTimeDay!==undefined){
  const s=ttDetected[+e.target.dataset.ttTimeDay],v=s?.sessions?.[+e.target.dataset.session];if(v)v.day=Number(e.target.value);return;
 }
 if(e.target.id==='ttReminder'){ttReminder=Number(e.target.value);return}
 if(e.target.id==='ttCalendar'&&ttDraft){ttDraft.calendar=e.target.value;render();return}
 if(e.target.dataset.ttMatch!==undefined&&ttDetected[+e.target.dataset.ttMatch]){
  ttDetected[+e.target.dataset.ttMatch].matchId=e.target.value;return;
 }
 if(e.target.id==='ttProject'){ttDraft=ttPlan(profile().projects.find(p=>p.id===e.target.value));ttText='';ttMessage='';ttDetected=[];render()}
});
