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
    const combinedGroups = Array.isArray(specification.school?.combinedClassGroups)
      ? specification.school.combinedClassGroups : [];
    const replacedAllocationIds = new Set();
    const combinedRequirements = [];
    const combinedClassSubjects = new Set();
    const combinedAssignmentIds = new Set();
    const classIdSet = new Set(specification.classes.map(item => item.id));
    const teacherIdSet = new Set(specification.teachers.map(item => item.id));
    const subjectIdSet = new Set(specification.subjects.map(item => item.id));
    const doubleRecords = Array.isArray(specification.school?.doublePeriodSchedule)
      ? specification.school.doublePeriodSchedule : [];

    combinedGroups.forEach(group => {
      if (!group || group.status === "inactive") return;
      const groupName = group.groupName || group.groupId || "Combined Class";
      const classIds = Array.isArray(group.classIds) ? group.classIds : [];
      const assignments = Array.isArray(group.assignments) ? group.assignments : [];

      if (!group.groupId) errors.push("Combined Class group has no group ID.");
      if (classIds.length < 2 || new Set(classIds).size !== classIds.length) {
        errors.push(groupName + " must contain at least two different classes.");
        return;
      }
      classIds.forEach(classId => {
        if (!classIdSet.has(classId)) errors.push(groupName + " references an unknown class: " + classId);
      });
      if (!assignments.length) errors.push(groupName + " has no subject assignment.");

      assignments.forEach(assignment => {
        const periods = Number(assignment.periodsPerWeek);
        if (!assignment.assignmentId || combinedAssignmentIds.has(assignment.assignmentId)) {
          errors.push(groupName + " has a missing or duplicate assignment ID.");
          return;
        }
        combinedAssignmentIds.add(assignment.assignmentId);
        if (!subjectIdSet.has(assignment.subjectId)) {
          errors.push(groupName + " references an unknown subject: " + assignment.subjectId);
          return;
        }
        if (!teacherIdSet.has(assignment.teacherId)) {
          errors.push(groupName + " references an unknown teacher: " + assignment.teacherId);
          return;
        }
        if (!Number.isInteger(periods) || periods < 1) {
          errors.push(groupName + " has an invalid periodsPerWeek value.");
          return;
        }

        const sourceAllocationIds = [];
        let valid = true;
        classIds.forEach(classId => {
          const key = classId + "|" + assignment.subjectId;
          if (combinedClassSubjects.has(key)) {
            errors.push(groupName + " duplicates a Combined Class subject for class " + classId + ".");
            valid = false;
          }
          combinedClassSubjects.add(key);

          const matches = specification.allocations.filter(item =>
            item.classId === classId && item.subjectId === assignment.subjectId
          );
          if (matches.length !== 1) {
            errors.push(groupName + " must replace exactly one ordinary allocation for class " +
              classId + " and subject " + assignment.subjectId + "; found " + matches.length + ".");
            valid = false;
            return;
          }
          sourceAllocationIds.push(matches[0].id);
          replacedAllocationIds.add(matches[0].id);
        });
        if (!valid) return;

        sourceAllocationIds.forEach(allocationId => {
          if (specification.rules.some(rule => rule.enabled !== false && rule.allocationId === allocationId)) {
            errors.push(groupName + " replaces allocation " + allocationId +
              " which has an administrator lock. Remove or convert the lock first.");
          }
          if (doubleRecords.some(record => record.enabled !== false && record.allocationId === allocationId)) {
            errors.push(groupName + " replaces allocation " + allocationId +
              " which has a double-period instruction. Remove or convert it first.");
          }
        });

        combinedRequirements.push({
          allocationId: assignment.assignmentId,
          combinedAssignmentId: assignment.assignmentId,
          combinedGroupId: group.groupId,
          combinedGroupName: groupName,
          isCombined: true,
          teacherId: assignment.teacherId,
          subjectId: assignment.subjectId,
          classId: classIds[0],
          classIds: [...classIds],
          sourceAllocationIds,
          periodsPerWeek: periods
        });
      });
    });


    specification.allocations.forEach(allocation => {
      if (replacedAllocationIds.has(allocation.id)) return;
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

    requirements.push(...combinedRequirements);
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
        (total, item) => total + item.periodsPerWeek * (item.classIds ? item.classIds.length : 1),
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
        item => (item.classIds || [item.classId]).includes(schoolClass.id)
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


  function resolveDoublePeriodInstructions(prepared, slots, activityReservations) {
    const records = specification &&
      specification.school &&
      Array.isArray(specification.school.doublePeriodSchedule)
        ? specification.school.doublePeriodSchedule
        : [];

    const errors = [];
    const pairs = [];
    const allocationMap = new Map(
      prepared.requirements.map(item => [item.allocationId, item])
    );
    const dayMap = new Map(
      prepared.grid.map(day => [day.day.toLowerCase(), day])
    );
    const activityKeys = new Set((activityReservations || []).map(item =>
      item.classId + "|" + item.day.toLowerCase() + "|" + item.periodNumber
    ));
    const usedClass = new Set();
    const usedTeacher = new Set();
    const instructionIds = new Set();
    const periodsByAllocation = new Map();

    function toMinutes(value) {
      const match = String(value || "").trim().match(
        /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i
      );
      if (!match) return null;

      let hour = Number(match[1]);
      const minute = Number(match[2]);
      const suffix = (match[3] || "").toUpperCase();

      if (minute > 59 || hour > 23) return null;
      if (suffix) {
        if (hour < 1 || hour > 12) return null;
        hour = hour % 12;
        if (suffix === "PM") hour += 12;
      }
      return hour * 60 + minute;
    }

    records.forEach((record, index) => {
      if (!record || record.enabled === false) return;

      const id = String(record.id || ("double-period-" + index));
      if (instructionIds.has(id)) {
        errors.push("Duplicate double-period instruction ID: " + id);
        return;
      }
      instructionIds.add(id);

      const allocation = allocationMap.get(record.allocationId);
      if (!allocation) {
        errors.push("Double-period instruction " + id +
          " refers to an unknown allocation.");
        return;
      }

      const dayName = String(record.day || "");
      const day = dayMap.get(dayName.toLowerCase());
      const firstNumber = Number(record.firstPeriod);
      const secondNumber = Number(record.secondPeriod);

      if (!day || !Number.isInteger(firstNumber) ||
          !Number.isInteger(secondNumber) ||
          secondNumber !== firstNumber + 1) {
        errors.push("Double-period instruction " + id +
          " must identify two consecutive periods on a valid school day.");
        return;
      }

      const firstIndex = day.periods.findIndex(item =>
        Number(item.periodNumber) === firstNumber
      );
      const secondIndex = day.periods.findIndex(item =>
        Number(item.periodNumber) === secondNumber
      );

      if (firstIndex < 0 || secondIndex !== firstIndex + 1) {
        errors.push("Double-period instruction " + id +
          " is unavailable or crosses a break.");
        return;
      }

      const first = slots.find(item =>
        item.day.toLowerCase() === day.day.toLowerCase() &&
        item.periodNumber === firstNumber
      );
      const second = slots.find(item =>
        item.day.toLowerCase() === day.day.toLowerCase() &&
        item.periodNumber === secondNumber
      );

      if (!first || !second) {
        errors.push("Double-period instruction " + id +
          " does not match available teaching slots.");
        return;
      }

      const firstEnd = toMinutes(first.end);
      const secondStart = toMinutes(second.start);
      if (firstEnd !== null && secondStart !== null &&
          secondStart > firstEnd) {
        errors.push("Double-period instruction " + id +
          " crosses a break or time gap.");
        return;
      }

      for (const slot of [first, second]) {
        const activityKey = allocation.classId + "|" +
          slot.day.toLowerCase() + "|" + slot.periodNumber;

        if (activityKeys.has(activityKey)) {
          errors.push("Double-period instruction " + id +
            " conflicts with a school special activity.");
          return;
        }

        const classKey = allocation.classId + "|" + slot.slotKey;
        const teacherKey = allocation.teacherId + "|" + slot.slotKey;

        if (usedClass.has(classKey) || usedTeacher.has(teacherKey)) {
          errors.push("Double-period instruction " + id +
            " conflicts with another double-period instruction.");
          return;
        }

        const fixedConflict = (prepared.fixedPlacements || []).some(fixed => {
          const fixedAllocation = allocationMap.get(fixed.allocationId);
          return fixedAllocation &&
            String(fixed.day).toLowerCase() === slot.day.toLowerCase() &&
            Number(fixed.periodNumber) === slot.periodNumber &&
            (fixedAllocation.classId === allocation.classId ||
             fixedAllocation.teacherId === allocation.teacherId);
        });

        if (fixedConflict) {
          errors.push("Double-period instruction " + id +
            " conflicts with an administrator-fixed placement.");
          return;
        }
      }

      const alreadyRequested =
        periodsByAllocation.get(allocation.allocationId) || 0;

      if (alreadyRequested + 2 > allocation.periodsPerWeek) {
        errors.push("Double-period instructions exceed the weekly " +
          "requirement for allocation " + allocation.allocationId + ".");
        return;
      }

      for (const slot of [first, second]) {
        usedClass.add(allocation.classId + "|" + slot.slotKey);
        usedTeacher.add(allocation.teacherId + "|" + slot.slotKey);
      }

      periodsByAllocation.set(allocation.allocationId, alreadyRequested + 2);
      pairs.push({
        id,
        allocation,
        day: day.day,
        first,
        second
      });
    });

    return { success: errors.length === 0, errors, pairs };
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

    const doubleResult = resolveDoublePeriodInstructions(
      prepared, slots, activityResult.reservations
    );

    if (!doubleResult.success) {
      return {
        success: false,
        status: "double-period-conflict",
        errors: doubleResult.errors
      };
    }

    doubleResult.pairs.forEach(pair => {
      const allocation = pair.allocation;
      const count = remaining.get(allocation.allocationId);

      if (count < 2) {
        errors.push("Double-period instruction exceeds remaining weekly periods: " +
          pair.id);
        return;
      }

      [pair.first, pair.second].forEach((slot, index) => {
        usedClassSlots.add(allocation.classId + "|" + slot.slotKey);
        usedTeacherSlots.add(allocation.teacherId + "|" + slot.slotKey);

        placements.push({
          id: "double-" + pair.id + "-" + (index + 1),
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
          fixed: false,
          doublePeriodId: pair.id,
          doublePeriodPart: index + 1
        });
      });

      remaining.set(allocation.allocationId, count - 2);
    });

    if (errors.length) {
      return { success: false, status: "double-period-conflict", errors };
    }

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
        !(a.classIds || [a.classId]).some(classId => usedClassSlots.has(classId + "|" + slot.slotKey)) &&
        !usedTeacherSlots.has(a.teacherId + "|" + slot.slotKey)
      ).length;

      const bChoices = slots.filter(slot =>
        !(b.classIds || [b.classId]).some(classId => usedClassSlots.has(classId + "|" + slot.slotKey)) &&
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
          (allocation.classIds || [allocation.classId]).includes(item.classId) && item.day === slot.day
        ).length;

        const subjectDayLoad = placements.filter(item =>
          (allocation.classIds || [allocation.classId]).includes(item.classId) &&
          item.subjectId === allocation.subjectId &&
          item.day === slot.day
        ).length;

        const teacherDayLoad = placements.filter(item =>
          item.teacherId === allocation.teacherId && item.day === slot.day
        ).length;

        const adjacentSubjectLoad = placements.filter(item =>
          (allocation.classIds || [allocation.classId]).includes(item.classId) &&
          item.subjectId === allocation.subjectId &&
          item.day === slot.day &&
          Math.abs(item.periodNumber - slot.periodNumber) === 1
        ).length;

        const currentDayIndex = dayOrder.get(slot.day.toLowerCase());

        const consecutivePeriodRepeat = placements.filter(item => {
          const existingDayIndex = dayOrder.get(item.day.toLowerCase());

          return (allocation.classIds || [allocation.classId]).includes(item.classId) &&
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
        const classIds = allocation.classIds || [allocation.classId];
        const classKeys = classIds.map(classId => classId + "|" + slot.slotKey);
        const teacherKey = allocation.teacherId + "|" + slot.slotKey;

        if (classKeys.some(classKey => usedClassSlots.has(classKey)) ||
            usedTeacherSlots.has(teacherKey)) {
          continue;
        }

        const currentDayIndex = dayOrder.get(slot.day.toLowerCase());

        const repeatsPreviousOrNextDay = placements.some(item => {
          const existingDayIndex = dayOrder.get(item.day.toLowerCase());

          return (allocation.classIds || [allocation.classId]).includes(item.classId) &&
            item.subjectId === allocation.subjectId &&
            item.periodNumber === slot.periodNumber &&
            currentDayIndex !== undefined &&
            existingDayIndex !== undefined &&
            Math.abs(existingDayIndex - currentDayIndex) === 1;
        });

        if (repeatsPreviousOrNextDay) {
          continue;
        }

        classKeys.forEach(classKey => usedClassSlots.add(classKey));
        usedTeacherSlots.add(teacherKey);
        classIds.forEach(classId => {
          placements.push({
            id: "draft-" + allocation.allocationId + "-" + index + "-" + classId,
            allocationId: allocation.allocationId,
            teacherId: allocation.teacherId,
            subjectId: allocation.subjectId,
            classId,
            classIds: [...classIds],
            isCombined: !!allocation.isCombined,
            combinedGroupId: allocation.combinedGroupId || null,
            combinedGroupName: allocation.combinedGroupName || null,
            combinedAssignmentId: allocation.combinedAssignmentId || null,
            combinedPlacementId: allocation.isCombined
              ? "combined-" + allocation.allocationId + "-" + index
              : null,
            sourceAllocationIds: allocation.sourceAllocationIds || null,
            day: slot.day, periodId: slot.periodId,
            periodNumber: slot.periodNumber,
            startTime: slot.start, endTime: slot.end,
            slotKey: slot.slotKey, fixed: false
          });
        });

        if (placeNext(index + 1)) return true;

        placements.splice(placements.length - classIds.length, classIds.length);
        classKeys.forEach(classKey => usedClassSlots.delete(classKey));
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

    const validationSlots = [];
    prepared.grid.forEach(day => {
      day.periods.forEach(period => {
        validationSlots.push({
          day: day.day,
          periodNumber: period.periodNumber,
          slotKey: day.dayId + ":" + period.periodNumber
        });
      });
    });

    const doubleResult = resolveDoublePeriodInstructions(
      prepared, validationSlots, activityResult.reservations
    );
    errors.push(...doubleResult.errors);

    const requirements = new Map(
      prepared.requirements.map(item => [item.allocationId, item])
    );

    const counts = new Map();
    const classSlots = new Set();
    const teacherSlots = new Map();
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
          !(allocation.classIds || [allocation.classId]).includes(placement.classId)) {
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

      if (teacherSlots.has(teacherKey) &&
          !(placement.combinedPlacementId &&
            teacherSlots.get(teacherKey) === placement.combinedPlacementId)) {
        errors.push(label + ": teacher has a timetable clash.");
      }

      classSlots.add(classKey);
      if (!teacherSlots.has(teacherKey)) teacherSlots.set(teacherKey, placement.combinedPlacementId || null);

      counts.set(
        placement.allocationId,
        (counts.get(placement.allocationId) || 0) + 1
      );
    });

    const expectedDoubleIds = new Set(
      doubleResult.pairs.map(pair => pair.id)
    );

    doubleResult.pairs.forEach(pair => {
      const matching = draft.placements.filter(placement =>
        placement.doublePeriodId === pair.id
      );

      const correct = matching.length === 2 &&
        matching.some(placement =>
          placement.doublePeriodPart === 1 &&
          placement.allocationId === pair.allocation.allocationId &&
          String(placement.day).toLowerCase() === pair.day.toLowerCase() &&
          Number(placement.periodNumber) === pair.first.periodNumber
        ) &&
        matching.some(placement =>
          placement.doublePeriodPart === 2 &&
          placement.allocationId === pair.allocation.allocationId &&
          String(placement.day).toLowerCase() === pair.day.toLowerCase() &&
          Number(placement.periodNumber) === pair.second.periodNumber
        );

      if (!correct) {
        errors.push("Required double-period instruction " + pair.id +
          " is missing, incomplete, or incorrectly placed.");
      }
    });

    draft.placements.forEach(placement => {
      if (placement.doublePeriodId &&
          !expectedDoubleIds.has(placement.doublePeriodId)) {
        errors.push("Placement refers to an unknown double-period instruction.");
      }
    });

    prepared.requirements.forEach(item => {
      const actual = counts.get(item.allocationId) || 0;

      const expectedPlacements = item.periodsPerWeek * (item.classIds ? item.classIds.length : 1);
      if (actual !== expectedPlacements) {
        errors.push(
          "Allocation " + item.allocationId +
          ": expected " + expectedPlacements +
          " placements, found " + actual + "."
        );
      }
    });

    
    prepared.requirements.filter(item => item.isCombined).forEach(item => {
      const linked = draft.placements.filter(p => p.allocationId === item.allocationId);
      const groups = new Map();
      linked.forEach(p => {
        if (!p.combinedPlacementId) {
          errors.push("Combined placement for " + item.allocationId + " has no combinedPlacementId.");
          return;
        }
        if (!groups.has(p.combinedPlacementId)) groups.set(p.combinedPlacementId, []);
        groups.get(p.combinedPlacementId).push(p);
      });
      if (groups.size !== item.periodsPerWeek) {
        errors.push("Combined allocation " + item.allocationId + ": expected " +
          item.periodsPerWeek + " shared lessons, found " + groups.size + ".");
      }
      groups.forEach((group, combinedPlacementId) => {
        const first = group[0];
        const classIds = group.map(p => p.classId).sort();
        const expectedClassIds = [...item.classIds].sort();
        const complete = group.length === item.classIds.length &&
          JSON.stringify(classIds) === JSON.stringify(expectedClassIds) &&
          group.every(p => p.teacherId === item.teacherId &&
            p.subjectId === item.subjectId &&
            p.day === first.day &&
            p.periodNumber === first.periodNumber);
        if (!complete) {
          errors.push("Combined lesson " + combinedPlacementId +
            " is incomplete or its classes do not share the same subject, teacher, day and period.");
        }
      });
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
