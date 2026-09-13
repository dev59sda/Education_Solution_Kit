/* =========================================================
   SWIT — TIME ENGINE
   Universal Timetable Machine
   ========================================================= */

"use strict";

/*
  RESPONSIBILITY

  SCHOOL CONFIGURATION
        ↓
    TIME ENGINE
        ↓
  DAILY TIME SLOTS

  The Time Engine does NOT impose school rules.
  All timings come from the administrator's saved
  school configuration.

  It calculates:
  - Assembly
  - Lessons / periods
  - Long breaks
  - Short breaks
  - Daily closing
  - Available teaching periods

  It does NOT handle:
  - Teachers
  - Classes
  - Subjects
  - Subject allocation
  - Conflict detection
  - Final timetable generation
*/

/* =========================================================
   ENGINE STATE
   ========================================================= */

const SWIT_TIME = {
  initialized: false,
  lastSchedule: null
};

/* =========================================================
   TIME HELPERS
   ========================================================= */

/*
  Convert HH:MM into minutes from midnight.
*/

function timeToMinutes(time) {
  if (typeof time !== "string") {
    return null;
  }

  const normalized = time.trim();

  if (!/^\d{1,2}:\d{2}$/.test(normalized)) {
    return null;
  }

  const parts = normalized.split(":");

  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  return hours * 60 + minutes;
}

/*
  Convert minutes from midnight back to HH:MM.
*/

function minutesToTime(totalMinutes) {
  if (!Number.isFinite(totalMinutes)) {
    return "";
  }

  const minutes =
    Math.max(0, Math.round(totalMinutes));

  const hours =
    Math.floor(minutes / 60) % 24;

  const mins =
    minutes % 60;

  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(mins).padStart(2, "0")
  );
}

/*
  Add minutes to a time.
*/

function addMinutes(time, duration) {
  const start = timeToMinutes(time);

  if (
    start === null ||
    !Number.isFinite(duration)
  ) {
    return "";
  }

  return minutesToTime(
    start + duration
  );
}

/* =========================================================
   CONFIGURATION VALIDATION
   ========================================================= */

