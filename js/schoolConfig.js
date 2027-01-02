/* =========================================================
   SWIT — SCHOOL CONFIGURATION ENGINE
   Universal Timetable Machine
   ========================================================= */

"use strict";

/*
  SWIT PRINCIPLE:

  SCHOOL PROVIDES THE DATA
          ↓
  SCHOOL CONFIGURATION
          ↓
  SWIT ENGINES
          ↓
  RESULTS

  No school-specific timetable rules are hard-coded here.
*/

const SWIT_CONFIG_KEY = "switSchoolConfiguration";

/* =========================================================
   DEFAULT CONFIGURATION
   ========================================================= */

const DEFAULT_SCHOOL_CONFIG = {
  schoolIdentity: {
    schoolName: "",
    academicSession: "",
    currentTerm: ""
  },

  schoolStructure: {
    openingTime: "",
    assemblyStart: "",
    assemblyEnd: "",
    lessonDuration: null,
    numberOfPeriods: null
  },

  breaks: {
    longBreakAfter: null,
    longBreakDuration: null,
    shortBreakAfter: null,
    shortBreakDuration: null
  },

  dailyArrangement: {
    mondayClosing: "",
    tuesdayClosing: "",
    wednesdayClosing: "",
    thursdayClosing: "",
    fridayClosing: ""
  },

  specialActivities: [],
    combinedClassGroups: [],

  doublePeriodSchedule: [],

  schoolDays: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday"
  ],

  configurationStatus: "not-configured",

  lastSaved: null
};

/* =========================================================
   DEEP COPY
   ========================================================= */

function cloneSchoolConfig(config) {
  return JSON.parse(JSON.stringify(config));
}

/* =========================================================
   GET SCHOOL CONFIGURATION
   ========================================================= */

function getSchoolConfiguration() {
  const savedConfig = localStorage.getItem(SWIT_CONFIG_KEY);

  if (!savedConfig) {
    return cloneSchoolConfig(DEFAULT_SCHOOL_CONFIG);
  }

  try {
    const config = JSON.parse(savedConfig);

    return {
      ...cloneSchoolConfig(DEFAULT_SCHOOL_CONFIG),
      ...config,
      schoolIdentity: {
        ...DEFAULT_SCHOOL_CONFIG.schoolIdentity,
        ...(config.schoolIdentity || {})
      },
      schoolStructure: {
        ...DEFAULT_SCHOOL_CONFIG.schoolStructure,
        ...(config.schoolStructure || {})
      },
      breaks: {
        ...DEFAULT_SCHOOL_CONFIG.breaks,
        ...(config.breaks || {})
      },
      dailyArrangement: {
        ...DEFAULT_SCHOOL_CONFIG.dailyArrangement,
        ...(config.dailyArrangement || {})
      },
      specialActivities: Array.isArray(config.specialActivities)
        ? config.specialActivities
        : [],
      doublePeriodSchedule: Array.isArray(config.doublePeriodSchedule)
        ? config.doublePeriodSchedule
        : []
    };
  } catch (error) {
    console.error("SWIT: Invalid school configuration.", error);

    return cloneSchoolConfig(DEFAULT_SCHOOL_CONFIG);
  }
}

/* =========================================================
   SAVE SCHOOL CONFIGURATION
   ========================================================= */

function saveSchoolConfiguration(config) {
  const configuration = cloneSchoolConfig(config);

  configuration.configurationStatus = "configured";
  configuration.lastSaved = new Date().toISOString();

  localStorage.setItem(
    SWIT_CONFIG_KEY,
    JSON.stringify(configuration)
  );

  return configuration;
}

/* =========================================================
   UPDATE CONFIGURATION
   ========================================================= */

function updateSchoolConfiguration(changes) {
  const currentConfig = getSchoolConfiguration();

  const updatedConfig = {
    ...currentConfig,
    ...changes
  };

  return saveSchoolConfiguration(updatedConfig);
}

