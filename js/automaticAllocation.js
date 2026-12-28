/* =========================================================
   SWIT — AUTOMATIC ALLOCATION ENGINE
   Universal Timetable Machine

   Responsibility:
   Convert active subject allocations into proposed
   timetable placements using available periods supplied
   by the SWIT Time Engine.

   This engine does NOT:
   - modify School Configuration
   - modify Time Engine
   - modify Teacher records
   - modify Class records
   - modify Subject records
   - modify Subject Allocation records
   - perform final conflict validation

   Architecture:

   SCHOOL CONFIG
        ↓
   TIME ENGINE
        ↓
   AVAILABLE PERIODS
        ↓
   AUTOMATIC ALLOCATION
        ↑
   ACTIVE ALLOCATIONS
        ↓
   PROPOSED TIMETABLE
        ↓
   CONFLICT DETECTION
   ========================================================= */

(function () {
  "use strict";

  const AUTOMATIC_ALLOCATION_KEY =
    "switAutomaticAllocationResult";

  let proposedTimetable = [];
  let lastResult = null;


  /* =========================================================
     UTILITIES
     ========================================================= */

  function generatePlacementId() {
    return (
      "P" +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 7)
    ).toUpperCase();
  }


  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }


  function getActiveAllocations() {
    if (
      !window.SWIT_ALLOCATIONS ||
      typeof window.SWIT_ALLOCATIONS.getAll !== "function"
    ) {
      return [];
    }

    return window.SWIT_ALLOCATIONS
      .getAll()
      .filter(function (allocation) {
        return allocation &&
          allocation.status === "active";
      });
  }


  function getDays() {
    return [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday"
    ];
  }


  function getAvailablePeriods(dayName) {
    if (
      !window.SWIT_TIME ||
      typeof window.SWIT_TIME.getAvailablePeriods !==
        "function"
    ) {
      return [];
    }

    const periods =
      window.SWIT_TIME.getAvailablePeriods(dayName);

    return Array.isArray(periods)
      ? periods
      : [];
  }


  /* =========================================================
     PERIOD IDENTITY
     ========================================================= */

  function getPeriodKey(dayName, period, index) {
    const start =
      period.startTime ||
      period.start ||
      period.from ||
      "";

    const end =
      period.endTime ||
      period.end ||
      period.to ||
      "";

    const periodNumber =
      period.periodNumber ||
      period.period ||
      period.number ||
      index + 1;

    return [
      dayName,
      periodNumber,
      start,
      end
    ].join("|");
  }


  /* =========================================================
     NORMALIZE AVAILABLE PERIOD
     ========================================================= */

  function normalizePeriod(
    dayName,
    period,
    index
  ) {
    if (!period || typeof period !== "object") {
      return null;
    }

    const startTime =
      period.startTime ||
      period.start ||
      period.from ||
      "";

    const endTime =
      period.endTime ||
      period.end ||
      period.to ||
      "";

    const periodNumber =
      Number(
        period.periodNumber ||
        period.period ||
        period.number ||
        index + 1
      );

    return {
      day: dayName,

      periodNumber:
        Number.isInteger(periodNumber)
          ? periodNumber
          : index + 1,

      startTime:
        startTime,

      endTime:
        endTime,

      source:
        clone(period)
    };
  }


  /* =========================================================
     BUILD AVAILABLE SLOT LIST
     ========================================================= */

  function buildAvailableSlots() {
    const slots = [];

    getDays().forEach(function (dayName) {
      const periods =
        getAvailablePeriods(dayName);

      periods.forEach(function (period, index) {
        const normalized =
          normalizePeriod(
            dayName,
            period,
            index
          );

        if (normalized) {
          slots.push(normalized);
        }
      });
    });

    return slots;
  }


  /* =========================================================
     OCCUPANCY CHECKS
     ========================================================= */

  function hasTeacherConflict(
    placements,
    teacherId,
    slotKey
  ) {
    return placements.some(
      function (placement) {
        return (
          placement.slotKey === slotKey &&
          placement.teacherId === teacherId
        );
      }
    );
  }


  function hasClassConflict(
    placements,
    classId,
    slotKey
  ) {
    return placements.some(
      function (placement) {
        return (
          placement.slotKey === slotKey &&
          placement.classId === classId
        );
      }
    );
  }


  function hasAllocationConflict(
    placements,
    allocationId,
    slotKey
  ) {
    return placements.some(
      function (placement) {
        return (
          placement.slotKey === slotKey &&
          placement.allocationId === allocationId
        );
      }
    );
  }


  /* =========================================================
     SUBJECT DISTRIBUTION
     ========================================================= */

  function countAllocationDays(
    placements,
    allocationId,
    dayName
  ) {
    return placements.filter(
      function (placement) {
        return (
          placement.allocationId === allocationId &&
          placement.day === dayName
        );
      }
    ).length;
  }


  function countClassDayLoad(
    placements,
    classId,
    dayName
  ) {
    return placements.filter(
      function (placement) {
        return (
          placement.classId === classId &&
          placement.day === dayName
        );
      }
    ).length;
  }


  function countTeacherDayLoad(
    placements,
    teacherId,
    dayName
  ) {
    return placements.filter(
      function (placement) {
        return (
          placement.teacherId === teacherId &&
          placement.day === dayName
        );
      }
    ).length;
  }


  /* =========================================================
     SLOT SELECTION
     ========================================================= */

  function scoreSlot(
    placementList,
    allocation,
    slot
  ) {
    const slotKey =
      getPeriodKey(
        slot.day,
        slot.source,
        slot.periodNumber - 1
      );

    if (
      hasTeacherConflict(
        placementList,
        allocation.teacherId,
        slotKey
      )
    ) {
      return -Infinity;
    }

    if (
      hasClassConflict(
        placementList,
        allocation.classId,
        slotKey
      )
    ) {
      return -Infinity;
    }

    if (
      hasAllocationConflict(
        placementList,
        allocation.id,
        slotKey
      )
    ) {
      return -Infinity;
    }

    for (var i = 0; i < placementList.length; i++) {
      var pl = placementList[i];
      if (pl && (pl.allocationId === allocation.id) && pl.periodNumber === slot.periodNumber) {
        return -Infinity;
      }
    }
    let score = 1000;

    /*
      Prefer spreading the same subject across
      different days.
    */
    score -=
      countAllocationDays(
        placementList,
        allocation.id,
        slot.day
      ) * 100;

    /*
      Prefer balanced class workload.
    */
    score -=
      countClassDayLoad(
        placementList,
        allocation.classId,
        slot.day
      ) * 10;

    /*
      Prefer balanced teacher workload.
    */
    score -=
      countTeacherDayLoad(
        placementList,
        allocation.teacherId,
        slot.day
      ) * 5;

    /*
      FIX: Spread across period position too, not only day.
      Same subject must not keep landing on same period number.
    */
    var samePeriodForAllocation = 0;
    var samePeriodForClass = 0;
    for (var i = 0; i < placementList.length; i++) {
      var pl = placementList[i];
      if (pl && pl.periodNumber === slot.periodNumber) {
        if (pl.allocationId === allocation.id || pl.id === allocation.id) samePeriodForAllocation++;
        if (pl.classId === allocation.classId) samePeriodForClass++;
      }
    }
    score -= samePeriodForAllocation * 80;
    score -= samePeriodForClass * 20;

    /*
      Small rotation so similar allocations do not all pick
      the same first slot. Based on allocation id only, no random.
    */
    var h = 0;
    var idStr = String(allocation.id || "");
    for (var k = 0; k < idStr.length; k++) h = (h * 31 + idStr.charCodeAt(k)) % 100;
    score += ((h + slot.periodNumber) % 5) * 2;

    /*
      Reduced preference for earlier periods.
      Was: score -= slot.periodNumber (too strong, caused similarity)
    */
    score -= slot.periodNumber * 0.5;

    return score;
  }


  function findBestSlot(
    placementList,
    allocation,
    slots,
    usedSlotKeys
  ) {
    let bestSlot = null;
    let bestScore = -Infinity;

    slots.forEach(function (slot) {
      const slotKey =
        getPeriodKey(
          slot.day,
          slot.source,
          slot.periodNumber - 1
        );

      if (usedSlotKeys.has(slotKey)) {
        return;
      }

      const score =
        scoreSlot(
          placementList,
          allocation,
          slot
        );

      if (score > bestScore) {
        bestScore = score;
        bestSlot = slot;
      }
    });

    return bestSlot;
  }


  /* =========================================================
     PLACE ONE ALLOCATION
     ========================================================= */

  function placeAllocation(
    allocation,
    slots,
    placements
  ) {
    const requestedPeriods =
      Number(allocation.periodsPerWeek);

    const periods =
      Number.isInteger(requestedPeriods) &&
      requestedPeriods > 0
        ? requestedPeriods
        : 1;

    let placed = 0;
    var myLock = null;
    try {
      var _locks = getAdminLocks();
      for (var li = 0; li < _locks.length; li++) {
        if (String(_locks[li].allocationId) === String(allocation.id)) { myLock = _locks[li]; break; }
      }
    } catch(e) {}

    for (
      let count = 0;
      count < periods;
      count += 1
    ) {
      // PURPOSE: Admin Lock wins - place first period exactly on locked Day/Period
      if (myLock && count === 0) {
        var lockSlot = null;
        for (var si = 0; si < slots.length; si++) {
          if (String(slots[si].day).toLowerCase() === String(myLock.day).toLowerCase() && String(slots[si].periodNumber) === String(myLock.periodNumber)) { lockSlot = slots[si]; break; }
        }
        if (lockSlot) {
          var lockKey = getPeriodKey(lockSlot.day, lockSlot.source, lockSlot.periodNumber - 1);
          placements.push({ id: generatePlacementId(), allocationId: allocation.id, teacherId: allocation.teacherId, subjectId: allocation.subjectId, classId: allocation.classId, day: lockSlot.day, periodNumber: lockSlot.periodNumber, startTime: lockSlot.startTime, endTime: lockSlot.endTime, slotKey: lockKey, adminLocked: true });
          placed += 1;
          continue;
        }
      }
      const usedSlotKeys =
        new Set(
          placements
            .filter(function (placement) {
              return (
                placement.teacherId ===
                  allocation.teacherId ||
                placement.classId ===
                  allocation.classId
              );
            })
            .map(function (placement) {
              return placement.slotKey;
            })
        );

      const bestSlot =
        findBestSlot(
          placements,
          allocation,
          slots,
          usedSlotKeys
        );

      if (!bestSlot) {
        break;
      }

      const slotKey =
        getPeriodKey(
          bestSlot.day,
          bestSlot.source,
          bestSlot.periodNumber - 1
        );

      placements.push({
        id:
          generatePlacementId(),

        allocationId:
          allocation.id,

        teacherId:
          allocation.teacherId,

        subjectId:
          allocation.subjectId,

        classId:
          allocation.classId,

        day:
          bestSlot.day,

        periodNumber:
          bestSlot.periodNumber,

        startTime:
          bestSlot.startTime,

        endTime:
          bestSlot.endTime,

        slotKey:
          slotKey
      });

      placed += 1;
    }

    return {
      requested:
        periods,

      placed:
        placed,

      remaining:
        periods - placed
    };
  }


  /* =========================================================
     SORT ALLOCATIONS
     ========================================================= */

  function sortAllocations(
    allocations
  ) {
    return allocations
      .slice()
      .sort(function (a, b) {
        const periodsA =
          Number(a.periodsPerWeek) || 0;

        const periodsB =
          Number(b.periodsPerWeek) || 0;

        /*
          Larger requirements are handled first.
          This reduces the chance that heavily loaded
          allocations are left without enough space.
        */
        return periodsB - periodsA;
      });
  }


  /* =========================================================
     GENERATE AUTOMATIC ALLOCATION
     ========================================================= */

  function getAdminLocks() {
    try {
      var raw = localStorage.getItem("switAdminLocks");
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function(l){ return l && l.enabled !== false && l.allocationId && l.day; }) : [];
    } catch(e) { return []; }
  }

  function generateAutomaticAllocation() {
    var adminLocks = getAdminLocks();
    const allocations =
      sortAllocations(
        getActiveAllocations()
      );

    const slots =
      buildAvailableSlots();

    const placements = [];
    const unplaced = [];

    if (!allocations.length) {
      lastResult = {
        status: "no-allocations",
        placements: [],
        unplaced: [],
        totals: {
          requestedPeriods: 0,
          placedPeriods: 0,
          unplacedPeriods: 0
        }
      };

      proposedTimetable = [];

      saveResult();

      return clone(lastResult);
    }

    if (!slots.length) {
      let requested = 0;

      allocations.forEach(
        function (allocation) {
          requested +=
            Number(
              allocation.periodsPerWeek
            ) || 0;

          unplaced.push({
            allocationId:
              allocation.id,

            teacherId:
              allocation.teacherId,

            subjectId:
              allocation.subjectId,

            classId:
              allocation.classId,

            requestedPeriods:
              Number(
                allocation.periodsPerWeek
              ) || 0,

            placedPeriods:
              0,

            unplacedPeriods:
              Number(
                allocation.periodsPerWeek
              ) || 0,

            reason:
              "No available teaching periods were supplied by the Time Engine."
          });
        }
      );

      lastResult = {
        status: "no-available-periods",

        placements: [],

        unplaced: unplaced,

        totals: {
          requestedPeriods:
            requested,

          placedPeriods:
            0,

          unplacedPeriods:
            requested
        }
      };

      proposedTimetable = [];

      saveResult();

      return clone(lastResult);
    }


    let requestedPeriods = 0;
    let placedPeriods = 0;
    let unplacedPeriods = 0;


    allocations.forEach(
      function (allocation) {
        const result =
          placeAllocation(
            allocation,
            slots,
            placements
          );

        requestedPeriods +=
          result.requested;

        placedPeriods +=
          result.placed;

        unplacedPeriods +=
          result.remaining;

        if (result.remaining > 0) {
          unplaced.push({
            allocationId:
              allocation.id,

            teacherId:
              allocation.teacherId,

            subjectId:
              allocation.subjectId,

            classId:
              allocation.classId,

            requestedPeriods:
              result.requested,

            placedPeriods:
              result.placed,

            unplacedPeriods:
              result.remaining,

            reason:
              "Insufficient conflict-free teaching slots."
          });
        }
      }
    );


    const status =
      unplacedPeriods === 0
        ? "complete"
        : placedPeriods === 0
          ? "failed"
          : "partial";


    lastResult = {
      status:
        status,

      generatedAt:
        new Date().toISOString(),

      placements:
        clone(placements),

      unplaced:
        clone(unplaced),

      totals: {
        requestedPeriods:
          requestedPeriods,

        placedPeriods:
          placedPeriods,

        unplacedPeriods:
          unplacedPeriods
      }
    };

    proposedTimetable =
      clone(placements);

    saveResult();

    return clone(lastResult);
  }


  /* =========================================================
     STORAGE
     ========================================================= */

  function saveResult() {
    try {
      localStorage.setItem(
        AUTOMATIC_ALLOCATION_KEY,
        JSON.stringify(
          lastResult
        )
      );
    } catch (error) {
      console.error(
        "SWIT Automatic Allocation: Unable to save result.",
        error
      );
    }
  }


  function loadResult() {
    try {
      const stored =
        localStorage.getItem(
          AUTOMATIC_ALLOCATION_KEY
        );

      if (!stored) {
        lastResult = null;
        proposedTimetable = [];
        return null;
      }

      const parsed =
        JSON.parse(stored);

      lastResult =
        parsed;

      proposedTimetable =
        Array.isArray(
          parsed.placements
        )
          ? parsed.placements
          : [];

      return clone(parsed);

    } catch (error) {
      console.error(
        "SWIT Automatic Allocation: Unable to load result.",
        error
      );

      lastResult = null;
      proposedTimetable = [];

      return null;
    }
  }


  function clearResult() {
    lastResult = null;
    proposedTimetable = [];

    try {
      localStorage.removeItem(
        AUTOMATIC_ALLOCATION_KEY
      );
    } catch (error) {
      console.error(
        "SWIT Automatic Allocation: Unable to clear result.",
        error
      );
    }
  }


  /* =========================================================
     READ RESULTS
     ========================================================= */

  function getResult() {
    return lastResult
      ? clone(lastResult)
      : null;
  }


  function getProposedTimetable() {
    return clone(
      proposedTimetable
    );
  }


  /* =========================================================
     PUBLIC API
     ========================================================= */

  window.SWIT_AUTO_ALLOCATION = {

    generate:
      generateAutomaticAllocation,

    run:
      generateAutomaticAllocation,

    get:
      getResult,

    getProposedTimetable:
      getProposedTimetable,

    load:
      loadResult,

    save:
      saveResult,

    clear:
      clearResult,

    getActiveAllocations:
      getActiveAllocations,

    getAvailableSlots:
      buildAvailableSlots
  };


  /* =========================================================
     INITIALIZE
     ========================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    function () {
      loadResult();

      console.log(
        "SWIT Automatic Allocation Engine initialized."
      );
    }
  );

})();
