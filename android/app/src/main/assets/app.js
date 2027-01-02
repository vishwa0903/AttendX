// Appearance is saved on this device.
const themeKey='attendx-theme-v1';
function applyTheme(theme){
 document.documentElement.dataset.theme=theme==='light'?'light':'dark';
}
let currentTheme='dark';
try{currentTheme=localStorage.getItem(themeKey)||'dark'}catch{}
applyTheme(currentTheme);
function toggleTheme(){
 currentTheme=document.documentElement.dataset.theme==='light'?'dark':'light';
 applyTheme(currentTheme);
 try{localStorage.setItem(themeKey,currentTheme)}catch{}
 closeProfileMenu();
 toast(currentTheme==='light'?'Light mode enabled':'Dark mode enabled');
 if(page==='settings')render();
}

const app=document.querySelector('#app'), dialog=document.querySelector('#dialog');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=key(new Date());
const format=(s,opts={day:'numeric',month:'short',year:'numeric'})=>new Date(s+'T12:00:00').toLocaleDateString(undefined,opts);
// Academic schedule transcribed from the supplied NIT Tiruchirappalli calendar.
const academicEvents=[
 ['01-04','01-04','Institute reopens for January 2027 session','session'],
 ['01-05','01-05','Late course registration / deregistration begins','admin'],
 ['01-06','01-07','Registration for revaluation of July 2026 session','admin'],
 ['01-11','01-11','1st CCM and course plan approval','meeting'],
 ['01-12','01-13','Registration for supplementary examinations','admin'],
 ['01-14','01-14','Late course registration ends','admin'],
 ['01-15','01-15','Pongal','holiday'],
 ['01-18','01-20','Project preliminary review','project'],
 ['01-21','01-21','Supplementary examinations begins','assessment'],
 ['01-22','01-22','Late course deregistration ends','admin'],
 ['01-26','01-26','Republic Day','holiday'],
 ['01-29','01-29','Supplementary examinations ends','assessment'],
 ['02-15','02-17','1st assessment','assessment'],
 ['02-19','02-21','Pragyan cultural festival · College holiday','collegeHoliday'],
 ['02-22','02-24','Project review I','project'],
 ['02-26','02-26','2nd CCM','meeting'],
 ['03-10','03-10','Id-ul-Fitr *','holiday'],
 ['03-12','03-14','NITTFEST','event'],
 ['03-23','03-23','Holi','holiday'],
 ['03-26','03-26','Good Friday','holiday'],
 ['03-31','04-02','2nd assessment','assessment'],
 ['04-05','04-07','Project review II','project'],
 ['04-13','04-13','3rd CCM','meeting'],
 ['04-14','04-16','Compensation assessment','assessment'],
 ['04-19','04-19','Mahavir Jayanti','holiday'],
 ['04-21','04-21','Closure of all class work and final attendance submission in MIS','admin'],
 ['04-22','04-22','Compilation of attendance and display of prevented list','admin'],
 ['04-23','04-25','Student feedback submission and hall ticket download','admin'],
 ['05-04','05-06','Final assessment (project work)','assessment'],
 ['05-11','05-11','Final assessment (theory) ends','assessment'],
 ['05-17','05-17','Id-ul-Zuha (Bakrid) *','holiday'],
 ['05-19','05-19','PAC meeting (B.Tech. / B.Arch.)','meeting'],
 ['05-20','05-20','Budha Purnima','holiday'],
 ['05-21','05-21','Last date for submission of control sheet','admin'],
 ['05-24','05-24','Vacation for faculty begins','session'],
 ['04-26','04-28','Final assessment (laboratory)','assessment'],
 ['04-29','04-29','Final assessment (theory) begins','assessment'],
 ['06-16','06-16','Muharram','holiday'],
 ['07-02','07-02','Vacation for faculty ends','session'],
 ['07-05','07-05','Resumption of work after vacation (faculty)','session'],
 ['07-07','07-07','Institute reopens for July 2027 session','session']
].map(([start,end,title,type])=>({start:'2027-'+start,end:'2027-'+end,title,type}));
const academicTypes={session:'Session',admin:'Administration',meeting:'Meeting',project:'Project review',assessment:'Assessment',holiday:'Holiday',collegeHoliday:'College holiday',event:'Campus event'};
const academicOn=date=>academicEvents.filter(e=>e.start<=date&&e.end>=date);
const weeklyOff=date=>[0,6].includes(new Date(date+'T12:00:00').getDay());
// Parenthesized numbers in the supplied January 2027 session calendar.
const workingDaysByMonth={
 '01':[4,5,6,7,8,11,12,13,14,18,19,20,21,22,25,27,28,29],
 '02':[1,2,3,4,5,8,9,10,11,12,15,16,17,18,22,23,24,25,26],
 '03':[1,2,3,4,5,8,9,11,15,16,17,18,19,22,24,25,29,30,31],
 '04':[1,2,5,6,7,8,9,12,13,14,15,16,20,21,22,23,26,27,28,29,30],
 '05':[3,4,5,6,7,10,11,12,13,14,18,19,21],
 '06':[], '07':[]
};
const workingDays={};
let workingDayNumber=0;
for(const [m,days] of Object.entries(workingDaysByMonth)){
 for(const d of days)workingDays[`2027-${m}-${String(d).padStart(2,'0')}`]=++workingDayNumber;
}
const workingNumber=date=>workingDays[date]||null;

