/*
 * SWIT — ID-BASED TIMETABLE ENGINE
 * Stage 1: Source collection and ID integrity validation.
 * Existing school records are read, never modified here.
 */

"use strict";

(function (window) {
  const VERSION = "1.1.0";

  let specification = null;
  let result = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function collectSpecification() {
    const required = [
      ["SWIT_CONFIG", window.SWIT_CONFIG],
      ["SWIT_CLASSES", window.SWIT_CLASSES],
      ["SWIT_TEACHERS", window.SWIT_TEACHERS],
      ["SWIT_SUBJECTS", window.SWIT_SUBJECTS],
      ["SWIT_ALLOCATIONS", window.SWIT_ALLOCATIONS]
    ];

    const missing = required
      .filter(item => !item[1])
      .map(item => item[0]);

    if (missing.length) {
      return {
        success: false,
        errors: ["Missing source modules: " + missing.join(", ")]
      };
    }

    const config = window.SWIT_CONFIG.get();
    const classes = window.SWIT_CLASSES.getAll();
    const teachers = window.SWIT_TEACHERS.getAll();
    const subjects = window.SWIT_SUBJECTS.getAll();
    const allocations = window.SWIT_ALLOCATIONS.getAll();
    const rules = window.SWIT_ADMIN_CONSTRAINTS
      ? window.SWIT_ADMIN_CONSTRAINTS.getAll()
      : [];

    const timeEngine = window.SWIT_TIME || null;

    const collected = {
      school: config,
      classes,
      teachers,
      subjects,
      allocations,
      rules,
      timeEngineAvailable: !!timeEngine
    };

    const validation = validateSpecification(collected);

    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors,
        specification: collected
      };
    }

    specification = clone(collected);
    result = null;

    return {
      success: true,
      version: VERSION,
      status: "source-data-validated",
      counts: {
        classes: classes.length,
        teachers: teachers.length,
        subjects: subjects.length,
        allocations: allocations.length,
        administratorLocks: rules.length
      }
    };
  }

  function validateSpecification(data) {
    const errors = [];

    if (!data || typeof data !== "object") {
      return {
        valid: false,
        errors: ["A timetable specification is required."]
      };
    }

    const collections = [
      "classes",
      "teachers",
      "subjects",
      "allocations",
      "rules"
    ];

    collections.forEach(name => {
      if (!Array.isArray(data[name])) {
        errors.push(name + " must be an array.");
      }
    });

    if (errors.length) {
      return { valid: false, errors };
    }

    const ids = {};

    ["classes", "teachers", "subjects", "allocations"].forEach(name => {
      ids[name] = new Set();

      data[name].forEach((record, index) => {
        if (!record || typeof record.id !== "string" || !record.id.trim()) {
          errors.push(name + "[" + index + "] has no valid ID.");
          return;
        }

        if (ids[name].has(record.id)) {
          errors.push("Duplicate " + name + " ID: " + record.id);
        }

        ids[name].add(record.id);
      });
    });

    data.allocations.forEach((allocation, index) => {
      ["teacherId", "subjectId", "classId"].forEach(field => {
        if (!allocation[field]) {
          errors.push("Allocation " + index + " is missing " + field + ".");
        }
      });

      if (
        allocation.teacherId &&
        !ids.teachers.has(allocation.teacherId)
      ) {
        errors.push("Allocation " + allocation.id + " references an unknown teacher.");
      }

      if (
        allocation.subjectId &&
        !ids.subjects.has(allocation.subjectId)
      ) {
        errors.push("Allocation " + allocation.id + " references an unknown subject.");
      }

      if (
        allocation.classId &&
        !ids.classes.has(allocation.classId)
      ) {
        errors.push("Allocation " + allocation.id + " references an unknown class.");
      }
    });

    data.rules.forEach((rule, index) => {
      if (!rule || typeof rule !== "object") {
        errors.push("Administrator rule " + index + " is invalid.");
        return;
      }

      if (rule.enabled !== false && !rule.allocationId) {
        errors.push("Administrator lock " + index + " has no allocation ID.");
      }

      if (
        rule.enabled !== false &&
        rule.allocationId &&
        !ids.allocations.has(rule.allocationId)
      ) {
        errors.push("Administrator lock references unknown allocation: " + rule.allocationId);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }


  function analyzeRequirements() {
    if (!specification) {
      return {
        success: false,
        errors: ["Collect and validate source data first."]
      };
    }

    const errors = [];
    const requirements = [];
    const fixedPlacements = [];

    specification.allocations.forEach(allocation => {
      const count = Number(allocation.periodsPerWeek);

      if (!Number.isInteger(count) || count < 1) {
        errors.push(
          "Allocation " + allocation.id +
          " has an invalid periodsPerWeek value."
        );
        return;
      }

      requirements.push({
        allocationId: allocation.id,
        teacherId: allocation.teacherId,
        subjectId: allocation.subjectId,
        classId: allocation.classId,
        periodsPerWeek: count
      });
    });

    specification.rules.forEach(rule => {
      if (rule.enabled === false) return;

      const allocation = specification.allocations.find(
        item => item.id === rule.allocationId
      );

      if (!allocation) return;

      const periodNumber = Number(rule.periodNumber);

      if (
        typeof rule.day !== "string" ||
        !rule.day.trim() ||
        !Number.isInteger(periodNumber) ||
        periodNumber < 1
      ) {
        errors.push(
          "Administrator lock for allocation " +
          rule.allocationId + " has an invalid day or period."
        );
        return;
      }

      fixedPlacements.push({
        allocationId: allocation.id,
        teacherId: allocation.teacherId,
        subjectId: allocation.subjectId,
        classId: allocation.classId,
        day: rule.day,
        periodNumber
      });
    });

    for (let i = 0; i < fixedPlacements.length; i++) {
      for (let j = i + 1; j < fixedPlacements.length; j++) {
        const a = fixedPlacements[i];
        const b = fixedPlacements[j];

        if (
          a.day === b.day &&
          a.periodNumber === b.periodNumber &&
          (
            a.teacherId === b.teacherId ||
            a.classId === b.classId
          )
        ) {
          errors.push(
            "Fixed-period conflict: allocations " +
            a.allocationId + " and " + b.allocationId +
            " overlap on " + a.day +
            ", period " + a.periodNumber + "."
          );
        }
      }
    }

    return {
      success: errors.length === 0,
      errors,
      requirements,
      fixedPlacements,
      totalWeeklyPeriods: requirements.reduce(
        (total, item) => total + item.periodsPerWeek,
        0
      )
    };
  }


  function buildSchedulingGrid(dayNames) {
    if (!Array.isArray(dayNames) && specification &&
        specification.school &&
        Array.isArray(specification.school.schoolDays)) {
      dayNames = specification.school.schoolDays;
    }
    if (!specification) {
      return {
        success: false,
        errors: ["Collect source data before building the grid."]
      };
    }

    if (!window.SWIT_TIME ||
        typeof window.SWIT_TIME.generate !== "function" ||
        typeof window.SWIT_TIME.getAvailablePeriods !== "function") {
      return {
        success: false,
        errors: ["School time schedule is unavailable."]
      };
    }

    if (!Array.isArray(dayNames) || !dayNames.length) {
      return {
        success: false,
        errors: ["Provide the school's teaching days."]
      };
    }

    const generated = window.SWIT_TIME.generate();

    if (generated && generated.success === false) {
      return {
        success: false,
        errors: generated.errors || ["School time schedule could not be generated."]
      };
    }

    const days = [];
    const errors = [];

    dayNames.forEach(dayName => {
      if (typeof dayName !== "string" || !dayName.trim()) {
        errors.push("Invalid teaching day name.");
        return;
      }

      const periods = window.SWIT_TIME.getAvailablePeriods(dayName);

      days.push({
        dayId: dayName.trim().toLowerCase().replace(/\s+/g, "-"),
        day: dayName,
        periods: periods.map(period => ({
          id: dayName.trim().toLowerCase().replace(/\s+/g, "-") +
              "-period-" + period.period,
          periodNumber: period.period,
          start: period.start,
          end: period.end,
          duration: period.duration
        }))
      });
    });

    if (errors.length) {
      return { success: false, errors };
    }

    const totalSlots = days.reduce(
      (total, day) => total + day.periods.length,
      0
    );

    return {
      success: true,
      days,
      totalSlots
    };
  }



  function prepareSchedulingData() {
    if (!specification) {
      return {
        success: false,
        errors: ["Collect source data before preparing scheduling data."]
      };
    }

    const analysis = analyzeRequirements();

    if (!analysis.success) {
      return { success: false, errors: analysis.errors };
    }

    const grid = buildSchedulingGrid();

    if (!grid.success) {
      return grid;
    }


    const teacherCapacity = specification.teachers.map(teacher => {
      const requirements = analysis.requirements.filter(
        item => item.teacherId === teacher.id
      );

      const required = requirements.reduce(
        (total, item) => total + item.periodsPerWeek,
        0
      );

      return {
        teacherId: teacher.id,
        teacherName: teacher.name || teacher.id,
        requiredPeriods: required,
        availablePeriods: grid.totalSlots,
        remainingPeriods: grid.totalSlots - required,
        capacitySufficient: required <= grid.totalSlots
      };
    });

    const availablePerClass = grid.totalSlots;

    const classCapacity = specification.classes.map(schoolClass => {
      const requirements = analysis.requirements.filter(
        item => item.classId === schoolClass.id
      );

      const required = requirements.reduce(
        (total, item) => total + item.periodsPerWeek,
        0
      );

      return {
        classId: schoolClass.id,
        className: schoolClass.name || schoolClass.code || schoolClass.id,
        requiredPeriods: required,
        availablePeriods: availablePerClass,
        remainingPeriods: availablePerClass - required,
        capacitySufficient: required <= availablePerClass
      };
    });

    return {
      success: true,
      requirements: analysis.requirements,
      fixedPlacements: analysis.fixedPlacements,
      grid: grid.days,
      classCapacity,
      teacherCapacity,
      totalRequiredPeriods: analysis.totalWeeklyPeriods,
      totalAvailableClassSlots:
        availablePerClass * specification.classes.length,
      capacitySufficient: classCapacity.every(item => item.capacitySufficient) &&
        teacherCapacity.every(item => item.capacitySufficient)
    };
  }


  function resolveSpecialActivityReservations(grid) {
    const activities = Array.isArray(specification?.school?.specialActivities)
      ? specification.school.specialActivities : [];
    const classes = Array.isArray(specification?.classes) ? specification.classes : [];
    const reservations = [];
    const errors = [];
    const normalize = value => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

    activities.forEach(activity => {
      if (!activity || activity.enabled === false) return;

      const day = String(activity.day ?? "").trim();
      const periodNumber = Number(activity.period);

      if (!day || !Number.isInteger(periodNumber) || periodNumber < 1) {
        errors.push("Special activity has an invalid day or period: " + (activity.name || activity.id || "unnamed activity"));
        return;
      }

      const dayGrid = grid.find(item => normalize(item.day) === normalize(day));
      const period = dayGrid?.periods?.find(item => Number(item.periodNumber) === periodNumber);

      if (!period) {
        errors.push("Special activity is outside available teaching periods: " +
          (activity.name || activity.id || "unnamed activity") + " (" + day + ", period " + periodNumber + ").");
        return;
      }

      const scope = normalize(activity.appliesTo);
      if (!scope) {
        errors.push("Special activity has no class scope: " + (activity.name || activity.id || "unnamed activity"));
        return;
      }

      let affected;
      if (["all classes", "all", "*"].includes(scope)) {
        affected = classes;
      } else {
        affected = classes.filter(item => {
          const values = [
            item.id, item.classId, item.name, item.className,
            item.code, item.classCode, item.level, item.classLevel, item.group
          ].map(normalize).filter(Boolean);

          if (values.includes(scope)) return true;

          const level = normalize(item.level ?? item.classLevel ?? item.group);
          return level.length > scope.length && level.startsWith(scope);
        });
      }

      if (!affected.length) {
        errors.push("Special activity class scope matches no registered class: " +
          activity.appliesTo + " (" + (activity.name || activity.id || "unnamed activity") + ").");
        return;
      }

      affected.forEach(item => {
        const classId = item.id ?? item.classId;
        if (!classId) {
          errors.push("A class affected by a special activity has no ID.");
          return;
        }

        reservations.push({
          activityId: activity.id || "",
          activityName: String(activity.name || activity.type || "Special activity").trim(),
          classId,
          day,
          periodNumber
        });
      });
    });

    return { success: errors.length === 0, reservations, errors };
  }

  function generateDraft() {
    const prepared = prepareSchedulingData();

    if (!prepared.success) {
      return prepared;
    }

    if (!prepared.capacitySufficient) {
      return {
        success: false,
        status: "capacity-failure",
        errors: ["Class or teacher weekly capacity is insufficient."],
        classCapacity: prepared.classCapacity,
        teacherCapacity: prepared.teacherCapacity
      };
    }

    const slots = [];

    prepared.grid.forEach(day => {
      day.periods.forEach(period => {
        slots.push({
          day: day.day,
          dayId: day.dayId,
          periodId: period.id,
          periodNumber: period.periodNumber,
          start: period.start,
          end: period.end,
          slotKey: day.dayId + ":" + period.periodNumber
        });
      });
    });

    const allocationById = new Map(
      prepared.requirements.map(item => [item.allocationId, item])
    );

    const placements = [];
    const usedClassSlots = new Set();
    const usedTeacherSlots = new Set();
    const remaining = new Map();

    prepared.requirements.forEach(item => {
      remaining.set(item.allocationId, item.periodsPerWeek);
    });

    const errors = [];
    const activityResult = resolveSpecialActivityReservations(prepared.grid);

    if (!activityResult.success) {
      return { success: false, status: "special-activity-conflict", errors: activityResult.errors };
    }

    activityResult.reservations.forEach(reservation => {
      const slot = slots.find(item =>
        item.day.toLowerCase() === reservation.day.toLowerCase() &&
        item.periodNumber === reservation.periodNumber
      );
      if (slot) usedClassSlots.add(reservation.classId + "|" + slot.slotKey);
    });

    prepared.fixedPlacements.forEach(fixed => {
      const allocation = allocationById.get(fixed.allocationId);

      const slot = slots.find(item =>
        item.day.toLowerCase() === String(fixed.day).toLowerCase() &&
        item.periodNumber === fixed.periodNumber
      );

      if (!allocation || !slot) {
        errors.push(
          "Fixed placement cannot be matched to an allocation and teaching period: " +
          fixed.allocationId
        );
        return;
      }

      if (usedClassSlots.has(allocation.classId + "|" + slot.slotKey) ||
          usedTeacherSlots.has(allocation.teacherId + "|" + slot.slotKey)) {
        errors.push(
          "Administrator-fixed placement creates a class or teacher clash: " +
          fixed.allocationId
        );
        return;
      }

      const count = remaining.get(allocation.allocationId);

      if (count <= 0) {
        errors.push(
          "Fixed placements exceed the weekly requirement: " +
          allocation.allocationId
        );
        return;
      }

      usedClassSlots.add(allocation.classId + "|" + slot.slotKey);
      usedTeacherSlots.add(allocation.teacherId + "|" + slot.slotKey);
      remaining.set(allocation.allocationId, count - 1);

      placements.push({
        id: "fixed-" + allocation.allocationId + "-" + slot.slotKey,
        allocationId: allocation.allocationId,
        teacherId: allocation.teacherId,
        subjectId: allocation.subjectId,
        classId: allocation.classId,
        day: slot.day,
        periodId: slot.periodId,
        periodNumber: slot.periodNumber,
        startTime: slot.start,
        endTime: slot.end,
        slotKey: slot.slotKey,
        fixed: true
      });
    });

    if (errors.length) {
      return { success: false, status: "fixed-placement-conflict", errors };
    }

    const jobs = [];

    prepared.requirements.forEach(item => {
      const count = remaining.get(item.allocationId);

      for (let i = 0; i < count; i++) {
        jobs.push(item);
      }
    });

    jobs.sort((a, b) => {
      const aChoices = slots.filter(slot =>
        !usedClassSlots.has(a.classId + "|" + slot.slotKey) &&
        !usedTeacherSlots.has(a.teacherId + "|" + slot.slotKey)
      ).length;

      const bChoices = slots.filter(slot =>
        !usedClassSlots.has(b.classId + "|" + slot.slotKey) &&
        !usedTeacherSlots.has(b.teacherId + "|" + slot.slotKey)
      ).length;

      return aChoices - bChoices;
    });

    const dayOrder = new Map(
      prepared.grid.map((day, index) => [
        day.day.toLowerCase(), index
      ])
    );

    let attempts = 0;
    const maximumAttempts = 50000;

    function placeNext(index) {
      if (index >= jobs.length) return true;
      if (++attempts > maximumAttempts) return false;

      const allocation = jobs[index];

      const candidateSlots = slots.map((slot, index) => {
        const classDayLoad = placements.filter(item =>
          item.classId === allocation.classId && item.day === slot.day
        ).length;

        const subjectDayLoad = placements.filter(item =>
          item.classId === allocation.classId &&
          item.subjectId === allocation.subjectId &&
          item.day === slot.day
        ).length;

        const teacherDayLoad = placements.filter(item =>
          item.teacherId === allocation.teacherId && item.day === slot.day
        ).length;

        const adjacentSubjectLoad = placements.filter(item =>
          item.classId === allocation.classId &&
          item.subjectId === allocation.subjectId &&
          item.day === slot.day &&
          Math.abs(item.periodNumber - slot.periodNumber) === 1
        ).length;

        const currentDayIndex = dayOrder.get(slot.day.toLowerCase());

        const consecutivePeriodRepeat = placements.filter(item => {
          const existingDayIndex = dayOrder.get(item.day.toLowerCase());

          return item.classId === allocation.classId &&
            item.subjectId === allocation.subjectId &&
            item.periodNumber === slot.periodNumber &&
            Math.abs(existingDayIndex - currentDayIndex) === 1;
        }).length;

        return {
          slot,
          score: consecutivePeriodRepeat * 10000 +
            subjectDayLoad * 1000 +
            adjacentSubjectLoad * 500 +
            classDayLoad * 100 +
            teacherDayLoad * 10 +
            Math.random() * 0.01 +
            index * 0.0001
        };
      }).sort((a, b) => a.score - b.score);

      for (const candidate of candidateSlots) {
        const slot = candidate.slot;
        const classKey = allocation.classId + "|" + slot.slotKey;
        const teacherKey = allocation.teacherId + "|" + slot.slotKey;

        if (usedClassSlots.has(classKey) ||
            usedTeacherSlots.has(teacherKey)) {
          continue;
        }

        const currentDayIndex = dayOrder.get(slot.day.toLowerCase());

        const repeatsPreviousOrNextDay = placements.some(item => {
          const existingDayIndex = dayOrder.get(item.day.toLowerCase());

          return item.classId === allocation.classId &&
            item.subjectId === allocation.subjectId &&
            item.periodNumber === slot.periodNumber &&
            currentDayIndex !== undefined &&
            existingDayIndex !== undefined &&
            Math.abs(existingDayIndex - currentDayIndex) === 1;
        });

        if (repeatsPreviousOrNextDay) {
          continue;
        }

        usedClassSlots.add(classKey);
        usedTeacherSlots.add(teacherKey);

        placements.push({
          id: "draft-" + allocation.allocationId + "-" + index,
          allocationId: allocation.allocationId,
          teacherId: allocation.teacherId,
          subjectId: allocation.subjectId,
          classId: allocation.classId,
          day: slot.day,
          periodId: slot.periodId,
          periodNumber: slot.periodNumber,
          startTime: slot.start,
          endTime: slot.end,
          slotKey: slot.slotKey,
          fixed: false
        });

        if (placeNext(index + 1)) return true;

        placements.pop();
        usedClassSlots.delete(classKey);
        usedTeacherSlots.delete(teacherKey);
      }

      return false;
    }

    const complete = placeNext(0);

    const draft = {
      success: complete,
      status: complete ? "draft-complete" : "draft-incomplete",
      engineVersion: VERSION,
      placements,
      requiredPlacements: prepared.totalRequiredPeriods,
      placedPlacements: placements.length,
      remainingPlacements: prepared.totalRequiredPeriods - placements.length,
      searchAttempts: attempts,
      published: false
    };

    result = clone(draft);
    return draft;
  }


  function validateDraft(draft) {
    const errors = [];

    if (!draft || !Array.isArray(draft.placements)) {
      return {
        valid: false,
        errors: ["A draft with a placements array is required."]
      };
    }

    const prepared = prepareSchedulingData();

    if (!prepared.success) {
      return { valid: false, errors: prepared.errors };
    }

    const activityResult = resolveSpecialActivityReservations(prepared.grid);
    if (!activityResult.success) {
      return { valid: false, errors: activityResult.errors };
    }

    const activityKeys = new Set(activityResult.reservations.map(item =>
      item.classId + "|" + item.day.toLowerCase() + "|" + item.periodNumber
    ));

    const requirements = new Map(
      prepared.requirements.map(item => [item.allocationId, item])
    );

    const counts = new Map();
    const classSlots = new Set();
    const teacherSlots = new Set();
    const placementIds = new Set();
    const gridSlots = new Set();

    prepared.grid.forEach(day => {
      day.periods.forEach(period => {
        gridSlots.add(
          day.day.toLowerCase() + "|" + period.periodNumber
        );
      });
    });

    draft.placements.forEach((placement, index) => {
      const label = "Placement " + (index + 1);
      const allocation = requirements.get(placement.allocationId);

      if (!allocation) {
        errors.push(label + ": unknown allocation ID.");
        return;
      }

      if (placement.teacherId !== allocation.teacherId ||
          placement.subjectId !== allocation.subjectId ||
          placement.classId !== allocation.classId) {
        errors.push(label + ": allocation IDs do not match source records.");
      }

      if (!placement.id || placementIds.has(placement.id)) {
        errors.push(label + ": missing or duplicate placement ID.");
      } else {
        placementIds.add(placement.id);
      }

      const slot = String(placement.day).toLowerCase() +
        "|" + placement.periodNumber;

      if (!gridSlots.has(slot)) {
        errors.push(label + ": period is not an available teaching slot.");
      }

      const classKey = placement.classId + "|" + slot;
      const teacherKey = placement.teacherId + "|" + slot;
      const activityKey = placement.classId + "|" + String(placement.day).toLowerCase() + "|" + placement.periodNumber;

      if (activityKeys.has(activityKey)) {
        errors.push(label + ": class is reserved for a school special activity.");
      }

      if (classSlots.has(classKey)) {
        errors.push(label + ": class has a timetable clash.");
      }

      if (teacherSlots.has(teacherKey)) {
        errors.push(label + ": teacher has a timetable clash.");
      }

      classSlots.add(classKey);
      teacherSlots.add(teacherKey);

      counts.set(
        placement.allocationId,
        (counts.get(placement.allocationId) || 0) + 1
      );
    });

    prepared.requirements.forEach(item => {
      const actual = counts.get(item.allocationId) || 0;

      if (actual !== item.periodsPerWeek) {
        errors.push(
          "Allocation " + item.allocationId +
          ": expected " + item.periodsPerWeek +
          " placements, found " + actual + "."
        );
      }
    });

    prepared.fixedPlacements.forEach(fixed => {
      const found = draft.placements.some(placement =>
        placement.fixed === true &&
        placement.allocationId === fixed.allocationId &&
        placement.day.toLowerCase() === fixed.day.toLowerCase() &&
        placement.periodNumber === fixed.periodNumber
      );

      if (!found) {
        errors.push(
          "Administrator-fixed placement missing or changed: " +
          fixed.allocationId
        );
      }
    });

    const valid = errors.length === 0 &&
      draft.placements.length === prepared.totalRequiredPeriods;

    return {
      valid,
      errors,
      checkedPlacements: draft.placements.length,
      requiredPlacements: prepared.totalRequiredPeriods
    };
  }

  function getSpecification() {
    return specification ? clone(specification) : null;
  }

  function getResult() {
    return result ? clone(result) : null;
  }

  window.ID_TIMETABLE_ENGINE = Object.freeze({
    version: VERSION,
    collectSpecification,
    validateSpecification,
    analyzeRequirements,
    buildSchedulingGrid,
    prepareSchedulingData,
    generateDraft,
    validateDraft,
    getSpecification,
    getResult
  });

})(window);