function validateTimeConfiguration(config) {
  const errors = [];

  if (!config) {
    errors.push(
      "School configuration is not available."
    );

    return {
      valid: false,
      errors
    };
  }

  const structure =
    config.schoolStructure || {};

  const breaks =
    config.breaks || {};

  if (!structure.openingTime) {
    errors.push(
      "School opening time is required."
    );
  }

  if (!structure.assemblyStart) {
    errors.push(
      "Assembly start time is required."
    );
  }

  if (!structure.assemblyEnd) {
    errors.push(
      "Assembly end time is required."
    );
  }

  if (
    !Number.isFinite(
      Number(structure.lessonDuration)
    ) ||
    Number(structure.lessonDuration) <= 0
  ) {
    errors.push(
      "Lesson duration must be greater than zero."
    );
  }

  if (
    !Number.isInteger(
      Number(structure.numberOfPeriods)
    ) ||
    Number(structure.numberOfPeriods) <= 0
  ) {
    errors.push(
      "Number of periods must be a positive whole number."
    );
  }

  const opening =
    timeToMinutes(
      structure.openingTime
    );

  const assemblyStart =
    timeToMinutes(
      structure.assemblyStart
    );

  const assemblyEnd =
    timeToMinutes(
      structure.assemblyEnd
    );

  if (
    opening !== null &&
    assemblyStart !== null &&
    assemblyStart < opening
  ) {
    errors.push(
      "Assembly cannot start before school opening."
    );
  }

  if (
    assemblyStart !== null &&
    assemblyEnd !== null &&
    assemblyEnd <= assemblyStart
  ) {
    errors.push(
      "Assembly end must be after assembly start."
    );
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/* =========================================================
   CREATE LESSON PERIOD
   ========================================================= */

function createLessonPeriod(
  periodNumber,
  startTime,
  duration
) {
  const endTime =
    addMinutes(
      startTime,
      duration
    );

  return {
    type: "lesson",
    period: periodNumber,
    label: `Period ${periodNumber}`,
    start: startTime,
    end: endTime,
    duration: duration,
    available: true
  };
}

/* =========================================================
   CREATE BREAK
   ========================================================= */

function createBreak(
  type,
  startTime,
  duration
) {
  const endTime =
    addMinutes(
      startTime,
      duration
    );

  return {
    type,
    period: null,
    label:
      type === "long-break"
        ? "Long Break"
        : "Short Break",
    start: startTime,
    end: endTime,
    duration: duration,
    available: false
  };
}

/* =========================================================
   BUILD ONE DAY
   ========================================================= */

function buildDaySchedule(
  dayName,
  config
) {
  const structure =
    config.schoolStructure || {};

  const breaks =
    config.breaks || {};

  const arrangement =
    config.dailyArrangement || {};

  const lessonDuration =
    Number(
      structure.lessonDuration
    );

  const numberOfPeriods =
    Number(
      structure.numberOfPeriods
    );

  const assemblyStart =
    structure.assemblyStart;

  const assemblyEnd =
    structure.assemblyEnd;

  const closingField =
    dayName.toLowerCase() +
    "Closing";

  const configuredClosing =
    arrangement[closingField] || "";

  const events = [];

  /*
    Start from assembly end.

    If assembly is not configured,
    fall back to school opening.
  */

  let currentTime =
    assemblyEnd ||
    structure.openingTime;

  /*
    Assembly
  */

  if (
    assemblyStart &&
    assemblyEnd
  ) {
    events.push({
      type: "assembly",
      period: null,
      label: "Assembly",
      start: assemblyStart,
      end: assemblyEnd,
      duration:
        timeToMinutes(assemblyEnd) -
        timeToMinutes(assemblyStart),
      available: false
    });
  }

  /*
    Lesson periods and breaks
  */

  for (
    let period = 1;
    period <= numberOfPeriods;
    period++
  ) {
    const lesson =
      createLessonPeriod(
        period,
        currentTime,
        lessonDuration
      );

    events.push(lesson);

    currentTime =
      lesson.end;

    /*
      Long break
    */

    if (
      Number(
        breaks.longBreakAfter
      ) === period &&
      Number(
        breaks.longBreakDuration
      ) > 0
    ) {
      const longBreak =
        createBreak(
          "long-break",
          currentTime,
          Number(
            breaks.longBreakDuration
          )
        );

      events.push(longBreak);

      currentTime =
        longBreak.end;
    }

    /*
      Short break
    */

    if (
      Number(
        breaks.shortBreakAfter
      ) === period &&
      Number(
        breaks.shortBreakDuration
      ) > 0
    ) {
      const shortBreak =
        createBreak(
          "short-break",
          currentTime,
          Number(
            breaks.shortBreakDuration
          )
        );

      events.push(shortBreak);

      currentTime =
        shortBreak.end;
    }
  }

  /*
    Closing time

    If the administrator supplied a closing
    time, keep it as the school's configured
    closing boundary.

    We do not silently change it.
  */

  const calculatedEnd =
    currentTime;

  const closingTime =
    configuredClosing ||
    calculatedEnd;

  const closingMinutes =
    timeToMinutes(
      closingTime
    );

  const calculatedMinutes =
    timeToMinutes(
      calculatedEnd
    );

  /*
    Flag a schedule that runs beyond
    the administrator's closing time.
  */

  const exceedsClosing =
    closingMinutes !== null &&
    calculatedMinutes !== null &&
    calculatedMinutes > closingMinutes;

  return {
    day: dayName,
    events,
    openingTime:
      structure.openingTime || "",
    assemblyStart:
      assemblyStart || "",
    assemblyEnd:
      assemblyEnd || "",
    closingTime,
    calculatedEnd,
    exceedsClosing
  };
}

/* =========================================================
   BUILD WEEK SCHEDULE
   ========================================================= */

function buildWeekSchedule(
  config
) {
  const days =
    Array.isArray(
      config.schoolDays
    ) &&
    config.schoolDays.length
      ? config.schoolDays
      : [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday"
        ];

  const schedule = {};

  days.forEach(function (day) {
    schedule[day] =
      buildDaySchedule(
        day,
        config
      );
  });

  return schedule;
}

/* =========================================================
   GENERATE TIME SCHEDULE
   ========================================================= */

function generateTimeSchedule() {
  if (
    !window.SWIT_CONFIG ||
    typeof SWIT_CONFIG.get !== "function"
  ) {
    console.error(
      "SWIT Time Engine: School Configuration Engine is not available."
    );

    return {
      valid: false,
      errors: [
        "School Configuration Engine is not available."
      ]
    };
  }

  const config =
    SWIT_CONFIG.get();

  const validation =
    validateTimeConfiguration(
      config
    );

  if (!validation.valid) {
    console.warn(
      "SWIT Time Engine configuration errors:",
      validation.errors
    );

    return {
      valid: false,
      errors: validation.errors
    };
  }

  const schedule =
    buildWeekSchedule(
      config
    );

  SWIT_TIME.lastSchedule =
    schedule;

  return {
    valid: true,
    errors: [],
    schedule
  };
}

/* =========================================================
   GET LAST SCHEDULE
   ========================================================= */

function getTimeSchedule() {
  return SWIT_TIME.lastSchedule;
}

/* =========================================================
   GET ONE DAY
   ========================================================= */

function getDaySchedule(dayName) {
  if (
    !SWIT_TIME.lastSchedule ||
    !dayName
  ) {
    return null;
  }

  return (
    SWIT_TIME.lastSchedule[
      dayName
    ] || null
  );
}

/* =========================================================
   GET TEACHING PERIODS
   ========================================================= */

function getAvailableTeachingPeriods(
  dayName
) {
  const day =
    getDaySchedule(
      dayName
    );

  if (!day) {
    return [];
  }

  return day.events.filter(
    function (event) {
      return (
        event.type === "lesson" &&
        event.available === true
      );
    }
  );
}

/* =========================================================
   INITIALIZE ENGINE
   ========================================================= */

function initializeTimeEngine() {
  if (SWIT_TIME.initialized) {
    return;
  }

  SWIT_TIME.initialized =
    true;

  console.log(
    "SWIT Time Engine initialized."
  );
}

/* =========================================================
   PUBLIC API
   ========================================================= */

window.SWIT_TIME = {
  initialize:
    initializeTimeEngine,

  generate:
    generateTimeSchedule,

  get:
    getTimeSchedule,

  getDay:
    getDaySchedule,

  getAvailablePeriods:
    getAvailableTeachingPeriods,

  timeToMinutes:
    timeToMinutes,

  minutesToTime:
    minutesToTime,

  addMinutes:
    addMinutes,

  validate:
    validateTimeConfiguration
};

/* =========================================================
   START AFTER DOM IS READY
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  function () {
    initializeTimeEngine();
  }
);

console.log(
  "SWIT Time Engine loaded."
);