const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let profiles=read('attendly-projects-v1',{}), email=read('attendly-current-v1','');
if(!email){try{email=localStorage.getItem('attendly-student-email-v1')||''}catch{}}
if(email.endsWith('@college.edu'))email=email.replace('@college.edu','@gmail.com');
function migrate(address){
 const cfg=read('attendly-config-v1',{}), old=read('attendly-records-v1',[]);
 const name=Object.keys(cfg.studentEmails||{}).find(n=>cfg.studentEmails[n]===address||cfg.studentEmails[n]?.replace('@college.edu','@gmail.com')===address) ||
   (address==='aarav.sharma@gmail.com'?'Aarav Sharma':null);
 const records=name?old.filter(r=>r.student===name):[];
 if(!records.length)return {projects:[],target:75};
 const names=[...new Set(records.map(r=>r.subject))];
 return {target:75,projects:[{id:uid(),name:'My attendance',subjects:names.map(n=>({id:uid(),name:n,chapters:[]})),records:records.map(r=>({id:uid(),subject:names.indexOf(r.subject),date:r.date,status:r.status,note:''})) ,legacy:true}].map(p=>{p.records.forEach(r=>r.subject=p.subjects[r.subject].id);return p})};
}
if(email&&!profiles[email]){profiles[email]=migrate(email);write('attendly-projects-v1',profiles);write('attendly-current-v1',email)}
let subjectId='',subjectTab='Theory',subjectMonth=new Date(today+'T12:00:00');
let page=email?'dashboard':'login', projectId='', chosenDate='2027-01-04', month=new Date('2027-01-01T12:00:00'), filter='all';
const profile=()=>profiles[email]||{projects:[],target:75};
const project=()=>profile().projects.find(p=>p.id===projectId);
function persist(){
 const saved=write('attendly-projects-v1',profiles);
 if(saved&&email&&window.attendlyBackend)window.queueRemoteProfile(email,profiles[email]);
 return saved;
}
function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>el.style.display='none',2800)}
const paths={
 settings:'<path d="M9.5 3h5l.7 2.5 2 .9 2.3-1.2 2.5 4.3-1.8 1.8v2l1.8 1.8-2.5 4.3-2.3-1.2-2 .9-.7 2.5h-5l-.7-2.5-2-.9-2.3 1.2L2 15.1l1.8-1.8v-2L2 9.5l2.5-4.3 2.3 1.2 2-.9z"/><circle cx="12" cy="12.3" r="3"/>',
 timetable:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M9 9v12m6-12v12M3 15h18"/>',
 dashboard:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="14" y="3" width="7" height="8" rx="2"/><rect x="3" y="14" width="8" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 history:'<path d="M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5M12 7v5l4 2"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 book:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
 back:'<path d="m14 5-7 7 7 7"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 chart:'<path d="M4 20V4m0 16h17M8 15l4-5 4 2 5-7"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>',
 note:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>'
};
const icon=n=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]||''}</svg>`;
function starting(subjects){
 return subjects.reduce((a,s)=>({present:a.present+(s.attended||0),absent:a.absent+(s.missed||0)}),{present:0,absent:0});
}
function stats(records,base={present:0,absent:0}){
 const present=records.filter(r=>r.status==='Present').length+base.present;
 const absent=records.filter(r=>r.status==='Absent').length+base.absent,total=present+absent;
 return {present,absent,total,pct:total?100*present/total:0};
}
const pct=n=>Number(n.toFixed(1))+'%';
const allRecords=()=>profile().projects.flatMap(p=>p.records.map(r=>({...r,project:p})));
const subjectTypes=['Theory','Lab','Elective'];
const typeLabel=t=>t==='Elective'?'Electives':t;
function categoriesFor(p=project()){
 return [...new Set([...(p?.categoryList||[...subjectTypes,...(p?.categories||[])]),...(p?.subjects||[]).map(s=>s.type||'Theory')])];
}
const typeField=value=>`<label>Subject category<select name="type">${categoriesFor().map(t=>`<option value="${esc(t)}" ${t===value?'selected':''}>${esc(typeLabel(t))}</option>`).join('')}</select></label>`;
function categoryChips(selected){
 return categoriesFor().map(t=>`<button type="button" class="category-chip ${t===selected?'selected':''}" data-action="choose-type" data-type="${esc(t)}" aria-pressed="${t===selected}">${esc(typeLabel(t))}</button>`).join('')+
 `<button type="button" class="category-chip add-category" data-action="show-category">+ Add category</button>`;
}
const subjectName=(p,id)=>p.subjects.find(s=>s.id===id)?.name||'Subject';
function btn(label,action,kind='primary',extra=''){return `<button type="button" class="${kind}" data-action="${action}" ${extra}>${label}</button>`}
function shell(){
 const active=['project','add-attendance','subject-overview'].includes(page)?'dashboard':page;
 return `<div class="app-shell"><aside><div class="topbrand"><div class="brand"><img class="brandmark" src="icon-192.png" alt="AttendX logo"><div>AttendX<small>PERSONAL TRACKER</small></div></div></div>
 ${email?`<div class="navlabel">WORKSPACE</div><nav>${[['dashboard','Dashboard'],['timetable','Time Table'],['history','History'],['calendar','Academic calendar'],['settings','Settings']].map(([id,label])=>`<button data-action="go-${id}" class="${id==='settings'?'settings-nav ':''}${active===id?'active':''}">${icon(id)}<span>${label}</span></button>`).join('')}</nav>
 <div class="sidefoot"><button type="button" data-action="go-settings" class="side-settings ${active==='settings'?'active':''}">${icon('settings')}<span>Settings</span></button></div>
`:''}</aside><main id="main"></main></div>`;
}
function closeProfileMenu(){
 document.querySelector('#profileMenu')?.remove();
 document.querySelectorAll('[data-action="profile-menu"]').forEach(b=>b.setAttribute('aria-expanded','false'));
}
function toggleProfileMenu(button){
 const open=!!document.querySelector('#profileMenu');closeProfileMenu();if(open)return;
 const menu=document.createElement('div');menu.id='profileMenu';menu.className='profile-menu';
 menu.innerHTML=`<div class="profile-menu-email">${esc(email)}</div><button type="button" data-action="toggle-theme">${currentTheme==='light'?'Switch to dark mode':'Switch to light mode'}</button><button type="button" data-action="export-backup">Export backup</button><button type="button" data-action="restore-backup">Restore backup</button><button type="button" data-action="logout">Sign out</button>`;
 document.body.appendChild(menu);
 const rect=button.getBoundingClientRect(),width=230;
 menu.style.left=Math.max(8,Math.min(rect.right-width,window.innerWidth-width-8))+'px';
 const top=rect.bottom+7+menu.offsetHeight<=window.innerHeight-8?rect.bottom+7:Math.max(8,rect.top-menu.offsetHeight-7);
 menu.style.top=top+'px';
 button.setAttribute('aria-expanded','true');menu.querySelector('button').focus();
}
function heading(kicker,title,sub,actions=''){return `<header class="page-head"><div><div class="eyebrow">${kicker}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="head-actions">${actions}</div></header>`}
function statCards(s){return `<div class="stats">${[['Classes held',s.total,'calendar'],['Present',s.present,'check'],['Absent',s.absent,'note']].map(([n,v,i])=>`<div class="card"><span class="stat-icon">${icon(i)}</span><small>${n}</small><strong>${v}</strong></div>`).join('')}</div>`}
function hero(s){return `<div class="hero"><div><div class="eyebrow">ATTENDANCE SUMMARY</div><h2>${s.total?(s.pct>=profile().target?'On track':'Below target'):'Ready to start'}</h2><p>${s.total?`Your target is ${profile().target}%.`:'Log a class to see your attendance here.'}</p></div><div class="ring" style="--progress:${s.pct}%"><div class="ringinner"><strong>${pct(s.pct)}</strong><small>Attendance</small></div></div></div>`}
function projectCard(p){
 return `<button class="project-card" data-action="open-project" data-id="${esc(p.id)}"><div class="project-art">${icon('folder')}</div><div class="project-info"><h3>${esc(p.name)}</h3></div><span class="arrow">›</span></button>`;
}
function recordTable(records,editable=true){
 if(!records.length)return '<div class="empty">No attendance records yet.</div>';
 return `<div class="record-list">${[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>`<div class="record"><div class="record-icon">${icon('calendar')}</div><div class="record-info"><b>${esc(subjectName(r.project,r.subject))}</b><small>${esc(r.project.name)} · ${format(r.date)}</small>${r.note?`<small>${esc(r.note)}</small>`:''}</div><span class="tag ${r.status==='Absent'?'absent':r.status==='Off'?'off-tag':''}">${esc(r.status)}</span>${editable?`<button class="edit" data-action="edit-record" data-project="${esc(r.project.id)}" data-id="${esc(r.id)}">Edit</button>`:''}</div>`).join('')}</div>`;
}
function login(){
 app.innerHTML=`<div class="login-shell"><div class="brand"><img class="brandmark" src="icon-192.png" alt="AttendX logo"><div>AttendX<small>PERSONAL TRACKER</small></div></div><section class="login-card"><div class="login-icon">${icon('mail')}</div><div class="eyebrow">WELCOME</div><h1>Your attendance, organized.</h1><p>Enter your Gmail address to start or continue your personal tracker.</p>
 <form id="loginForm"><label>Gmail address<input name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@gmail.com" required></label><div id="error" role="alert"></div><button class="primary" type="submit">Continue <span>→</span></button></form></section></div>`;
 document.querySelector('#loginForm').onsubmit=async e=>{
  e.preventDefault();const address=new FormData(e.target).get('email').trim().toLowerCase();
  if(!/^[^@\s]+@gmail\.com$/.test(address)){document.querySelector('#error').textContent='Please enter a Gmail address ending in @gmail.com.';return}
  if(window.attendlyBackend){
   try{
    const remote=await window.loadRemoteProfile(address);
    if(remote&&!localStorage.getItem('attendly-pending-v1:'+address))profiles[address]=remote;
    if(!remote){
     const initial=profiles[address]||migrate(address);
     const response=await fetch('/api/profiles/'+encodeURIComponent(address),{
      method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(initial)
     });
     if(!response.ok){
      document.querySelector('#error').textContent=response.status===409?'The 2,000-profile limit has been reached.':'Could not create your profile. Try again.';return
     }
     profiles[address]=initial;
    }
   }catch{document.querySelector('#error').textContent='Cannot reach the local server. Try again.';return}
  }
  email=address;if(!profiles[email])profiles[email]=migrate(email);
  persist();write('attendly-current-v1',email);page='dashboard';render();
 };
}
function dashboardDecoration(){
 return `<div class="dashboard-decoration" aria-hidden="true">
 <svg viewBox="0 0 620 310" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="dashStroke" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#28734d"/><stop offset=".55" stop-color="#65c994"/><stop offset="1" stop-color="#a2e9ba"/></linearGradient>
 <radialGradient id="dashHalo"><stop stop-color="#3a9861" stop-opacity=".32"/><stop offset="1" stop-color="#3a9861" stop-opacity="0"/></radialGradient>
 <linearGradient id="dashFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#205c40"/><stop offset="1" stop-color="#0c3021"/></linearGradient>
 </defs>
 <ellipse cx="330" cy="170" rx="290" ry="140" fill="url(#dashHalo)"/>
 <g fill="none" stroke="#56a978" opacity=".48">
 <ellipse cx="335" cy="168" rx="245" ry="100" transform="rotate(-12 335 168)" stroke-dasharray="3 7"/>
 <ellipse cx="335" cy="168" rx="210" ry="80" transform="rotate(-12 335 168)"/>
 <ellipse cx="335" cy="168" rx="180" ry="62" transform="rotate(-12 335 168)" opacity=".6"/>
 </g>
 <g transform="translate(208 38) rotate(-10 90 105)">
 <rect x="8" y="12" width="180" height="211" rx="24" fill="#0a291b" stroke="#286b47" stroke-width="2"/>
 <rect width="180" height="211" rx="24" fill="url(#dashFill)" stroke="url(#dashStroke)" stroke-width="2"/>
 <path d="M1 55h178" stroke="#63bd89" stroke-width="2"/>
 <path d="M38 0v26m103-26v26" stroke="#8edbb0" stroke-width="9" stroke-linecap="round"/>
 ${Array.from({length:12},(_,i)=>`<rect x="${17+i%3*51}" y="${72+Math.floor(i/3)*32}" width="40" height="23" rx="7" fill="${[1,3,7,10].includes(i)?'#3d9665':'#1a4831'}" stroke="#40845b" stroke-width="1"/>${[1,3,7,10].includes(i)?`<path d="m${27+i%3*51} ${83+Math.floor(i/3)*32} 5 5 10-11" fill="none" stroke="#b2f3c5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`:''}`).join('')}
 </g>
 <g transform="translate(439 151)">
 <circle r="43" fill="#103725" stroke="#326a48" stroke-width="6"/>
 <circle r="43" fill="none" stroke="#78d99e" stroke-width="6" stroke-dasharray="198 73" transform="rotate(-90)" stroke-linecap="round"/>
 <path d="m-13 0 9 9 18-20" stroke="#a2e9ba" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
 </g>
 <g fill="#80d9a2"><circle cx="117" cy="182" r="3"/><circle cx="526" cy="84" r="3"/><circle cx="151" cy="100" r="2"/></g>
 <g stroke="#80d9a2" stroke-width="2" stroke-linecap="round" opacity=".75"><path d="M147 137v16m-8-8h16M490 54v12m-6-6h12"/></g>
 </svg></div>`;
}
function dashboard(){
 const projects=profile().projects;
 return `<div class="dashboard-view">${dashboardDecoration()}<div class="dashboard-content">`+
 heading('PERSONAL / DASHBOARD','My projects','',btn(icon('plus')+' New project','new-project'))+
 `<section class="panel dashboard-panel">
 ${projects.length?`<div class="project-grid">${projects.map(projectCard).join('')}</div>`:`<div class="empty-state"><div class="empty-art">${icon('folder')}</div><h3>No projects yet</h3><p>Use New project to get started.</p></div>`}</section></div></div>`;
}
function currentSubject(){return project()?.subjects.find(s=>s.id===subjectId)}
function needClasses(s,target){
 if(!s.total)return 'Record attendance to calculate classes needed';
 if(100*s.present>=target*s.total){
  const n=Math.max(0,Math.floor((100*s.present-target*s.total)/target));
  return n?`Can miss ${n} class${n===1?'':'es'} and stay at or above ${target}%`:`Can miss 0 classes at ${target}%`;
 }
 if(target===100)return '100% cannot be reached after a missed class';
 const n=Math.max(0,Math.ceil((target*s.total-100*s.present)/(100-target)));
 return `Attend ${n} more class${n===1?'':'es'} in a row to reach ${target}%`;
}
function subjectCard(p,sub){
 const s=stats(p.records.filter(r=>r.subject===sub.id),starting([sub])),target=sub.required||75,low=s.total&&s.pct<target;
 const savedPlan=profile().timetablePlans?.[p.id];
 const semesterTotal=savedPlan&&Object.hasOwn(savedPlan.counts||{},sub.id)?ttTotals(sub,ttPlan(p))[1]:null;
 const todayOff=p.records.some(r=>r.subject===sub.id&&r.date===today&&r.status==='Off');
 const updated=sub.updated?new Date(sub.updated).toLocaleString(undefined,{hour:'numeric',minute:'2-digit',month:'short',day:'numeric',year:'numeric'}):'';
 const quick=(label,field,value,suffix='')=>`<div class="quick-group"><div class="quick-controls">
 <button type="button" data-action="quick" data-id="${esc(sub.id)}" data-field="${field}" data-delta="-1" aria-label="Decrease ${label}">−</button>
 <b>${value}${suffix}</b><button type="button" data-action="quick" data-id="${esc(sub.id)}" data-field="${field}" data-delta="1" aria-label="Increase ${label}">+</button>
 </div><small>${label}</small></div>`;
 return `<article class="tracker-card ${low?'below':'above'}">
 <div class="tracker-top"><div class="mini-ring" style="--progress:${s.pct}%" ><b>${pct(s.pct)}</b></div>
 <div class="tracker-info"><button class="subject-link" data-action="subject-overview" data-id="${esc(sub.id)}">${esc(sub.name)}</button>
 <div class="tracker-badges"><span>Attended: ${s.present}</span><span class="missed">Missed: ${s.absent}</span><span class="required">Req.: ${target}%</span></div>
 <p class="${low?'target-warning':s.total?'target-safe':'subject-target'}">${esc(needClasses(s,target))}</p>
 ${updated?`<p class="updated">Last updated: ${esc(updated)}</p>`:''}</div>
 <div class="tracker-tools">${btn(icon('calendar'),'subject-overview','tool-btn',`data-id="${esc(sub.id)}" aria-label="Attendance calendar"`)}${btn('Edit','edit-subject','tool-btn',`data-id="${esc(sub.id)}"`)}</div></div>
 ${semesterTotal===null?'<p class="subject-target">Save timetable counts to see semester and remaining classes.</p>':`<div class="semester-metrics">
 <div><small>Semester classes</small><strong>${semesterTotal}</strong></div>
 <div class="remaining-metric"><small>Remaining classes</small><strong>${Math.max(0,semesterTotal-s.total)}</strong></div>
 </div><p class="subject-target">Estimated from timetable · Remaining excludes attended and missed classes.</p>`}
 <div class="quick-grid">${quick('Attended','attended',s.present)}${quick('Missed','missed',s.absent)}${quick('Required','required',target,'%')}</div>
 <div class="tracker-off-action"><button type="button" class="switch-control" role="switch" aria-checked="${todayOff}" data-action="toggle-today-off" data-id="${esc(sub.id)}"><span>Mark today as off-day</span><span class="switch-track" aria-hidden="true"></span></button></div></article>`;
}
function projectPercentage(p){
 const s=stats(p.records,starting(p.subjects));
 return `<section class="project-percentage"><div><div class="eyebrow">PROJECT SUMMARY</div>
 <h2>Overall attendance</h2><p>${s.total?`${s.present} attended out of ${s.total} classes`:'No classes recorded yet'}</p></div>
 <div class="mini-ring" style="--progress:${s.pct}%"><b>${pct(s.pct)}</b></div></section>`;
}
function detail(){
 const p=project();if(!p){page='dashboard';return dashboard()}
 return btn(icon('back')+' All projects','go-dashboard','backlink')+
 heading('PROJECT / '+esc(p.name),'Attendance Tracker',p.name,btn(icon('plus')+' Add subject','new-subject')+btn('Delete project','delete-project','danger'))+
 projectPercentage(p)+
 `<div class="tracker-date"><span>${format(today)}</span><span>${format(today,{weekday:'long'})}</span></div><div class="tracker-tabs">${categoriesFor(p).map(t=>`<button data-action="subject-tab" data-type="${esc(t)}" class="${subjectTab===t?'active':''}">${esc(typeLabel(t))}</button>`).join('')}</div>
 <div class="tracker-list">${p.subjects.filter(s=>(s.type||'Theory')===subjectTab).map(s=>subjectCard(p,s)).join('')||'<div class="panel empty-state"><h3>No subjects in this category</h3><p>Add a subject to get started.</p></div>'}</div>`;
}
function academicHoliday(date){
 if(date<'2027-01-01'||date>'2027-07-31'||workingNumber(date))return '';
 const events=academicOn(date);
 const named=events.find(e=>e.type==='collegeHoliday')||events.find(e=>e.type==='holiday');
 if(named)return named.title.replace(' · College holiday','');
 if(weeklyOff(date))return events.length?'Weekend holiday · '+events.map(e=>e.title).join(' / '):'Weekend holiday';
 if(events.length)return 'Session holiday · '+events.map(e=>e.title).join(' / ');
 return 'Session holiday';
}
function holidayGroups(y,m){
 const days=new Date(y,m+1,0).getDate(),groups=[];
 for(let d=1;d<=days;d++){
  const date=key(new Date(y,m,d)),reason=academicHoliday(date);
  if(!reason)continue;
  const last=groups[groups.length-1];
  if(last&&last.reason===reason&&last.lastDay===d-1){last.end=date;last.lastDay=d}
  else groups.push({start:date,end:date,reason,lastDay:d});
 }
 return groups;
}
function academicHolidayCount(){
 let count=0;
 for(let d=new Date('2027-01-01T12:00:00');key(d)<='2027-07-31'&&key(d)<=today;d.setDate(d.getDate()+1)){
  if(academicHoliday(key(d)))count++;
 }
 return count;
}
function holidayList(groups){
 return groups.length?`<div class="holiday-list">${groups.map(g=>`<button class="holiday-row" data-action="subject-day" data-date="${g.start}"><span class="holiday-icon">○</span><span><b>${esc(g.reason)}</b><small>${eventRange(g)}</small></span></button>`).join('')}</div>`:'<div class="empty">No holidays listed for this month.</div>';
}
function subjectOverview(){
 const p=project(),sub=currentSubject();if(!p||!sub)return detail();
 const records=p.records.filter(r=>r.subject===sub.id),s=stats(records,starting([sub]));
 const off=new Set(records.filter(r=>r.status==='Off').map(r=>r.date)).size,holidays=academicHolidayCount();
 const y=subjectMonth.getFullYear(),m=subjectMonth.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
 const offset=new Date(y,m,1-first),length=Math.ceil((first+days)/7)*7;
 let cells='';
 for(let i=0;i<length;i++){
  const d=new Date(offset.getFullYear(),offset.getMonth(),offset.getDate()+i),date=key(d),r=records.filter(x=>x.date===date);
  const present=r.some(x=>x.status==='Present'),absent=r.some(x=>x.status==='Absent'),offDay=r.some(x=>x.status==='Off');
  const holiday=academicHoliday(date);
  const state=present&&absent?'mixed':present?'present':absent?'absent':offDay?'off':holiday?'holiday':'';
  const hasNote=!!dateNote(p,sub.id,date);
  cells+=`<button class="subject-day ${state} ${d.getMonth()!==m?'outside':''} ${date===today?'current':''}" data-action="subject-day" data-date="${date}" aria-label="${format(date)}${holiday?', '+esc(holiday):''}" title="${esc(holiday||format(date))}">${d.getDate()}${holiday&&state!=='holiday'?'<i class="holiday-indicator" title="Academic holiday"></i>':''}${hasNote?'<i class="note-indicator"></i>':''}</button>`;
 }
 return btn(icon('back')+' Back to tracker','back-project','backlink')+
 heading('SUBJECT / OVERVIEW',sub.name,p.name)+
 `<section class="panel"><div class="panelhead"><h2>Overview</h2></div><div class="overview-stats">
 ${[['Total',s.total,''],['Attended',s.present,'present'],['Missed',s.absent,'absent'],['Off-days',off,'off'],['Holidays',holidays,'holiday'],['Current',pct(s.pct),s.total&&s.pct<(sub.required||75)?'absent':'present']].map(([n,v,c])=>`<div><b class="${c}">${v}</b><small>${n}</small></div>`).join('')}</div></section>
 <section class="panel"><div class="panelhead"><h2>Attendance activity</h2></div>
 <div class="activity-legend">${[['present','Present'],['absent','Absent'],['mixed','Mixed'],['off','Off-day'],['holiday','Academic holiday']].map(([c,l])=>`<span><i class="${c}"></i>${l}</span>`).join('')}</div>
 <p class="tap-hint">Tap a date to enter attendance</p>
 <div class="subject-calendar"><div class="panelhead"><button class="secondary" data-action="subject-prev" aria-label="Previous month">‹</button>
 <h3>${subjectMonth.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h3><button class="secondary" data-action="subject-next" aria-label="Next month">›</button></div>
 <div class="subject-calendar-grid">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<small>${d}</small>`).join('')}${cells}</div></div>
 <p class="subject-target">Off-days are marked manually. Holidays come from the academic calendar and are counted through today.</p></section>
 <section class="panel"><div class="panelhead"><h2>Holidays · ${subjectMonth.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2></div>
 ${holidayList(holidayGroups(y,m,records))}
 <details class="all-holidays"><summary>All holidays in the January 2027 session</summary>
 ${Array.from({length:7},(_,i)=>`<div class="holiday-month"><h3>${new Date(2027,i,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h3>${holidayList(holidayGroups(2027,i,records))}</div>`).join('')}</details>
 <p class="source-note">Holiday dates follow your supplied academic calendar. Scheduled classes can still be recorded on an off-day.</p></section>`+notesPanel(p,sub.id);
}
// Attachments stay in this browser's local database.
function attachmentDB(){
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(Error('File storage is unavailable in this browser.'));return}
  const request=indexedDB.open('attendly-evidence-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('files');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(Error('Could not open local file storage.'));
  request.onblocked=()=>reject(Error('Local file storage is busy. Close other AttendX tabs and try again.'));
 });
}
async function attachmentOp(mode,id,file){
 if(window.attendlyBackend){
  const url='/api/files/'+encodeURIComponent(id);
  const response=await fetch(url,file?{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file}:mode==='readwrite'?{method:'DELETE'}:{});
  if(response.status===404&&mode==='readonly')return null;
  if(!response.ok)throw Error('Local server could not store or retrieve the document.');
  return mode==='readonly'?response.blob():null;
 }

 const db=await attachmentDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('files',mode),store=tx.objectStore('files');
  const req=file?store.put(file,id):mode==='readwrite'?store.delete(id):store.get(id);
  tx.oncomplete=()=>{const result=req.result;db.close();resolve(result)};
  tx.onerror=tx.onabort=()=>{db.close();reject(Error('Local file storage failed. Check available device storage.'))};
 });
}
async function downloadEvidence(id,name){
 try{
  const file=await attachmentOp('readonly',id);
  if(!file)throw Error('Attachment is missing from this browser.');
  const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name||'certificate';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }catch(e){toast(e.message||'Could not retrieve attachment.')}
}
function discardEvidence(notes){
 for(const n of notes||[])if(n.attachment?.id)attachmentOp('readwrite',n.attachment.id).catch(()=>{});
}
function dateNote(p,subject,date){return (p.notes||[]).find(n=>n.subject===subject&&n.date===date)}
function subjectNotes(p,subject){return (p.notes||[]).filter(n=>n.subject===subject).sort((a,b)=>b.date.localeCompare(a.date))}
function notesPanel(p,subject){
 const notes=subjectNotes(p,subject);
 return `<section class="panel"><div class="panelhead"><h2>Notes &amp; documents</h2></div>
 ${notes.length?notes.map(n=>`<div class="saved-note"><div class="note-heading"><b>${format(n.date)}</b><button class="edit" data-action="subject-day" data-date="${n.date}">Edit</button></div>
 ${n.text?`<p class="note-text">${esc(n.text)}</p>`:''}
 ${n.attachment?`<button class="evidence-link" data-action="download-evidence" data-id="${esc(n.attachment.id)}" data-name="${esc(n.attachment.name)}">↓ Download ${esc(n.attachment.name)}</button>`:''}</div>`).join(''):'<div class="empty">Add a note or document by tapping a date in the attendance calendar.</div>'}
 <p class="source-note">${window.attendlyBackend?'Documents are stored on the local server. Keep a backup of its database.':'Documents are stored on this device. Download copies before clearing browser data.'}</p></section>`;
}
function dayCounter(label,name,value){
 return `<div class="day-counter"><b class="${name==='attended'?'present':'absent'}">${label}</b><div class="day-step">
 <button type="button" data-action="day-step" data-field="${name}" data-delta="-1">−</button>
 <input name="${name}" type="number" min="0" max="100" value="${value}" aria-label="${label}">
 <button type="button" data-action="day-step" data-field="${name}" data-delta="1">+</button></div></div>`;
}
function editDay(date){
 const p=project(),sub=currentSubject();if(!p||!sub)return;
 subjectMonth=new Date(date+'T12:00:00');
 const holidayReason=academicHoliday(date);
 if(holidayReason){
  document.querySelector('#dialogContent').innerHTML=`<div class="dialog-head"><h2>Academic holiday</h2>
   <button type="button" class="close" data-action="close" aria-label="Close">×</button></div>
   <div class="day-heading"><span>${format(date,{weekday:'long'})}</span><h2>${format(date,{day:'numeric',month:'short',year:'numeric'})}</h2></div>
   <div class="holiday-reason"><b>Holiday reason</b><p>${esc(holidayReason)}</p></div>`;
  dialog.showModal();return
 }
 const records=p.records.filter(r=>r.subject===sub.id&&r.date===date),present=records.filter(r=>r.status==='Present').length,absent=records.filter(r=>r.status==='Absent').length;
 const note=dateNote(p,sub.id,date),off=records.some(r=>r.status==='Off');
 const oldText=note?.text||records.map(r=>r.note||'').filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('\n');
 const fields=`<div class="day-heading"><span>${format(date,{weekday:'long'})}</span><h2>${format(date,{day:'numeric',month:'short',year:'numeric'})}</h2></div>
 <label class="off-toggle">Mark as off-day <span class="switch-control"><input type="checkbox" role="switch" name="off" ${off?'checked':''}><span class="switch-track" aria-hidden="true"></span></span></label>
 <div class="day-counts" ${off?'hidden':''}>${dayCounter('Attended','attended',present)}${dayCounter('Missed','missed',absent)}</div>
 <label>Note (optional)<textarea name="note" maxlength="2000" placeholder="e.g. Missed class due to fever">${esc(oldText)}</textarea></label>
 <label>Attach medical certificate or document<input type="file" name="evidence" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"></label>
 <label class="camera-option">📷 Take a photo<input type="file" name="cameraEvidence" accept="image/*" capture="environment"></label>
 <div class="camera-preview" aria-live="polite"></div>
 <p class="fine">PDF, JPG, PNG, WebP or HEIC, up to 10 MB. ${window.attendlyBackend?'Files are saved on the local AttendX server.':'Files stay in this browser on this device.'}</p>
 ${note?.attachment?`<div class="existing-evidence"><b>${esc(note.attachment.name)}</b><label><input type="checkbox" name="removeEvidence"> Remove attachment</label></div>`:''}`;
 formDialog('Attendance',fields,'Save',async fd=>{
  const isOff=fd.get('off')==='on',a=Number(fd.get('attended')),m=Number(fd.get('missed'));
  if(!isOff&&(![a,m].every(Number.isInteger)||a<0||m<0||a>100||m>100))return error('Enter counts between 0 and 100.');
  const uploaded=fd.get('evidence'),photo=fd.get('cameraEvidence');
  if(uploaded?.size&&photo?.size)return error('Choose either a document or a camera photo for this note.');
  const file=photo?.size?photo:uploaded,text=fd.get('note').trim(),remove=fd.get('removeEvidence')==='on';
  let attachment=remove?null:note?.attachment||null,newId='';
  if(file&&file.size){
   if(file.size>10*1024*1024||!/\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(file.name))return error('Choose a PDF, JPG, PNG, WebP or HEIC file under 10 MB.');
   newId=uid();
   try{await attachmentOp('readwrite',newId,file)}catch(e){return error(e.message||'Could not save the attachment.')}
   attachment={id:newId,name:file.name,size:file.size,type:file.type};
  }
  const previousRecords=p.records,previousNotes=p.notes||[];
  p.records=p.records.filter(r=>!(r.subject===sub.id&&r.date===date));
  const add=status=>p.records.push({id:uid(),subject:sub.id,date,status,note:''});
  if(isOff)add('Off');else{for(let i=0;i<a;i++)add('Present');for(let i=0;i<m;i++)add('Absent')}
  p.notes=previousNotes.filter(n=>!(n.subject===sub.id&&n.date===date));
  if(text||attachment)p.notes.push({subject:sub.id,date,text,attachment});
  sub.updated=new Date().toISOString();
  if(!persist()){
   p.records=previousRecords;p.notes=previousNotes;
   if(newId)discardEvidence([{attachment:{id:newId}}]);
   return error('Could not save locally. Check available browser storage.');
  }
  if(note?.attachment&&note.attachment.id!==attachment?.id)discardEvidence([note]);
  toast('Attendance and notes saved.');
 });
 const toggle=document.querySelector('#modalForm [name="off"]');
 toggle.onchange=()=>{document.querySelector('.day-counts').hidden=toggle.checked};
}
function manageCategories(){
 const p=project();if(!p)return;
 const cats=categoriesFor(p);
 document.querySelector('#dialogContent').innerHTML=`<div class="dialog-head"><h2>Manage categories</h2>
 <button type="button" class="close" data-action="close" aria-label="Close">×</button></div>
 <div class="category-manager">${cats.map((name,i)=>{
  const count=p.subjects.filter(s=>(s.type||'Theory')===name).length;
  return `<div class="category-manager-row"><div><b>${esc(typeLabel(name))}</b><small>${count} subject${count===1?'':'s'}</small></div>
  ${count&&cats.length>1?`<label>Move subjects to<select id="move-category-${i}">${cats.filter(c=>c!==name).map(c=>`<option value="${esc(c)}">${esc(typeLabel(c))}</option>`).join('')}</select></label>`:''}
  <button type="button" class="danger" data-action="delete-category" data-category="${esc(name)}" data-index="${i}" ${cats.length===1?'disabled':''}>Delete</button></div>`;
 }).join('')}</div><button type="button" class="secondary" data-action="close">Done</button>`;
 if(!dialog.open)dialog.showModal();
}
function refreshCategoryPicker(){
 const form=document.querySelector('#attendanceForm'),p=project();if(!form||!p)return;
 const cats=categoriesFor(p),selected=cats.includes(form.elements.type.value)?form.elements.type.value:cats[0];
 form.elements.type.value=selected;form.querySelector('.category-options').innerHTML=categoryChips(selected);
}
function toggleTodayOff(id){
 const p=project(),sub=p?.subjects.find(s=>s.id===id);if(!sub)return;
 const reason=academicHoliday(today);if(reason){toast('Academic holiday: '+reason);return}
 const records=p.records.filter(r=>r.subject===id&&r.date===today);
 if(records.some(r=>r.status==='Off')){
  p.records=p.records.filter(r=>!(r.subject===id&&r.date===today&&r.status==='Off'));
 }else{
  if(records.some(r=>r.status==='Present'||r.status==='Absent')){
   toast('Attendance is already recorded today. Use the subject calendar to edit it.');return;
  }
  p.records.push({id:uid(),subject:id,date:today,status:'Off',note:''});
 }
 sub.updated=new Date().toISOString();
 const saved=persist();render();toast(saved?'Off-day updated.':'Could not save off-day.');
}
function quickAdjust(id,field,delta){
 const p=project(),sub=p?.subjects.find(s=>s.id===id);if(!sub)return;
 if(field==='required')sub.required=Math.max(1,Math.min(100,(sub.required||75)+delta));
 else if(field==='attended'||field==='missed'){
  const status=field==='attended'?'Present':'Absent';
  if(delta>0){
   p.records=p.records.filter(r=>!(r.subject===id&&r.date===today&&r.status==='Off'));
   p.records.push({id:uid(),subject:id,date:today,status,note:''});
  }else{
   const latest=p.records.filter(r=>r.subject===id&&r.status===status).sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(latest)p.records=p.records.filter(r=>r.id!==latest.id);
   else sub[field]=Math.max(0,(sub[field]||0)-1);
  }
 }
 sub.updated=new Date().toISOString();persist();render();
}
function history(){
 const projects=profile().projects, records=allRecords().filter(r=>filter==='all'||r.project.id===filter);
 return heading('PERSONAL / RECORDS','History','Review and edit your attendance records.',btn('Export Excel','export','secondary'))+
 `<section class="panel"><div class="panelhead"><h2>Attendance records</h2><select id="filter" aria-label="Filter by project"><option value="all">All projects</option>${projects.map(p=>`<option value="${esc(p.id)}" ${filter===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>${recordTable(records)}</section>`;
}
function eventRange(e){
 const short={day:'numeric',month:'short'};
 return e.start===e.end?format(e.start,short):`${format(e.start,short)} – ${format(e.end,short)}`;
}
function eventItem(e){
 return `<button class="academic-item" data-action="academic-day" data-date="${e.start}"><span class="academic-dot ${e.type}"></span><span class="academic-info"><b>${esc(e.title)}</b><small>${eventRange(e)} · ${academicTypes[e.type]}</small></span><span class="arrow">›</span></button>`;
}
function calendar(){
 const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),records=allRecords();
 const monthStart=key(new Date(y,m,1)),monthEnd=key(new Date(y,m,days));
 const events=academicEvents.filter(e=>e.start<=monthEnd&&e.end>=monthStart);
 const selected=academicOn(chosenDate),off=weeklyOff(chosenDate),collegeHoliday=selected.some(e=>e.type==='collegeHoliday'),number=workingNumber(chosenDate);
 let cells=Array(first).fill('<div class="blank-day"></div>').join('');
 for(let d=1;d<=days;d++){
  const date=key(new Date(y,m,d)),events=academicOn(date),r=records.filter(a=>a.date===date),number=workingNumber(date);
  cells+=`<button class="day ${number?'working-day':'session-holiday'} ${events.some(e=>e.type==='collegeHoliday')?'college-holiday':''} ${weeklyOff(date)?'weekly-off':''} ${chosenDate===date?'selected':''} ${date===today?'today':''}" data-action="pick-day" data-date="${date}" aria-label="${format(date)}${number?', working day '+number:', holiday'}${weeklyOff(date)?', weekend':''}${events.length?', '+esc(events.map(e=>e.title).join(', ')):''}"><span>${d}</span><span class="working-number">${number?'('+number+')':'—'}</span><span class="daydots">${events.length?`<i class="academic-dot ${events[0].type}"></i>`:''}${r.length?'<i class="record-dot"></i>':''}</span></button>`;
 }
 const prev=monthStart<='2027-01-01',next=monthEnd>='2027-07-31';
 return heading('ACADEMIC / JANUARY 2027','Academic calendar','NIT Tiruchirappalli · January 2027 session')+
 `
 <section class="panel"><div class="panelhead"><h2>${month.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2><div class="actions">${btn('‹','prev-month','secondary',`aria-label="Previous month" ${prev?'disabled':''}`)}${btn('›','next-month','secondary',`aria-label="Next month" ${next?'disabled':''}`)}</div></div>
 <div class="calendar-grid">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<small>${d}</small>`).join('')}${cells}</div>
 <div class="calendar-legend"><span><i class="working-key"></i> Working day (numbered)</span><span><i class="weekend-key"></i> Holiday</span><span><i class="academic-dot collegeHoliday"></i> College holiday</span><span><i class="academic-dot session"></i> Academic event</span><span><i class="record-dot"></i> Attendance log</span></div></section>
 <section class="panel"><div class="panelhead"><h2>${format(chosenDate)}</h2></div>
 ${number?`<div class="working-notice">Working day · (${number})</div>`:collegeHoliday?'<div class="festival-notice">College holiday · Pragyan cultural festival · No regular classes</div>':`<div class="weekly-notice">${off?'Weekend holiday':'Holiday'} · No numbered working day in this session</div>`}
 ${selected.length?selected.map(eventItem).join(''):off?'':'<div class="empty">No academic events scheduled for this date.</div>'}
 ${records.some(r=>r.date===chosenDate)?`<h3 class="section-label">Your attendance</h3>${recordTable(records.filter(r=>r.date===chosenDate))}`:''}</section>
 <section class="panel"><div class="panelhead"><h2>Monthly schedule</h2><span class="muted">${events.length} events</span></div>
 ${events.length?events.map(eventItem).join(''):'<div class="empty">No events in the supplied calendar for this month.</div>'}</section>
 <p class="source-note">Source · NIT Tiruchirappalli academic calendar supplied by you. Numbers in parentheses identify working days. Unnumbered dates are holidays for this session. Dates marked * follow the source calendar.</p>`;
}
let routineImageUrl='';
function routineImagePanel(){
 const image=profile().routineImage;
 return `<section class="panel routine-image-panel"><h2>Class Time Table Image</h2>
 <div class="routine-image-display">${image?'<img id="routinePhoto" alt="Your class routine">':`<svg viewBox="0 0 160 150" width="150" aria-hidden="true"><rect x="15" y="24" width="130" height="116" rx="15" fill="#d6f7e8"/><path d="M15 40q0-16 16-16h98q16 0 16 16v17H15z" fill="#2e7d5b"/><path d="M43 14v25m74-25v25" stroke="#d6f7e8" stroke-width="9" stroke-linecap="round"/><rect x="28" y="70" width="19" height="38" rx="4" fill="#2e7d5b"/><rect x="53" y="70" width="19" height="24" rx="4" fill="#48a87d"/><rect x="53" y="100" width="19" height="28" rx="4" fill="#48a87d"/><rect x="78" y="88" width="19" height="40" rx="4" fill="#83dfb5"/><rect x="103" y="70" width="25" height="52" rx="4" fill="#174d38"/></svg>`}</div>
 <div class="routine-image-actions"><label class="primary image-upload">▧ ${image?'Replace Image':'Add Image'}<input type="file" id="routineUpload" accept="image/*" hidden></label>
 ${image?btn('Remove image','remove-routine-image','secondary'):''}</div></section>`;
}
async function loadRoutineImage(){
 const target=document.querySelector('#routinePhoto');
 if(routineImageUrl){URL.revokeObjectURL(routineImageUrl);routineImageUrl=''}
 if(!target||!profile().routineImage)return;
 try{const file=await attachmentOp('readonly',profile().routineImage.id);
 if(file&&target.isConnected){routineImageUrl=URL.createObjectURL(file);target.src=routineImageUrl}}
 catch{toast('Could not load routine image.')}
}
async function saveRoutineImage(file){
 if(!file)return;
 if(!file.type.startsWith('image/')||file.size>10*1024*1024){toast('Choose an image up to 10 MB.');return}
 const current=profile(),old=current.routineImage,id=uid();
 try{await attachmentOp('readwrite',id,file);current.routineImage={id,name:file.name};persist();
 if(old)attachmentOp('readwrite',old.id).catch(()=>{});render();toast('Routine image saved.')}
 catch(e){toast(e.message||'Could not save image.')}
}
function timeTable(){
 return heading('WORKSPACE','Time Table','Your class routine image.')+routineImagePanel()+ttPanel();
}
function scheduleSubject(){
 const subjects=profile().projects.flatMap(p=>p.subjects.map(sub=>({p,sub})));
 formDialog('Choose subject',`<label>Subject<select name="selection" required><option value="">Select subject</option>${subjects.map(({p,sub},i)=>`<option value="${i}">${esc(p.name)} · ${esc(sub.name)}</option>`).join('')}</select></label>`,'Continue',fd=>{
  const value=fd.get('selection');if(value==='')return error('Choose a subject.');
  const item=subjects[Number(value)];setTimeout(()=>editTimetable(item.p.id,item.sub.id),0);
 });
}
function editTimetable(pid,sid){
 const sub=profile().projects.find(p=>p.id===pid)?.subjects.find(s=>s.id===sid);if(!sub)return;
 formDialog('Schedule · '+sub.name,routineFields(sub.routine),'Save schedule',fd=>{sub.routine=readRoutine(fd)});
}
function settingsPage(){
 const row=(title,description,action,label)=>`<div class="settings-row"><div><b>${esc(title)}</b><small>${esc(description)}</small></div><button type="button" class="secondary" data-action="${action}">${esc(label)}</button></div>`;
 return heading('PERSONAL / PREFERENCES','Settings','Manage your account, appearance and backups.')+
 `<section class="panel settings-panel"><h2>Profile</h2>${row('Signed in as',email,'logout','Sign out')}</section>
 <section class="panel settings-panel"><h2>Appearance</h2><div class="settings-row"><div><b>Light mode</b><small>Current mode: ${currentTheme==='light'?'Light':'Dark'}</small></div>
 <button type="button" class="switch-control" role="switch" aria-label="Light mode" aria-checked="${currentTheme==='light'}" data-action="toggle-theme"><span class="switch-track" aria-hidden="true"></span></button></div></section>
 <section class="panel settings-panel"><h2>Data</h2>${row('Export data','Download your projects and attachments as a backup.','export-backup','Export data')}
 ${row('Restore data','Import an AttendX backup file.','restore-backup','Restore data')}</section>
 <p class="settings-credit">Developed by <strong>VISHWA</strong></p>`;
}
function render(){
 closeProfileMenu();
 if(!email){login();return}
 app.innerHTML=shell();
 document.querySelector('#main').innerHTML=page==='settings'?settingsPage():page==='subject-overview'?subjectOverview():page==='add-attendance'?addAttendancePage():page==='project'?detail():page==='timetable'?timeTable():page==='history'?history():page==='calendar'?calendar():dashboard();
 if(page==='add-attendance')bindAttendance();
 if(page==='timetable'){loadRoutineImage();ttRefreshTotals()}
 const f=document.querySelector('#filter');if(f)f.onchange=()=>{filter=f.value;render()};
}
function formDialog(title,fields,submit,callback,extra=''){
 document.querySelector('#dialogContent').innerHTML=`<div class="dialog-head"><h2>${esc(title)}</h2><button type="button" class="close" data-action="close" aria-label="Close">×</button></div><form id="modalForm">${fields}<div class="actions"><button class="primary" type="submit">${esc(submit)}</button>${extra}</div><div id="modalError" role="alert"></div></form>`;
 document.querySelector('#modalForm').onsubmit=async e=>{
  e.preventDefault();const form=e.target,submitButton=form.querySelector('[type="submit"]');
  if(submitButton?.disabled)return;if(submitButton)submitButton.disabled=true;
  try{
   if(await callback(new FormData(form))===false)return;
   dialog.close();persist();render();
  }catch(err){error(err.message||'Could not save changes.')}
  finally{if(submitButton)submitButton.disabled=false}
 };
 dialog.showModal();
}
const input=(label,name,placeholder='',value='')=>`<label>${label}<input name="${name}" maxlength="80" placeholder="${esc(placeholder)}" value="${esc(value)}" required></label>`;
function error(msg){document.querySelector('#modalError').textContent=msg;return false}
function newProject(){
 formDialog('Create project',input('Project name','name','e.g. Semester 1'),'Create project',fd=>{
  const name=fd.get('name').trim();if(!name)return error('Enter a project name.');
  const p={id:uid(),name,subjects:[],records:[]};profile().projects.push(p);projectId=p.id;subjectTab='Theory';page='project';
 });
}
function addSubject(){
 if(!project())return;
 page='add-attendance';render();
}
function stepper(label,name,value,min,max,suffix=''){
 return `<div class="step-field"><label for="step-${name}">${({attended:'Number of classes attended',missed:'Number of classes missed',required:'Required attendance percentage'})[name]||label}</label>
 <div class="stepper"><span class="step-name">${label}</span>
 <button type="button" class="step-button" data-action="step" data-field="${name}" data-delta="-1" aria-label="Decrease ${label}">−</button>
 <div class="step-value"><input id="step-${name}" name="${name}" type="number" min="${min}" max="${max}" value="${value}" required>${suffix?'<span>'+suffix+'</span>':''}</div>
 <button type="button" class="step-button" data-action="step" data-field="${name}" data-delta="1" aria-label="Increase ${label}">+</button></div></div>`;
}
const weekdays=[[1,'Monday'],[2,'Tuesday'],[3,'Wednesday'],[4,'Thursday'],[5,'Friday'],[6,'Saturday'],[0,'Sunday']];
function routineSlots(r){
 if(r?.slots)return r.slots;
 return Object.fromEntries((r?.days||[]).map(d=>[d,r.time||'09:00']));
}
function routineFields(r=null){
 const slots=routineSlots(r),reminder=r?.reminder??60;
 return `<div class="routine-section"><div class="field-title">Weekly schedule for reminders</div>
 <details class="routine-box" open><summary><span class="routine-symbol">◷</span><span><b>Routine</b><small class="reminder-caption">${reminderCaption(reminder)}</small></span><span class="routine-chevron">▾</span></summary>
 <label class="reminder-select">Reminder time<select name="reminder">${[[0,'No reminder'],[15,'15 minutes before'],[30,'30 minutes before'],[60,'1 hour before']].map(([v,l])=>`<option value="${v}" ${v===reminder?'selected':''}>${l}</option>`).join('')}</select></label>
 <div class="routine-rows">${weekdays.filter(([d])=>d!==0||slots[0]).map(([d,label])=>`
 <div class="routine-row"><span>${label}</span>
 <button type="button" class="set-time" data-action="set-time" data-day="${d}" ${slots[d]?'hidden':''}>Set time</button>
 <div class="time-control" ${slots[d]?'':'hidden'}><input type="time" name="slot-${d}" value="${esc(slots[d]||'')}" aria-label="${label} class time">
 <button type="button" class="clear-time" data-action="clear-time" data-day="${d}" aria-label="Remove ${label} time">×</button></div></div>`).join('')}</div>
 <button type="button" class="secondary" data-action="enable-reminders">Enable browser notifications</button>
 <p class="fine">Reminders appear while AttendX is open. Browser notifications depend on permission and browser support.</p></details></div>`;
}
function reminderCaption(minutes){
 return minutes?'Reminder '+(minutes===60?'1 hour':minutes+' minutes')+' before':'No reminder';
}
function readRoutine(fd){
 const slots={};
 for(const [day] of weekdays){const time=fd.get('slot-'+day);if(time&&/^\d{2}:\d{2}$/.test(time))slots[day]=time}
 return Object.keys(slots).length?{slots,reminder:Number(fd.get('reminder'))}:null;
}
function addAttendancePage(){
 return btn(icon('back')+' Back to project','back-project','backlink')+
 heading('PROJECT / SUBJECT','Add subject','Set up a subject and its starting attendance.')+
 `<section class="panel attendance-setup"><form id="attendanceForm">
 <div class="form-section"><div class="category-heading"><div class="field-title">Category</div>
 <button type="button" class="textbtn" data-action="manage-categories">Manage categories</button></div>
 <input type="hidden" name="type" value="${esc(categoriesFor()[0]||'Theory')}">
 <div class="category-options">${categoryChips(categoriesFor()[0]||'Theory')}</div>
 <div class="category-create" hidden><label>Category name<input id="categoryName" maxlength="32" placeholder="e.g. Workshop"></label>
 <div class="actions"><button type="button" class="secondary" data-action="save-category">Add category</button><button type="button" class="textbtn" data-action="cancel-category">Cancel</button></div>
 <div id="categoryError" role="alert"></div></div></div>
 <div class="form-section"><label>Enter subject<input name="name" maxlength="80" placeholder="Subject" required></label></div>
 ${stepper('Attended','attended',0,0,9999)}
 ${stepper('Missed','missed',0,0,9999)}
 ${stepper('Required percentage','required',75,1,100,'%')}
 ${routineFields()}
 <div id="attendanceError" role="alert"></div>
 <button class="primary add-submit" type="submit">${icon('plus')} Add subject</button></form></section>`;
}
function bindAttendance(){
 const form=document.querySelector('#attendanceForm');if(!form)return;
 form.onsubmit=e=>{
  e.preventDefault();const fd=new FormData(form),p=project();if(!p)return;
  const name=fd.get('name').trim(),type=fd.get('type'),attended=Number(fd.get('attended')),missed=Number(fd.get('missed')),required=Number(fd.get('required'));
  const fail=msg=>{document.querySelector('#attendanceError').textContent=msg};
  if(!name||!categoriesFor(p).includes(type)||![attended,missed,required].every(Number.isInteger)||attended<0||missed<0||attended>9999||missed>9999||required<1||required>100)return fail('Enter valid subject details.');
  if(p.subjects.some(s=>s.name.toLowerCase()===name.toLowerCase()))return fail('This subject already exists.');
  const routine=readRoutine(fd);
  p.subjects.push({id:uid(),name,type,attended,missed,required,chapters:[],routine});
  p.subjects[p.subjects.length-1].updated=new Date().toISOString();
  const saved=persist();subjectTab=type;page='project';render();toast(saved?'Attendance added.':'Added for this session only.');
 };
}
function editSubject(id){
 const p=project(),sub=p?.subjects.find(s=>s.id===id);if(!sub)return;
 formDialog('Edit subject',input('Subject name','name','',sub.name)+typeField(sub.type||'Theory')+stepper('Attended','attended',sub.attended||0,0,9999)+stepper('Missed','missed',sub.missed||0,0,9999)+stepper('Required percentage','required',sub.required||75,1,100,'%')+routineFields(sub.routine),'Save subject',fd=>{
  const name=fd.get('name').trim(),type=fd.get('type');
  if(!name||!categoriesFor(p).includes(type))return error('Enter a subject name and type.');
  if(p.subjects.some(s=>s.id!==id&&s.name.toLowerCase()===name.toLowerCase()))return error('This subject already exists.');
  const attended=Number(fd.get('attended')),missed=Number(fd.get('missed')),required=Number(fd.get('required'));
  if(![attended,missed,required].every(Number.isInteger)||attended<0||missed<0||attended>9999||missed>9999||required<1||required>100)return error('Enter valid attendance counts and percentage.');
  sub.name=name;sub.type=type;sub.attended=attended;sub.missed=missed;sub.required=required;subjectTab=type;sub.updated=new Date().toISOString();
  sub.routine=readRoutine(fd);
 },`<button type="button" class="danger" data-action="delete-subject" data-id="${esc(sub.id)}">Delete subject</button>`);
}
function logRecord(id,recordId,subjectId){
 const p=profile().projects.find(p=>p.id===id)||project()||profile().projects.find(p=>p.subjects.length)||profile().projects[0];
 if(!p){newProject();return}
 const r=p.records.find(r=>r.id===recordId);
 if(!p.subjects.length){projectId=p.id;subjectTab='Theory';page='project';render();addSubject();return}
 const projects=profile().projects.filter(x=>x.subjects.length);
 const fields=`<label>Project<select name="project" id="recordProject">${projects.map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>Subject<select name="subject" id="recordSubject">${p.subjects.map(s=>`<option value="${esc(s.id)}" ${s.id===(r?.subject||subjectId)?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
 <label>Date<input type="date" name="date" value="${esc(r?.date|| (page==='calendar'?chosenDate:today))}" max="${today}" required></label>
 <label>Status<select name="status"><option ${r?.status!=='Absent'?'selected':''}>Present</option><option ${r?.status==='Absent'?'selected':''}>Absent</option></select></label>
 <label>Notes (optional)<textarea name="note" maxlength="500" placeholder="Add a note">${esc(r?.note||'')}</textarea></label>`;
 formDialog(r?'Edit attendance':'Log attendance',fields,'Save attendance',fd=>{
  const dest=projects.find(x=>x.id===fd.get('project')),sub=fd.get('subject'),date=fd.get('date'),status=fd.get('status');
  if(!dest||!dest.subjects.some(s=>s.id===sub)||!date||date>today)return error('Choose a valid subject and date.');
  const duplicate=!r&&dest.records.find(x=>x.subject===sub&&x.date===date&&x.status==='Off');
  if(duplicate)return error('Attendance already exists for this subject and date. Edit that record in History.');
  if(r)p.records=p.records.filter(x=>x.id!==r.id);
  dest.records.push({id:r?.id||uid(),subject:sub,date,status,note:fd.get('note').trim()});toast('Attendance saved.');
 },r?`<button type="button" class="secondary" data-action="delete-record" data-project="${esc(p.id)}" data-id="${esc(r.id)}">Delete</button>`:'');
 document.querySelector('#recordProject').onchange=e=>{
  const selected=projects.find(x=>x.id===e.target.value);
  document.querySelector('#recordSubject').innerHTML=selected.subjects.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
 };
}
function showSubjectExport(projectId){
 const projects=profile().projects;
 const selected=projects.find(p=>p.id===projectId);
 const heading=selected?'Choose subject':'Choose project';
 const items=selected?selected.subjects.map(sub=>{
  const s=stats(selected.records.filter(r=>r.subject===sub.id),starting([sub]));
  return `<button type="button" class="export-subject" data-action="export-subject" data-project="${esc(selected.id)}" data-id="${esc(sub.id)}">
  <span><b>${esc(sub.name)}</b><small>${s.present} present · ${s.absent} absent</small></span><span>↓ Excel</span></button>`;
 }):projects.map(p=>`<button type="button" class="export-subject" data-action="export-project" data-id="${esc(p.id)}">
 <span><b>${esc(p.name)}</b><small>${p.subjects.length} subjects</small></span><span>›</span></button>`);
 document.querySelector('#dialogContent').innerHTML=`<div class="dialog-head"><h2>${heading}</h2>
 <button type="button" class="close" data-action="close" aria-label="Close">×</button></div>
 ${selected?`<button type="button" class="secondary" data-action="export-projects">← Projects</button><p>${esc(selected.name)}</p>`:'<p>Export Excel</p>'}
 <div class="export-subject-list">${items.join('')||'<div class="empty">Nothing to export yet.</div>'}</div>`;
 if(!dialog.open)dialog.showModal();
}
function subjectRows(p,sub){
 const entries=[['Project','Subject','Date','Status','Classes','Notes','Attachment name']];
 if(sub.attended)entries.push([p.name,sub.name,'','Present',sub.attended,'Starting total','']);
 if(sub.missed)entries.push([p.name,sub.name,'','Absent',sub.missed,'Starting total','']);
 const records=p.records.filter(r=>r.subject===sub.id).sort((a,b)=>a.date.localeCompare(b.date));
 for(const r of records){
  const n=dateNote(p,sub.id,r.date);
  entries.push([p.name,sub.name,r.date,r.status,r.status==='Off'?0:1,n?.text||r.note||'',n?.attachment?.name||'']);
 }
 for(const n of subjectNotes(p,sub.id)){
  if(!records.some(r=>r.date===n.date))entries.push([p.name,sub.name,n.date,'',0,n.text,n.attachment?.name||'']);
 }
 return entries;
}
const xmlText=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
function zipWorkbookFiles(files){
 const encoder=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
 const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
 const crc32=data=>{let crc=0xffffffff;for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0};
 for(const [name,content] of Object.entries(files)){
  const filename=encoder.encode(name),data=encoder.encode(content),crc=crc32(data);
  const local=Uint8Array.from([...u32(0x04034b50),...u16(20),...u16(0x800),...u16(0),...u16(0),...u16(33),...u32(crc),...u32(data.length),...u32(data.length),...u16(filename.length),...u16(0)]);
  const directory=Uint8Array.from([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x800),...u16(0),...u16(0),...u16(33),...u32(crc),...u32(data.length),...u32(data.length),...u16(filename.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]);
  chunks.push(local,filename,data);central.push(directory,filename);
  offset+=local.length+filename.length+data.length;centralSize+=directory.length+filename.length;
 }
 const count=Object.keys(files).length,end=Uint8Array.from([...u32(0x06054b50),...u16(0),...u16(0),...u16(count),...u16(count),...u32(centralSize),...u32(offset),...u16(0)]);
 const out=new Uint8Array(offset+centralSize+end.length);let pos=0;
 for(const part of [...chunks,...central,end]){out.set(part,pos);pos+=part.length}return out;
}
function subjectWorkbook(p,sub){
 const rows=subjectRows(p,sub),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const sheetName=(sub.name.replace(/[\[\]:*?/\\]/g,'_').replace(/^'+|'+$/g,'').slice(0,31)||'Attendance');
 const sheetRows=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
  const ref=String.fromCharCode(65+j)+(i+1),style=i===0?' s="1"':'';
  return typeof value==='number'?'<c r="'+ref+'"'+style+'><v>'+value+'</v></c>':
   '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+xmlText(value)+'</t></is></c>';
 }).join('')+'</row>').join('');
 const files={
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="'+xmlText(sheetName)+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
  'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF174D38"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="2" width="22" customWidth="1"/><col min="3" max="5" width="15" customWidth="1"/><col min="6" max="7" width="32" customWidth="1"/></cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:G'+rows.length+'"/></worksheet>'
 };
 return zipWorkbookFiles(files);
}
function downloadSubjectExcel(projectId,subjectId){
 const p=profile().projects.find(p=>p.id===projectId),sub=p?.subjects.find(s=>s.id===subjectId);if(!sub)return;
 const bytes=subjectWorkbook(p,sub);
 const name=sub.name.replace(/[\\/:*?"<>|]/g,'_').trim()||'subject';
 if(window.AttendXFiles){let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 window.AttendXFiles.saveExcel(name+'-attendance.xlsx',btoa(binary));return}
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');
 a.href=url;a.download=name+'-attendance.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action;
 if(a.startsWith('go-')){page=a.slice(3);render();return}
 if(a==='close'){dialog.close();if(page==='add-attendance')refreshCategoryPicker();return}
 if(a==='profile-menu'){toggleProfileMenu(b);return}
 if(a==='toggle-theme')return toggleTheme();
 if(a==='export-backup')return exportBackup();
 if(a==='restore-backup')return showRestore();
 if(a==='logout'){closeProfileMenu();email='';write('attendly-current-v1','');try{localStorage.removeItem('attendly-student-email-v1')}catch{}page='login';render();return}
 if(a==='delete-subject'){
  const p=project(),sub=p?.subjects.find(s=>s.id===b.dataset.id);if(!p||!sub)return;
  if(!confirm(`Delete “${sub.name}” and all its attendance records and routine? This cannot be undone.`))return;
  const removed=(p.notes||[]).filter(n=>n.subject===sub.id);
  p.notes=(p.notes||[]).filter(n=>n.subject!==sub.id);
  p.subjects=p.subjects.filter(s=>s.id!==sub.id);
  p.records=p.records.filter(r=>r.subject!==sub.id);
  subjectId='';page='project';const saved=persist();if(saved)discardEvidence(removed);
  if(dialog.open)dialog.close();render();toast(saved?'Subject deleted.':'Subject removed for this session only.');return;
 }
 if(a==='delete-project'){
  const p=project();if(!p)return;
  if(!confirm(`Delete “${p.name}” and all its subjects, chapters, topics and attendance records? This cannot be undone.`))return;
  const removed=p.notes||[];
  profile().projects=profile().projects.filter(x=>x.id!==p.id);
  projectId='';page='dashboard';filter='all';
  const saved=persist();if(saved)discardEvidence(removed);render();toast(saved?'Project deleted.':'Project removed for this session only.');return;
 }
 if(a==='set-time'||a==='clear-time'){
  const row=b.closest('.routine-row'),input=row.querySelector('input'),set=row.querySelector('.set-time'),control=row.querySelector('.time-control');
  if(a==='clear-time'){input.value='';control.hidden=true;set.hidden=false;return}
  set.hidden=true;control.hidden=false;input.focus();
  try{if(input.showPicker)input.showPicker()}catch{} return
 }
 if(a==='enable-reminders'){
  if(!('Notification' in window)){toast('Browser notifications are unavailable. In-app reminders still work.');return}
  Notification.requestPermission().then(permission=>toast(permission==='granted'?'Browser notifications enabled.':'In-app reminders remain available.')).catch(()=>toast('In-app reminders remain available.'));
  return
 }
 if(a==='subject-tab'){subjectTab=b.dataset.type;render();return}
 if(a==='subject-overview'){subjectId=b.dataset.id;subjectMonth=new Date((today>='2027-01-01'&&today<='2027-07-31'?today:'2027-01-01')+'T12:00:00');page='subject-overview';render();return}
 if(a==='subject-prev'||a==='subject-next'){subjectMonth=new Date(subjectMonth.getFullYear(),subjectMonth.getMonth()+(a==='subject-next'?1:-1),1);render();return}
 if(a==='subject-day')return editDay(b.dataset.date);
 if(a==='download-evidence')return downloadEvidence(b.dataset.id,b.dataset.name);
 if(a==='day-step'){
  const input=b.closest('.day-step').querySelector('input');
  input.value=Math.max(0,Math.min(100,(Number(input.value)||0)+Number(b.dataset.delta)));return
 }
 if(a==='toggle-today-off')return toggleTodayOff(b.dataset.id);
 if(a==='quick')return quickAdjust(b.dataset.id,b.dataset.field,Number(b.dataset.delta));
 if(a==='back-project'){page='project';render();return}
 if(a==='manage-categories'){manageCategories();return}
 if(a==='delete-category'){
  const p=project(),name=b.dataset.category;if(!p)return;
  const cats=categoriesFor(p);if(cats.length<=1)return toast('Keep at least one category.');
  const affected=p.subjects.filter(s=>(s.type||'Theory')===name);
  const dest=document.querySelector('#move-category-'+b.dataset.index)?.value;
  if(affected.length&&(!dest||dest===name||!cats.includes(dest)))return toast('Choose a category for the subjects first.');
  if(!confirm(affected.length?`Delete “${name}” and move ${affected.length} subject(s) to “${dest}”?`:`Delete category “${name}”?`))return;
  affected.forEach(s=>s.type=dest);
  p.categoryList=cats.filter(c=>c!==name);
  if(subjectTab===name)subjectTab=dest||p.categoryList[0];
  persist();manageCategories();toast('Category deleted.');return
 }
 if(a==='show-category'){
  const box=document.querySelector('.category-create');box.hidden=false;document.querySelector('#categoryName').focus();return
 }
 if(a==='cancel-category'){
  document.querySelector('.category-create').hidden=true;document.querySelector('#categoryName').value='';document.querySelector('#categoryError').textContent='';return
 }
 if(a==='save-category'){
  const p=project(),input=document.querySelector('#categoryName'),name=input.value.trim().replace(/\s+/g,' '),err=document.querySelector('#categoryError');
  if(!p||!name){err.textContent='Enter a category name.';return}
  if([...categoriesFor(p),'Electives'].some(t=>t.toLowerCase()===name.toLowerCase())){err.textContent='This category already exists.';return}
  p.categoryList=[...categoriesFor(p),name];persist();
  const form=document.querySelector('#attendanceForm');form.elements.type.value=name;
  form.querySelector('.category-options').innerHTML=categoryChips(name);
  document.querySelector('.category-create').hidden=true;input.value='';err.textContent='';toast('Category added.');return
 }
 if(a==='choose-type'){
  const form=document.querySelector('#attendanceForm');form.elements.type.value=b.dataset.type;
  form.querySelectorAll('.category-chip').forEach(x=>{const on=x===b;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',String(on))});return
 }
 if(a==='step'){
  const field=document.querySelector('#step-'+b.dataset.field);if(!field)return;
  field.value=Math.max(Number(field.min),Math.min(Number(field.max),(Number(field.value)||0)+Number(b.dataset.delta)));return
 }
 if(a==='new-project')return newProject();
 if(a==='open-project'){projectId=b.dataset.id;subjectTab='Theory';page='project';render();return}
 if(a==='new-subject')return addSubject();
 if(a==='edit-subject')return editSubject(b.dataset.id);
 if(a==='new-record')return logRecord(projectId,null,b.dataset.subject);
 if(a==='edit-record')return logRecord(b.dataset.project,b.dataset.id);
 if(a==='delete-record'){
  if(!confirm('Delete this attendance record?'))return;
  const p=profile().projects.find(x=>x.id===b.dataset.project);if(p)p.records=p.records.filter(r=>r.id!==b.dataset.id);
  persist();dialog.close();render();toast('Record deleted.');return;
 }
 if(a==='new-chapter'){
  const sub=project()?.subjects.find(s=>s.id===b.dataset.id);if(!sub)return;
  return formDialog('Add chapter',input('Chapter name','name','Chapter 1'),'Add chapter',fd=>{const name=fd.get('name').trim();if(!name)return error('Enter a name.');sub.chapters.push({id:uid(),name,topics:[]})});
 }
 if(a==='new-topic'){
  const ch=project()?.subjects.find(s=>s.id===b.dataset.subject)?.chapters.find(c=>c.id===b.dataset.id);if(!ch)return;
  return formDialog('Add topic',input('Topic name','name','Topic name'),'Add topic',fd=>{const name=fd.get('name').trim();if(!name)return error('Enter a name.');ch.topics.push(name)});
 }
 if(a==='pick-day'){chosenDate=b.dataset.date;render();return}
 if(a==='academic-day'){chosenDate=b.dataset.date;month=new Date(chosenDate+'T12:00:00');render();return}
 if(a==='prev-month'||a==='next-month'){
  const next=new Date(month.getFullYear(),month.getMonth()+(a==='next-month'?1:-1),1);
  if(key(next)<'2027-01-01'||key(next)>'2027-07-01')return;
  month=next;chosenDate=key(next);render();return
 }
 if(a==='remove-routine-image'){
  const current=profile(),old=current.routineImage;if(!old||!confirm('Remove the class routine image?'))return;
  delete current.routineImage;persist();attachmentOp('readwrite',old.id).catch(()=>{});render();return;
 }
 if(a==='schedule-subject')return scheduleSubject();
 if(a==='edit-timetable')return editTimetable(b.dataset.project,b.dataset.id);
 if(a==='export'||a==='export-projects')return showSubjectExport();
 if(a==='export-project')return showSubjectExport(b.dataset.id);
 if(a==='export-subject')return downloadSubjectExcel(b.dataset.project,b.dataset.id);
});
render();

// Weekly reminders run while the tracker is open.
function checkRoutines(){
 if(!email)return;
 const now=new Date(),seen=read('attendly-reminder-seen-v1',{});
 for(const p of profile().projects)for(const sub of p.subjects){
  const r=sub.routine,time=routineSlots(r)[now.getDay()];
  if(!r?.reminder||!time||!/^\d{2}:\d{2}$/.test(time))continue;
  const [h,m]=time.split(':').map(Number),start=new Date(now.getFullYear(),now.getMonth(),now.getDate(),h,m);
  const until=(start-now)/60000,token=[email,p.id,sub.id,key(now)].join('|');
  if(until<=r.reminder&&until>0&&!seen[token]){
   seen[token]=true;write('attendly-reminder-seen-v1',seen);
   const message=sub.name+' starts at '+time+' · '+p.name;
   toast(message);
   if('Notification' in window&&Notification.permission==='granted'){
    try{
     if(navigator.serviceWorker)navigator.serviceWorker.ready.then(reg=>reg.showNotification('AttendX reminder',{body:message,icon:'icon-192.png'})).catch(()=>{});
     else new Notification('AttendX reminder',{body:message});
    }catch{}
   }
  }
 }
}
setInterval(checkRoutines,30000);

document.addEventListener('change',e=>{
 if(e.target.name==='reminder'){
  const caption=e.target.closest('.routine-box')?.querySelector('.reminder-caption');
  if(caption)caption.textContent=reminderCaption(Number(e.target.value));
 }
});

document.addEventListener('change',e=>{
 if(e.target.name==='cameraEvidence'||e.target.name==='evidence'){
  const form=e.target.closest('form'),preview=form?.querySelector('.camera-preview');
  if(e.target.files[0]){
   const other=form?.querySelector(e.target.name==='cameraEvidence'?'[name="evidence"]':'[name="cameraEvidence"]');
   if(other)other.value='';
  }
  if(preview)preview.textContent=e.target.name==='cameraEvidence'&&e.target.files[0]?'Photo selected: '+e.target.files[0].name:'';
 }
});

document.addEventListener('keydown',e=>{
 if(e.target.id==='categoryName'&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-action="save-category"]').click()}
});

dialog.addEventListener('close',()=>{if(page==='add-attendance')refreshCategoryPicker()});

document.addEventListener('click',e=>{
 if(!e.target.closest('#profileMenu')&&!e.target.closest('[data-action="profile-menu"]'))closeProfileMenu();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeProfileMenu()});

document.addEventListener('change',e=>{if(e.target.id==='routineUpload')saveRoutineImage(e.target.files[0])});

function blobBase64(blob){
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob)});
}
async function exportBackup(){
 closeProfileMenu();
 try{
  const data=JSON.parse(JSON.stringify(profile())),refs=[data.routineImage,...data.projects.flatMap(p=>[...(p.notes||[]).map(n=>n.attachment)])].filter(Boolean);
  const files={};
  for(const ref of refs){
   if(files[ref.id])continue;
   const blob=await attachmentOp('readonly',ref.id);
   if(!blob)throw Error('An attachment is missing. Backup was not created.');
   files[ref.id]={type:blob.type||'application/octet-stream',base64:await blobBase64(blob)};
  }
  const json=JSON.stringify({format:'AttendX-backup',version:1,profile:data,files});
  if(window.AttendXFiles){await blobBase64(new Blob([json],{type:'application/json'})).then(b=>window.AttendXFiles.saveExcel('AttendX-backup.json',b));return}
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='AttendX-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }catch(e){toast(e.message||'Could not create backup.')}
}
function showRestore(){
 closeProfileMenu();
 document.querySelector('#dialogContent').innerHTML=`<div class="dialog-head"><h2>Restore backup</h2><button class="close" data-action="close">×</button></div>
 <p>Choose an AttendX backup file. Existing projects with matching IDs will be kept.</p>
 <label>Backup file<input type="file" id="restoreFile" accept=".json,application/json"></label>`;
 dialog.showModal();
 document.querySelector('#restoreFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const backup=JSON.parse(await file.text());
   if(backup.format!=='AttendX-backup'||backup.version!==1||!Array.isArray(backup.profile?.projects))throw Error('Choose a valid AttendX backup.');
   const incoming=backup.profile.projects.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.subjects)&&Array.isArray(p.records)&&!profile().projects.some(x=>x.id===p.id));
   if(!incoming.length){toast('No new projects to restore.');return}
   if(!confirm('Restore '+incoming.length+' project(s) to this profile?'))return;
   const mapping=new Map();
   const refs=[...(backup.profile.routineImage&&!profile().routineImage?[backup.profile.routineImage]:[]),...incoming.flatMap(p=>(p.notes||[]).map(n=>n.attachment))].filter(Boolean);
   for(const ref of refs){
    if(mapping.has(ref.id)){ref.id=mapping.get(ref.id);continue}
    const original=ref.id,entry=backup.files?.[original];if(!entry||typeof entry.base64!=='string')throw Error('Backup attachment is missing.');
    const binary=atob(entry.base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),id=uid();
    await attachmentOp('readwrite',id,new Blob([bytes],{type:entry.type||'application/octet-stream'}));
    mapping.set(original,id);ref.id=id;
   }
   const current=profile();current.projects.push(...incoming);
   if(!current.routineImage&&backup.profile.routineImage)current.routineImage=backup.profile.routineImage;
   if(!persist())throw Error('Could not save restored projects.');
   dialog.close();render();toast('Backup restored.');
  }catch(err){toast(err.message||'Could not restore backup.')}
 };
}
