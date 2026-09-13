/*
=========================================================
SWIT — CONFLICT DETECTION ENGINE
=========================================================

Responsibility:
- Audit proposed timetable placements.
- Detect teacher conflicts.
- Detect class conflicts.
- Detect duplicate placements.
- Detect invalid allocation references.
- Detect invalid time-period references.
- Report conflicts clearly.

This engine does NOT:
- Generate timetable placements.
- Modify allocations.
- Modify Time Engine data.
- Automatically repair conflicts.

Pipeline:

TIME ENGINE
     ↓
AUTOMATIC ALLOCATION
     ↓
PROPOSED PLACEMENTS
     ↓
CONFLICT DETECTION
     ↓
VALID / CONFLICTS FOUND
=========================================================
*/

(function () {
  "use strict";

  const CONFLICT_DETECTION_KEY =
    "switConflictDetectionResult";

  let lastResult = null;


  /* =====================================================
     UTILITY
     ===================================================== */

  function clone(data) {
    if (data === null || data === undefined) {
      return data;
    }

    return JSON.parse(JSON.stringify(data));
  }


  function createConflict(
    type,
    message,
    placement,
    details
  ) {
    return {
      type: type,
      message: message,
      placementId:
        placement && placement.id
          ? placement.id
          : null,
      details: details || {}
    };
  }


  /* =====================================================
     SOURCE DATA
     ===================================================== */

  function getProposedPlacements() {
    if (
      !window.SWIT_AUTO_ALLOCATION ||
      typeof window.SWIT_AUTO_ALLOCATION
        .getProposedTimetable !== "function"
    ) {
      return [];
    }

    const placements =
      window.SWIT_AUTO_ALLOCATION
        .getProposedTimetable();

    return Array.isArray(placements)
      ? placements
      : [];
  }


  function getAllocations() {
    if (
      !window.SWIT_ALLOCATIONS ||
      typeof window.SWIT_ALLOCATIONS
        .getAll !== "function"
    ) {
      return [];
    }

    const allocations =
      window.SWIT_ALLOCATIONS.getAll();

    return Array.isArray(allocations)
      ? allocations
      : [];
  }


  function getAvailablePeriods(dayName) {
    if (
      !window.SWIT_TIME ||
      typeof window.SWIT_TIME
        .getAvailablePeriods !== "function"
    ) {
      return [];
    }

    const periods =
      window.SWIT_TIME
        .getAvailablePeriods(dayName);

    return Array.isArray(periods)
      ? periods
      : [];
  }


  /* =====================================================
     LOOKUP MAPS
     ===================================================== */

  function buildAllocationMap(allocations) {
    const map = new Map();

    allocations.forEach(function (allocation) {
      if (!allocation || !allocation.id) {
        return;
      }

      map.set(
        allocation.id,
        allocation
      );
    });

    return map;
  }


  /* =====================================================
     TEACHER CONFLICT
     ===================================================== */

  function detectTeacherConflicts(
    placements,
    conflicts
  ) {
    const seen = new Map();

    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const teacherId =
        placement.teacherId;

      const day =
        placement.day;

      const period =
        placement.periodNumber;

      if (
        !teacherId ||
        !day ||
        period === undefined ||
        period === null
      ) {
        return;
      }

      const key =
        teacherId +
        "|" +
        day +
        "|" +
        period;

      if (seen.has(key)) {
        const previous =
          seen.get(key);

        conflicts.push(
          createConflict(
            "teacher-conflict",
            "Teacher is assigned to more than one class at the same time.",
            placement,
            {
              teacherId: teacherId,
              day: day,
              periodNumber: period,
              conflictingPlacementId:
                previous.id || null
            }
          )
        );

        return;
      }

      seen.set(
        key,
        placement
      );
    });
  }


  /* =====================================================
     CLASS CONFLICT
     ===================================================== */

  function detectClassConflicts(
    placements,
    conflicts
  ) {
    const seen = new Map();

    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const classId =
        placement.classId;

      const day =
        placement.day;

      const period =
        placement.periodNumber;

      if (
        !classId ||
        !day ||
        period === undefined ||
        period === null
      ) {
        return;
      }

      const key =
        classId +
        "|" +
        day +
        "|" +
        period;

      if (seen.has(key)) {
        const previous =
          seen.get(key);

        conflicts.push(
          createConflict(
            "class-conflict",
            "Class is assigned more than one subject at the same time.",
            placement,
            {
              classId: classId,
              day: day,
              periodNumber: period,
              conflictingPlacementId:
                previous.id || null
            }
          )
        );

        return;
      }

      seen.set(
        key,
        placement
      );
    });
  }


  /* =====================================================
     DUPLICATE PLACEMENT
     ===================================================== */

  function detectDuplicatePlacements(
    placements,
    conflicts
  ) {
    const seen = new Map();

    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const key =
        [
          placement.allocationId,
          placement.day,
          placement.periodNumber,
          placement.startTime,
          placement.endTime
        ].join("|");

      if (seen.has(key)) {
        const previous =
          seen.get(key);

        conflicts.push(
          createConflict(
            "duplicate-placement",
            "The same allocation has been placed in the same timetable slot more than once.",
            placement,
            {
              allocationId:
                placement.allocationId || null,
              day:
                placement.day || null,
              periodNumber:
                placement.periodNumber ?? null,
              conflictingPlacementId:
                previous.id || null
            }
          )
        );

        return;
      }

      seen.set(
        key,
        placement
      );
    });
  }


  /* =====================================================
     ALLOCATION REFERENCE CHECK
     ===================================================== */

  function detectInvalidAllocations(
    placements,
    allocationMap,
    conflicts
  ) {
    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const allocation =
        allocationMap.get(
          placement.allocationId
        );

      if (!allocation) {
        conflicts.push(
          createConflict(
            "invalid-allocation",
            "Placement refers to an allocation that does not exist.",
            placement,
            {
              allocationId:
                placement.allocationId || null
            }
          )
        );

        return;
      }

      if (
        allocation.status !== "active"
      ) {
        conflicts.push(
          createConflict(
            "inactive-allocation",
            "Placement refers to an inactive allocation.",
            placement,
            {
              allocationId:
                allocation.id,
              status:
                allocation.status
            }
          )
        );
      }
    });
  }


  /* =====================================================
     TIME PERIOD CHECK
     ===================================================== */

  function detectInvalidTimePeriods(
    placements,
    conflicts
  ) {
    const periodCache = new Map();

    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const day =
        placement.day;

      if (!day) {
        conflicts.push(
          createConflict(
            "invalid-day",
            "Placement does not contain a valid day.",
            placement
          )
        );

        return;
      }

      if (
        !periodCache.has(day)
      ) {
        periodCache.set(
          day,
          getAvailablePeriods(day)
        );
      }

      const availablePeriods =
        periodCache.get(day);

      const match =
        availablePeriods.some(
          function (period) {
            const periodNumber =
              period.periodNumber ??
              period.period ??
              period.number;

            const start =
              period.startTime ??
              period.start ??
              period.from;

            const end =
              period.endTime ??
              period.end ??
              period.to;

            return (
              Number(periodNumber) ===
                Number(
                  placement.periodNumber
                ) &&
              String(start).trim() ===
                String(
                  placement.startTime
                ).trim() &&
              String(end).trim() ===
                String(
                  placement.endTime
                ).trim()
            );
          }
        );

      if (!match) {
        conflicts.push(
          createConflict(
            "invalid-time-period",
            "Placement does not match an available teaching period from the Time Engine.",
            placement,
            {
              day: day,
              periodNumber:
                placement.periodNumber ??
                null,
              startTime:
                placement.startTime ??
                null,
              endTime:
                placement.endTime ??
                null
            }
          )
        );
      }
    });
  }


  /* =====================================================
     PLACEMENT DATA CHECK
     ===================================================== */

  function detectIncompletePlacements(
    placements,
    conflicts
  ) {
    placements.forEach(function (placement) {
      if (!placement) {
        return;
      }

      const requiredFields = [
        "allocationId",
        "teacherId",
        "subjectId",
        "classId",
        "day",
        "periodNumber",
        "startTime",
        "endTime"
      ];

      const missing =
        requiredFields.filter(
          function (field) {
            return (
              placement[field] ===
                undefined ||
              placement[field] ===
                null ||
              String(
                placement[field]
              ).trim() === ""
            );
          }
        );

      if (missing.length > 0) {
        conflicts.push(
          createConflict(
            "incomplete-placement",
            "Placement is missing required timetable information.",
            placement,
            {
              missingFields:
                missing
            }
          )
        );
      }
    });
  }


  /* =====================================================
     MAIN DETECTION ENGINE
     ===================================================== */

  function detectConflicts() {
    const placements =
      getProposedPlacements();

    const allocations =
      getAllocations();

    const allocationMap =
      buildAllocationMap(
        allocations
      );

    const conflicts = [];

    if (!Array.isArray(placements)) {
      lastResult = {
        status: "error",
        valid: false,
        conflicts: [],
        totals: {
          placementsChecked: 0,
          conflictCount: 0
        },
        message:
          "Automatic Allocation did not return a valid placement list."
      };

      saveResult();

      return clone(lastResult);
    }


    detectIncompletePlacements(
      placements,
      conflicts
    );

    detectTeacherConflicts(
      placements,
      conflicts
    );

    detectClassConflicts(
      placements,
      conflicts
    );

    detectDuplicatePlacements(
      placements,
      conflicts
    );

    detectInvalidAllocations(
      placements,
      allocationMap,
      conflicts
    );

    detectInvalidTimePeriods(
      placements,
      conflicts
    );


    lastResult = {
      status:
        conflicts.length === 0
          ? "valid"
          : "conflicts-found",

      valid:
        conflicts.length === 0,

      generatedAt:
        new Date().toISOString(),

      placementsChecked:
        placements.length,

      conflicts:
        clone(conflicts),

      totals: {
        placementsChecked:
          placements.length,

        conflictCount:
          conflicts.length
      },

      message:
        conflicts.length === 0
          ? "No conflicts detected."
          : "Conflicts detected in the proposed timetable."
    };


    saveResult();

    return clone(lastResult);
  }


  /* =====================================================
     STORAGE
     ===================================================== */

  function saveResult() {
    try {
      localStorage.setItem(
        CONFLICT_DETECTION_KEY,
        JSON.stringify(
          lastResult
        )
      );
    } catch (error) {
      console.error(
        "SWIT Conflict Detection: Unable to save result.",
        error
      );
    }
  }


  function loadResult() {
    try {
      const stored =
        localStorage.getItem(
          CONFLICT_DETECTION_KEY
        );

      if (!stored) {
        lastResult = null;
        return null;
      }

      lastResult =
        JSON.parse(stored);

      return clone(lastResult);

    } catch (error) {
      console.error(
        "SWIT Conflict Detection: Unable to load result.",
        error
      );

      lastResult = null;

      return null;
    }
  }


  function clearResult() {
    lastResult = null;

    try {
      localStorage.removeItem(
        CONFLICT_DETECTION_KEY
      );
    } catch (error) {
      console.error(
        "SWIT Conflict Detection: Unable to clear result.",
        error
      );
    }
  }


  function getResult() {
    return lastResult
      ? clone(lastResult)
      : null;
  }


  /* =====================================================
     PUBLIC API
     ===================================================== */

  window.SWIT_CONFLICTS = {
    detect:
      detectConflicts,

    run:
      detectConflicts,

    get:
      getResult,

    load:
      loadResult,

    save:
      saveResult,

    clear:
      clearResult
  };


  /* =====================================================
     INITIALIZATION
     ===================================================== */

  function initialize() {
    loadResult();

    console.log(
      "SWIT Conflict Detection Engine initialized."
    );
  }


  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
