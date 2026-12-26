(function () {
  "use strict";

  const GENERATED_KEYS = [
    "switAutomaticAllocationResult",
    "switConflictDetectionResult",
    "switFinalTimetable",
    "switIdTimetableReview"
  ];

  function clearGeneratedRecords() {
    GENERATED_KEYS.forEach(function (key) {
      localStorage.removeItem(key);
    });

    /* Clear in-memory results when their public APIs exist */
    if (
      window.SWIT_AUTOMATIC_ALLOCATION &&
      typeof window.SWIT_AUTOMATIC_ALLOCATION.clearResult === "function"
    ) {
      window.SWIT_AUTOMATIC_ALLOCATION.clearResult();
    }

    if (
      window.SWIT_CONFLICT_DETECTION &&
      typeof window.SWIT_CONFLICT_DETECTION.clearResult === "function"
    ) {
      window.SWIT_CONFLICT_DETECTION.clearResult();
    }

    if (
      window.SWIT_TIMETABLE &&
      typeof window.SWIT_TIMETABLE.clear === "function"
    ) {
      window.SWIT_TIMETABLE.clear();
    }

    return true;
  }

  window.SWIT_ADMIN = {
    clearGeneratedRecords: clearGeneratedRecords
  };

})();
