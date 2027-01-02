(function(){
  if(!window.SWIT_AUTO_ALLOCATION) return;
  var orig = window.SWIT_AUTO_ALLOCATION.generate;
  function normDay(d){ return String(d||"").trim().toLowerCase(); }
  function normTime(t){ return String(t||"").trim(); }
  window.SWIT_AUTO_ALLOCATION.generate = function(){
    var result = orig();
    try{
      var locks = window.SWIT_ADMIN_CONSTRAINTS ? window.SWIT_ADMIN_CONSTRAINTS.getAll() : [];
      locks = (locks||[]).filter(function(c){ return c && c.enabled!==false && c.day && (c.time||c.periodNumber!=null); });
      if(!locks.length) return result;
      var placements = result.placements || [];
      var byAlloc = {};
      placements.forEach(function(p){ (byAlloc[p.allocationId]=byAlloc[p.allocationId]||[]).push(p); });
      locks.forEach(function(lock){
        var list = byAlloc[lock.allocationId];
        if(!list || !list.length) return;
        var target = list.find(function(p){ return normDay(p.day)===normDay(lock.day) && (String(p.periodNumber)===String(lock.periodNumber) || normTime(p.time)===normTime(lock.time)); });
        if(target) return;
        var victim = list[0];
        var occupant = placements.find(function(p){ return p!==victim && normDay(p.day)===normDay(lock.day) && (String(p.periodNumber)===String(lock.periodNumber) || normTime(p.time)===normTime(lock.time)) && (p.teacherId===victim.teacherId || p.classId===victim.classId); });
        if(occupant){
          var td=occupant.day, tt=occupant.time, tp=occupant.periodNumber;
          occupant.day=victim.day; occupant.time=victim.time; occupant.periodNumber=victim.periodNumber;
          victim.day=td; victim.time=tt; victim.periodNumber=tp;
        } else {
          victim.day=lock.day; victim.time=lock.time||victim.time; if(lock.periodNumber!=null) victim.periodNumber=lock.periodNumber;
        }
        victim.adminLocked = true;
      });
      result.placements = placements;
      try{ localStorage.setItem("switAutomaticAllocation", JSON.stringify(result)); }catch(e){}
    }catch(e){ console.error("AdminLockEnforcer:", e); }
    return result;
  };
  window.SWIT_AUTO_ALLOCATION.run = window.SWIT_AUTO_ALLOCATION.generate;
  console.log("SWIT Admin Lock Enforcer loaded - Admin lock now wins.");
})();
