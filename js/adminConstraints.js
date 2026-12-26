(function(){
  var KEY="switAdminLocks";
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY)||"[]"); }catch(e){ return []; } }
  function save(l){ localStorage.setItem(KEY, JSON.stringify(l)); render(); }
  window.SWIT_ADMIN_CONSTRAINTS = {
    getAll: function(){ return load(); },
    add: function(l){ var a=load(); a.push(l); save(a); },
    remove: function(i){ var a=load(); a.splice(i,1); save(a); },
    clear: function(){ save([]); }
  };
  function getAllocations(){
    var out=[];
    try{
      ["switSubjectAllocations","subjectAllocations","switAllocations","allocations","switAllocation"].forEach(function(k){
        try{ var v=JSON.parse(localStorage.getItem(k)||"null"); if(Array.isArray(v)) out=out.concat(v); }catch(e){}
      });
      for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if(k && k.toLowerCase().indexOf("alloc")!==-1){ try{ var v=JSON.parse(localStorage.getItem(k)||"null"); if(Array.isArray(v)) out=out.concat(v); }catch(e){} } }
    }catch(e){}
    return out;
  }
  function render(){
    var list=document.getElementById("adminLockList"); if(!list) return;
    var locks=load(); var allocs=getAllocations();
    list.innerHTML = locks.length ? "" : "<p style='opacity:.7'>No admin locks yet.</p>";
    locks.forEach(function(l,i){
      var a=allocs.find(function(x){ return String(x.id||x.allocationId)===String(l.allocationId); });
      var label=a ? ((a.subjectName||a.subject||"")+" - "+(a.teacherName||a.teacher||"")+" - "+(a.className||a.class||"")) : ("Allocation: "+l.allocationId);
      var d=document.createElement("div"); d.style.cssText="display:flex;justify-content:space-between;gap:8px;padding:8px;border:1px solid #ddd;border-radius:8px;margin:4px 0;background:#f6fff6";
      d.innerHTML="<span><b>"+label+"</b><br>"+l.day+" | Period "+l.periodNumber+" | "+(l.time||"")+"</span>";
      var b=document.createElement("button"); b.type="button"; b.textContent="DELETE"; b.onclick=function(){ window.SWIT_ADMIN_CONSTRAINTS.remove(i); };
      d.appendChild(b); list.appendChild(d);
    });
    var sel=document.getElementById("adminLockAllocation");
    if(sel && sel.options.length===0){
      if(!allocs.length){ var o=document.createElement("option"); o.value=""; o.textContent="No allocations found - create Allocation first"; sel.appendChild(o); }
      else allocs.forEach(function(a){ var o=document.createElement("option"); o.value=a.id||a.allocationId; o.textContent=(a.subjectName||a.subject||"Subject")+" | "+(a.teacherName||a.teacher||"Teacher")+" | "+(a.className||a.class||"Class")+" | "+o.value; sel.appendChild(o); });
    }
  }
  function doSave(){
    var sel=document.getElementById("adminLockAllocation");
    var alloc=sel ? sel.value : "";
    var msg=document.getElementById("adminLockMsg");
    if(!alloc){ console.log("Select an allocation first"); if(msg) msg.textContent="Select an allocation first."; return; }
    var obj={ allocationId: alloc, day: document.getElementById("adminLockDay").value, periodNumber: parseInt(document.getElementById("adminLockPeriod").value||"1"), time: document.getElementById("adminLockTime").value, enabled: true };
    window.SWIT_ADMIN_CONSTRAINTS.add(obj);
    if(msg){ msg.style.color="green"; msg.textContent="Lock saved! Now Run Automatic Allocation."; }
    console.log("Lock saved! "+obj.day+" Period "+obj.periodNumber);
  }
  function init(){
    var panel=document.getElementById("administratorControlPanel"); if(!panel || document.getElementById("adminLockBox")) return;
    var box=document.createElement("div"); box.id="adminLockBox"; box.style.cssText="margin-top:20px;padding:16px;border:2px solid #111;border-radius:12px;background:#fff";
    box.innerHTML='<h3 style="margin:0 0 10px">🔒 Admin Lock - Force Allocation to Day / Period</h3><p style="opacity:.7;margin:0 0 10px">Lock wins over Automatic Allocation. Set lock BEFORE you Run Automatic Allocation.</p><label>Allocation</label><select id="adminLockAllocation" style="width:100%;padding:10px;margin:4px 0 10px"></select><div style="display:flex;gap:8px"><select id="adminLockDay" style="flex:1;padding:10px"><option>Monday</option><option>Tuesday</option><option>Wednesday</option><option>Thursday</option><option>Friday</option></select><input id="adminLockPeriod" type="number" min="1" max="12" value="1" style="flex:1;padding:10px"><input id="adminLockTime" placeholder="Time e.g 08:00" style="flex:1;padding:10px"></div><button id="adminLockSave" type="button" style="width:100%;padding:12px;margin-top:10px;font-weight:700;background:#111;color:#fff">SAVE ADMIN LOCK</button><div id="adminLockList" style="margin-top:14px"></div><p id="adminLockMsg" style="color:green;font-weight:700"></p>';
    panel.appendChild(box);
    var btn=document.getElementById("adminLockSave");
    btn.addEventListener("click", doSave);
    btn.onclick=doSave;
    render();
  }
  document.addEventListener("DOMContentLoaded", init);
  setTimeout(init, 800);
  setTimeout(init, 2000);
})();
