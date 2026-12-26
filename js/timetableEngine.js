(function () {
  "use strict";

  /*
   * =========================================================
   * SWIT TIMETABLE ENGINE
   * =========================================================
   *
   * Responsibility:
   * Convert a validated automatic allocation result
   * into the final school timetable data.
   *
   * This engine does NOT:
   * - create school rules
   * - calculate lesson times
   * - allocate subjects
   * - repair conflicts
   * - modify teacher/class/subject records
   *
   * Pipeline:
   *
   * TIME ENGINE
   *      ↓
   * AUTOMATIC ALLOCATION
   *      ↓
   * CONFLICT DETECTION
   *      ↓
   * TIMETABLE ENGINE
   *      ↓
   * FINAL TIMETABLE
   *
   * =========================================================
   */

  const TIMETABLE_STORAGE_KEY =
    "switFinalTimetable";

  let timetableResult = null;


  /* =========================================================
     UTILITIES
     ========================================================= */

  function clone(value) {
    return JSON.parse(
      JSON.stringify(value)
    );
  }


  function normalizeText(value) {
    if (typeof value !== "string") {
      return "";
    }

    return value.trim();
  }


  function normalizeDay(value) {
    const day =
      normalizeText(value);

    const days = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday"
    ];

    for (let i = 0; i < days.length; i++) {
      if (
        days[i].toLowerCase() ===
        day.toLowerCase()
      ) {
        return days[i];
      }
    }

    return "";
  }


  function normalizePeriodNumber(value) {
    const number =
      Number(value);

    if (
      !Number.isInteger(number) ||
      number <= 0
    ) {
      return null;
    }

    return number;
  }


  function normalizePlacement(placement) {
    if (
      !placement ||
      typeof placement !== "object"
    ) {
      return null;
    }

    const allocationId =
      normalizeText(
        placement.allocationId
      );

    const teacherId =
      normalizeText(
        placement.teacherId
      );

    const subjectId =
      normalizeText(
        placement.subjectId
      );

    const classId =
      normalizeText(
        placement.classId
      );

    const day =
      normalizeDay(
        placement.day
      );

    const periodNumber =
      normalizePeriodNumber(
        placement.periodNumber
      );

    const startTime =
      normalizeText(
        placement.startTime
      );

    const endTime =
      normalizeText(
        placement.endTime
      );

    if (
      !allocationId ||
      !teacherId ||
      !subjectId ||
      !classId ||
      !day ||
      periodNumber === null ||
      !startTime ||
      !endTime
    ) {
      return null;
    }

    return {
      allocationId:
        allocationId,

      teacherId:
        teacherId,

      subjectId:
        subjectId,

      classId:
        classId,

      day:
        day,

      periodNumber:
        periodNumber,

      startTime:
        startTime,

      endTime:
        endTime
    };
  }


  /* =========================================================
     DATA SOURCES
     ========================================================= */

  function getAutomaticAllocationResult() {
    if (
      !window.SWIT_AUTO_ALLOCATION ||
      typeof
        window.SWIT_AUTO_ALLOCATION.get !==
        "function"
    ) {
      return null;
    }

    return (
      window.SWIT_AUTO_ALLOCATION.get()
    );
  }


  function getConflictResult() {
    if (
      !window.SWIT_CONFLICTS ||
      typeof
        window.SWIT_CONFLICTS.get !==
        "function"
    ) {
      return null;
    }

    return (
      window.SWIT_CONFLICTS.get()
    );
  }


  function getActiveAllocations() {
    if (
      !window.SWIT_ALLOCATIONS ||
      typeof
        window.SWIT_ALLOCATIONS.getAll !==
        "function"
    ) {
      return [];
    }

    return window.SWIT_ALLOCATIONS
      .getAll()
      .filter(function (allocation) {
        return (
          allocation &&
          allocation.status ===
            "active"
        );
      });
  }


  /* =========================================================
     VALIDATION
     ========================================================= */

  function validatePlacementAgainstAllocation(
    placement,
    allocations
  ) {
    const allocation =
      allocations.find(
        function (item) {
          return (
            item.id ===
            placement.allocationId
          );
        }
      );

    if (!allocation) {
      return false;
    }

    return (
      allocation.teacherId ===
        placement.teacherId &&
      allocation.subjectId ===
        placement.subjectId &&
      allocation.classId ===
        placement.classId
    );
  }


  function validatePlacements(
    placements
  ) {
    const allocations =
      getActiveAllocations();

    const validPlacements = [];
    const rejectedPlacements = [];

    placements.forEach(
      function (placement) {
        const normalized =
          normalizePlacement(
            placement
          );

        if (!normalized) {
          rejectedPlacements.push({
            placement:
              placement,

            reason:
              "Invalid or incomplete placement."
          });

          return;
        }

        if (
          !validatePlacementAgainstAllocation(
            normalized,
            allocations
          )
        ) {
          rejectedPlacements.push({
            placement:
              normalized,

            reason:
              "Placement does not match an active subject allocation."
          });

          return;
        }

        validPlacements.push(
          normalized
        );
      }
    );

    return {
      validPlacements:
        validPlacements,

      rejectedPlacements:
        rejectedPlacements
    };
  }


  /* =========================================================
     CONFLICT GATE
     ========================================================= */

  function conflictsAllowTimetable() {
    const result =
      getConflictResult();

    /*
     * If Conflict Detection has produced
     * a result, the timetable must only
     * proceed when that result is valid.
     */
    if (result) {
      return result.valid === true;
    }

    /*
     * No conflict result means the
     * timetable has not yet been validated.
     */
    return false;
  }


  /* =========================================================
     * FINAL TIMETABLE ROWS
     * ========================================================= */

  function createTimetableRows(
    placements
  ) {
    return placements
      .slice()
      .sort(function (a, b) {

        const dayOrder = [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday"
        ];

        const dayDifference =
          dayOrder.indexOf(a.day) -
          dayOrder.indexOf(b.day);

        if (
          dayDifference !== 0
        ) {
          return dayDifference;
        }

        return (
          a.periodNumber -
          b.periodNumber
        );
      })
      .map(function (placement) {

        return {
          day:
            placement.day,

          periodNumber:
            placement.periodNumber,

          startTime:
            placement.startTime,

          endTime:
            placement.endTime,

          teacherId:
            placement.teacherId,

          subjectId:
            placement.subjectId,

          classId:
            placement.classId,

          allocationId:
            placement.allocationId
        };
      });
  }


  /* =========================================================
     GENERATE FINAL TIMETABLE
     ========================================================= */

  function generateTimetable() {

    const automaticResult =
      getAutomaticAllocationResult();

    if (!automaticResult) {

      const result = {
        status:
          "no-automatic-allocation",

        valid: false,

        generatedAt:
          new Date().toISOString(),

        rows: [],

        rejectedPlacements: [],

        totals: {
          placementsChecked: 0,

          finalPlacements: 0,

          rejectedPlacements: 0
        },

        message:
          "No Automatic Allocation result is available."
      };

      timetableResult =
        result;

      saveTimetableResult();

      return clone(result);
    }


    /*
     * Automatic Allocation must
     * complete successfully.
     */

    if (
      automaticResult.status !==
      "complete"
    ) {

      const result = {
        status:
          "allocation-not-complete",

        valid: false,

        generatedAt:
          new Date().toISOString(),

        rows: [],

        rejectedPlacements: [],

        totals: {
          placementsChecked: 0,

          finalPlacements: 0,

          rejectedPlacements: 0
        },

        message:
          "Automatic Allocation did not complete successfully."
      };

      timetableResult =
        result;

      saveTimetableResult();

      return clone(result);
    }


    /*
     * Conflict Detection is the
     * safety gate for the final timetable.
     */

    if (
      !conflictsAllowTimetable()
    ) {

      const conflictResult =
        getConflictResult();

      const result = {
        status:
          "conflicts-present",

        valid: false,

        generatedAt:
          new Date().toISOString(),

        rows: [],

        rejectedPlacements: [],

        totals: {
          placementsChecked:
            Array.isArray(
              automaticResult.placements
            )
              ? automaticResult
                  .placements.length
              : 0,

          finalPlacements: 0,

          rejectedPlacements: 0
        },

        conflictCount:
          conflictResult &&
          conflictResult.totals
            ? conflictResult
                .totals.conflictCount
            : null,

        message:
          "Final timetable cannot be generated until Conflict Detection reports a valid result."
      };

      timetableResult =
        result;

      saveTimetableResult();

      return clone(result);
    }


    const placements =
      Array.isArray(
        automaticResult.placements
      )
        ? automaticResult.placements
        : [];


    /*
     * Validate the placement data
     * against active allocations.
     */

    const validation =
      validatePlacements(
        placements
      );


    const rows =
      createTimetableRows(
        validation.validPlacements
      );


    const result = {

      status:
        "complete",

      valid:
        validation.rejectedPlacements
          .length === 0,

      generatedAt:
        new Date().toISOString(),

      rows:
        rows,

      rejectedPlacements:
        validation
          .rejectedPlacements,

      totals: {

        placementsChecked:
          placements.length,

        finalPlacements:
          rows.length,

        rejectedPlacements:
          validation
            .rejectedPlacements
            .length
      },

      message:
        validation
          .rejectedPlacements
          .length === 0
          ? "Final timetable generated successfully."
          : "Timetable generated with rejected placements that require review."
    };


    timetableResult =
      result;

    saveTimetableResult();

    return clone(result);
  }


  /* =========================================================
     STORAGE
     ========================================================= */

  function saveTimetableResult() {

    if (!timetableResult) {
      return false;
    }

    localStorage.setItem(
      TIMETABLE_STORAGE_KEY,
      JSON.stringify(
        timetableResult
      )
    );

    return true;
  }


  function loadTimetableResult() {

    const raw =
      localStorage.getItem(
        TIMETABLE_STORAGE_KEY
      );

    if (!raw) {
      timetableResult = null;
      return null;
    }

    try {

      timetableResult =
        JSON.parse(raw);

      return clone(
        timetableResult
      );

    } catch (error) {

      console.error(
        "SWIT Timetable Engine: Unable to load saved result.",
        error
      );

      timetableResult = null;

      return null;
    }
  }


  function getTimetableResult() {

    return timetableResult
      ? clone(timetableResult)
      : null;
  }


  function clearTimetableResult() {

    timetableResult = null;

    localStorage.removeItem(
      TIMETABLE_STORAGE_KEY
    );

    return true;
  }


  /* =========================================================
     INITIALIZATION
     ========================================================= */

  function initializeTimetableEngine() {

    loadTimetableResult();

    console.log(
      "SWIT Timetable Engine initialized."
    );

    return getTimetableResult();
  }


  function publishApprovedDraft() {
    let record;

    try {
      const raw = localStorage.getItem("switIdTimetableReview");
      record = raw ? JSON.parse(raw) : null;
    } catch (error) {
      return { status: "error", valid: false,
        message: "The saved review record cannot be read: " + error.message };
    }

    if (!record || record.status !== "approved") {
      return { status: "not-approved", valid: false,
        message: "Publication refused: administrator approval is required." };
    }

    if (record.publicationStatus === "published") {
      return { status: "already-published", valid: false,
        message: "This approved timetable has already been published." };
    }

    const draft = record.draft;

    if (!record.validation || record.validation.valid !== true ||
        !draft || draft.success !== true ||
        !Array.isArray(draft.placements) ||
        draft.placements.length === 0 ||
        draft.placements.length !== draft.requiredPlacements ||
        draft.placedPlacements !== draft.requiredPlacements) {
      return { status: "invalid-draft", valid: false,
        message: "Publication refused: the approved draft is incomplete or has failed validation." };
    }

    const checked = validatePlacements(draft.placements);

    if (checked.rejectedPlacements.length !== 0 ||
        checked.validPlacements.length !== draft.placements.length) {
      return { status: "allocation-mismatch", valid: false,
        message: "Publication refused: one or more placements no longer match active subject allocations." };
    }

    const rows = createTimetableRows(checked.validPlacements);

    if (rows.length !== draft.placements.length) {
      return { status: "row-mismatch", valid: false,
        message: "Publication refused: the final timetable rows do not match the approved draft." };
    }

    const publishedAt = new Date().toISOString();

    const result = {
      status: "complete",
      valid: true,
      generatedAt: publishedAt,
      publishedAt: publishedAt,
      approvedAt: record.approvedAt || null,
      source: "approved-id-draft",
      rows: rows,
      rejectedPlacements: [],
      totals: {
        placementsChecked: draft.placements.length,
        finalPlacements: rows.length,
        rejectedPlacements: 0
      },
      message: "Approved timetable published successfully."
    };

    try {
      localStorage.setItem(
        TIMETABLE_STORAGE_KEY,
        JSON.stringify(result)
      );
      timetableResult = result;
    } catch (error) {
      return { status: "save-failed", valid: false,
        message: "The final timetable could not be saved: " + error.message };
    }

    record.publicationStatus = "published";
    record.publishedAt = publishedAt;

    try {
      localStorage.setItem(
        "switIdTimetableReview",
        JSON.stringify(record)
      );
    } catch (error) {
      result.message =
        "Timetable saved and published, but the review record could not be updated: " +
        error.message;
    }

    return clone(result);
  }


  /* =========================================================
     PUBLIC API
     ========================================================= */

  window.SWIT_TIMETABLE = {

    initialize:
      initializeTimetableEngine,

    generate:
      generateTimetable,

    run:
      generateTimetable,

    get:
      getTimetableResult,

    load:
      loadTimetableResult,

    save:
      saveTimetableResult,

    publish:
      publishApprovedDraft,

    publishApprovedDraft:
      publishApprovedDraft,

    clear:
      clearTimetableResult

  };


  /* =========================================================
     DOM READY
     ========================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    initializeTimetableEngine
  );

})();