/* =========================================================
   CLEAR CONFIGURATION
   ========================================================= */

function clearSchoolConfiguration() {
  localStorage.removeItem(SWIT_CONFIG_KEY);

  return cloneSchoolConfig(DEFAULT_SCHOOL_CONFIG);
}

/* =========================================================
   CONFIGURATION STATUS
   ========================================================= */

function isSchoolConfigured() {
  const config = getSchoolConfiguration();

  return (
    config.configurationStatus === "configured"
  );
}

/* =========================================================
   VALIDATE SCHOOL CONFIGURATION
   ========================================================= */

function validateSchoolConfiguration(config) {
  const errors = [];

  if (!config.schoolIdentity.schoolName.trim()) {
    errors.push("School name is required.");
  }

  if (!config.schoolIdentity.academicSession.trim()) {
    errors.push("Academic session is required.");
  }

  if (!config.schoolIdentity.currentTerm.trim()) {
    errors.push("Current term is required.");
  }

  if (!config.schoolStructure.openingTime) {
    errors.push("School opening time is required.");
  }

  if (!config.schoolStructure.assemblyStart) {
    errors.push("Assembly start time is required.");
  }

  if (!config.schoolStructure.assemblyEnd) {
    errors.push("Assembly end time is required.");
  }

  if (
    !Number.isFinite(config.schoolStructure.lessonDuration) ||
    config.schoolStructure.lessonDuration <= 0
  ) {
    errors.push("Lesson duration must be greater than zero.");
  }

  if (
    !Number.isInteger(config.schoolStructure.numberOfPeriods) ||
    config.schoolStructure.numberOfPeriods <= 0
  ) {
    errors.push("Number of periods must be greater than zero.");
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/* =========================================================
   SAFE NUMBER CONVERSION
   ========================================================= */

function toNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

/* =========================================================
   READ SCHOOL SETUP FORM
   ========================================================= */

function readSchoolSetupForm() {
  const config = getSchoolConfiguration();

  const schoolName =
    document.getElementById("schoolName");

  const academicSession =
    document.getElementById("academicSession");

  const currentTerm =
    document.getElementById("currentTerm");

  const openingTime =
    document.getElementById("schoolOpeningTime");

  const assemblyStart =
    document.getElementById("assemblyStart");

  const assemblyEnd =
    document.getElementById("assemblyEnd");

  const lessonDuration =
    document.getElementById("lessonDuration");

  const numberOfPeriods =
    document.getElementById("numberOfPeriods");

  const longBreakAfter =
    document.getElementById("longBreakAfter");

  const longBreakDuration =
    document.getElementById("longBreakDuration");

  const shortBreakAfter =
    document.getElementById("shortBreakAfter");

  const shortBreakDuration =
    document.getElementById("shortBreakDuration");

  const mondayClosing =
    document.getElementById("mondayClosing");

  const tuesdayClosing =
    document.getElementById("tuesdayClosing");

  const wednesdayClosing =
    document.getElementById("wednesdayClosing");

  const thursdayClosing =
    document.getElementById("thursdayClosing");

  const fridayClosing =
    document.getElementById("fridayClosing");

  return {
    ...config,

    schoolIdentity: {
      schoolName: schoolName ? schoolName.value.trim() : "",
      academicSession: academicSession
        ? academicSession.value.trim()
        : "",
      currentTerm: currentTerm
        ? currentTerm.value.trim()
        : ""
    },

    schoolStructure: {
      openingTime: openingTime
        ? openingTime.value
        : "",
      assemblyStart: assemblyStart
        ? assemblyStart.value
        : "",
      assemblyEnd: assemblyEnd
        ? assemblyEnd.value
        : "",
      lessonDuration: lessonDuration
        ? toNumberOrNull(lessonDuration.value)
        : null,
      numberOfPeriods: numberOfPeriods
        ? toNumberOrNull(numberOfPeriods.value)
        : null
    },

    breaks: {
      longBreakAfter: longBreakAfter
        ? toNumberOrNull(longBreakAfter.value)
        : null,
      longBreakDuration: longBreakDuration
        ? toNumberOrNull(longBreakDuration.value)
        : null,
      shortBreakAfter: shortBreakAfter
        ? toNumberOrNull(shortBreakAfter.value)
        : null,
      shortBreakDuration: shortBreakDuration
        ? toNumberOrNull(shortBreakDuration.value)
        : null
    },

    dailyArrangement: {
      mondayClosing: mondayClosing
        ? mondayClosing.value
        : "",
      tuesdayClosing: tuesdayClosing
        ? tuesdayClosing.value
        : "",
      wednesdayClosing: wednesdayClosing
        ? wednesdayClosing.value
        : "",
      thursdayClosing: thursdayClosing
        ? thursdayClosing.value
        : "",
      fridayClosing: fridayClosing
        ? fridayClosing.value
        : ""
      },
      specialActivities: window.SWIT_SPECIAL_ACTIVITIES ? window.SWIT_SPECIAL_ACTIVITIES.get() : (config.specialActivities || [])
    };
}

/* =========================================================
   LOAD CONFIGURATION INTO FORM
   ========================================================= */

function loadSchoolConfigurationIntoForm() {
  const config = getSchoolConfiguration();

  setFieldValue(
    "schoolName",
    config.schoolIdentity.schoolName
  );

  setFieldValue(
    "academicSession",
    config.schoolIdentity.academicSession
  );

  setFieldValue(
    "currentTerm",
    config.schoolIdentity.currentTerm
  );

  setFieldValue(
    "schoolOpeningTime",
    config.schoolStructure.openingTime
  );

  setFieldValue(
    "assemblyStart",
    config.schoolStructure.assemblyStart
  );

  setFieldValue(
    "assemblyEnd",
    config.schoolStructure.assemblyEnd
  );

  setFieldValue(
    "lessonDuration",
    config.schoolStructure.lessonDuration
  );

  setFieldValue(
    "numberOfPeriods",
    config.schoolStructure.numberOfPeriods
  );

  setFieldValue(
    "longBreakAfter",
    config.breaks.longBreakAfter
  );

  setFieldValue(
    "longBreakDuration",
    config.breaks.longBreakDuration
  );

  setFieldValue(
    "shortBreakAfter",
    config.breaks.shortBreakAfter
  );

  setFieldValue(
    "shortBreakDuration",
    config.breaks.shortBreakDuration
  );

  setFieldValue(
    "mondayClosing",
    config.dailyArrangement.mondayClosing
  );

  setFieldValue(
    "tuesdayClosing",
    config.dailyArrangement.tuesdayClosing
  );

  setFieldValue(
    "wednesdayClosing",
    config.dailyArrangement.wednesdayClosing
  );

  setFieldValue(
    "thursdayClosing",
    config.dailyArrangement.thursdayClosing
  );

  setFieldValue(
    "fridayClosing",
    config.dailyArrangement.fridayClosing
  );
  if (window.SWIT_SPECIAL_ACTIVITIES) {
    window.SWIT_SPECIAL_ACTIVITIES.load(
      config.specialActivities || []
    );
  }
}

/* =========================================================
   SET FORM FIELD
   ========================================================= */

function setFieldValue(id, value) {
  const field = document.getElementById(id);

  if (field) {
    field.value =
      value === null || value === undefined
        ? ""
        : value;
  }
}

/* =========================================================
   PUBLIC SWIT CONFIG API
   ========================================================= */

window.SWIT_CONFIG = {
  get: getSchoolConfiguration,
  save: saveSchoolConfiguration,
  update: updateSchoolConfiguration,
  clear: clearSchoolConfiguration,
  validate: validateSchoolConfiguration,
  isConfigured: isSchoolConfigured,
  readForm: readSchoolSetupForm,
  loadForm: loadSchoolConfigurationIntoForm
};

console.log(
  "SWIT School Configuration Engine loaded."
);
