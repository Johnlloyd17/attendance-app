const $=s=>document.querySelector(s);
const DAY="2026-12-17";
const FLAGS=[{id:"F1",emp:"E006",text:"New phone waiting for approval",sev:"warn"},{id:"F2",emp:"E004",text:"Scanned at 11:47 PM yesterday, outside shift hours",sev:"bad"},{id:"F3",emp:"E009",text:"Selfie pose did not match twice",sev:"bad"},{id:"F4",emp:"E002",text:"Same phone used by two employees",sev:"bad"}];
let filter="All",reviewed=Store.get("oras_rev",{}),who="E001";
const flagged=new Set(FLAGS.map(f=>f.emp));
function derivedFlags(){return Scans.all().filter(s=>["far","newphone","wrong"].includes(s.outcome)).slice(0,5).map((s,i)=>({id:"L"+s.time,emp:s.emp,text:s.outcome==="far"?`Scanned ${s.km||"?"} km from the office, not recorded`:s.outcome==="newphone"?"New phone tried to scan":"Wrong PIN at the kiosk",sev:s.outcome==="far"?"bad":"warn"}))}
function today(){return EMP.map(e=>{const r=dtr(e.id,DAY,DAY)[0]||{status:"Absent"};return{e,r}})}
function renderToday(){const rows=today();const c=s=>rows.filter(x=>x.r.status===s).length;
  $("#n-pre").textContent=c("Present");$("#n-late").textContent=c("Late");$("#n-abs").textContent=c("Absent");$("#n-lv").textContent=c("On leave");
  const fl=[...derivedFlags(),...FLAGS];
  $("#flags").innerHTML=fl.map(f=>`<li class="${reviewed[f.id]?"done":""}"><div><b>${esc(emp(f.emp)?.name||"Unknown ID")}</b> <span class="chip ${f.sev}">${f.sev==="bad"?"Check":"Review"}</span></div><button class="btn s sm" data-rv="${esc(f.id)}">${reviewed[f.id]?"Reviewed":"Mark reviewed"}</button><small>${esc(f.text)}</small></li>`).join("");
  const sc=Scans.all().slice(0,6);$("#live").innerHTML=sc.length?sc.map(s=>`<li><span>${esc(s.name)}</span><span>${fmtS(new Date(s.time))}</span><small>${({in:"Time in",out:"Time out",far:"Too far",expired:"Old QR",newphone:"New phone",wrong:"Wrong PIN"})[s.outcome]||""} via ${s.via}</small></li>`).join(""):'<li><small>No live scans yet. Use the kiosk or phone prototype.</small></li>';
  const F=["All","Present","Late","Absent","On leave","Flagged"];
  $("#chips").innerHTML=F.map(f=>`<button data-f="${f}" aria-pressed="${f===filter}">${f}</button>`).join("");
  const list=rows.filter(x=>filter==="All"||(filter==="Flagged"?flagged.has(x.e.id):x.r.status===filter));
  $("#rows").innerHTML=list.length?list.map(({e,r})=>`<tr><td><b>${esc(e.name)}</b>${flagged.has(e.id)?'<span class="fl">Flagged</span>':""}</td><td class="hm">${e.dept}</td><td>${fmt(r.in)}</td><td class="hm">${fmt(r.out)}</td><td>${stChip(r.status)}</td></tr>`).join(""):'<tr><td colspan="5" class="empty">No one matches.</td></tr>'}
function renderAppr(){const a=Req.all().slice().sort((x,y)=>(x.status==="Pending"?0:1)-(y.status==="Pending"?0:1));
  $("#badge").textContent=a.filter(r=>r.status==="Pending").length;$("#badge").hidden=!a.some(r=>r.status==="Pending");
  $("#appr").innerHTML=a.map(r=>`<li><span class="chip mut">${r.type==="Phone"?"New phone":r.type}</span><div><b>${esc(emp(r.emp)?.name||r.emp)}</b><small>${esc(r.detail)}</small></div>${r.status==="Pending"?`<div class="btns"><button class="btn s sm" data-rej="${r.id}">Reject</button><button class="btn p sm" data-ok="${r.id}">Approve</button></div>`:`<span class="chip ${r.status==="Approved"?"ok":"bad"}">${r.status}</span>`}</li>`).join("")||'<li class="empty">Nothing to approve.</li>'}
const per=()=>$("#per").value.split("|");
function renderDtr(){const[f,t]=per();
  $("#sum").innerHTML=EMP.map(e=>{const x=totals(dtr(e.id,f,t));return`<tr data-w="${e.id}" class="${e.id===who?"sel":""}"><td><b>${esc(e.name)}</b></td><td class="n">${x.present}</td><td class="n">${x.late}</td><td class="n">${x.ut}</td><td class="n">${x.ot}</td><td class="n">${x.abs}</td><td class="n hm">${x.leave}</td><td class="n hm">${x.hol}</td><td class="n hm">${x.holwork}</td></tr>`}).join("");
  $("#who").innerHTML=EMP.map(e=>`<option value="${e.id}" ${e.id===who?"selected":""}>${esc(e.name)}</option>`).join("");$("#dh").textContent="Daily record: "+emp(who).name;
  $("#day").innerHTML=dtr(who,f,t).map(r=>`<tr><td>${dayName(r.date)}${r.holiday?` <span class="chip mut">${r.holiday.name}</span>`:""}</td><td>${r.old?`<s>${fmt(r.old.in)}</s> `:""}${fmt(r.in)}</td><td>${r.old?`<s>${fmt(r.old.out)}</s> `:""}${fmt(r.out)}</td><td class="n">${r.late||"-"}</td><td class="n">${r.ut||"-"}</td><td class="n">${r.ot||"-"}</td><td>${stChip(r.status)}${r.corrected?' <span class="chip mut">Corrected</span>':""}</td></tr>`).join("")}
function exportCsv(){const[f,t]=per();const q=v=>`"${String(v).replace(/"/g,'""')}"`;
  const lines=[["Employee ID","Employee","Department","Date","Status","Time in","Time out","Old time in","Old time out","Late (min)","Undertime (min)","OT (hours)","Holiday"].map(q).join(",")];
  EMP.forEach(e=>dtr(e.id,f,t).forEach(r=>lines.push([e.id,e.name,e.dept,r.date,r.status,r.in!=null?fmt(r.in):"",r.out!=null?fmt(r.out):"",r.old?fmt(r.old.in):"",r.old?fmt(r.old.out):"",r.late,r.ut,r.ot,r.holiday?r.holiday.name:""].map(q).join(","))));
  const b=new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=`DTR_${f}_to_${t}.csv`;a.click();URL.revokeObjectURL(a.href);toast("DTR exported. Open the CSV in Excel.")}
function show(v){["today","appr","dtr"].forEach(n=>$("#v-"+n).hidden=n!==v);document.querySelectorAll("#menu>button").forEach(b=>b.dataset.v===v?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));if(v==="today")renderToday();if(v==="appr")renderAppr();if(v==="dtr")renderDtr()}
$("#menu").onclick=e=>{const b=e.target.closest("button");if(b)show(b.dataset.v)};
$("#chips").onclick=e=>{const b=e.target.closest("button");if(b){filter=b.dataset.f;renderToday()}};
$("#flags").onclick=e=>{const b=e.target.closest("[data-rv]");if(b){reviewed[b.dataset.rv]=!reviewed[b.dataset.rv];Store.set("oras_rev",reviewed);renderToday()}};
$("#appr").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.ok){Req.set(b.dataset.ok,"Approved");toast("Approved.")}if(b.dataset.rej){Req.set(b.dataset.rej,"Rejected");toast("Rejected.")}renderAppr()};
$("#per").onchange=renderDtr;$("#who").onchange=e=>{who=e.target.value;renderDtr()};
$("#sum").onclick=e=>{const r=e.target.closest("tr");if(r){who=r.dataset.w;renderDtr()}};
$("#xl").onclick=exportCsv;
window.addEventListener("storage",()=>{renderAppr();renderToday()});document.addEventListener("visibilitychange",()=>{if(!document.hidden){renderAppr();renderToday()}});
renderAppr();renderToday();
