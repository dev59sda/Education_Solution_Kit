/* =========================================================
   SWIT — SPECIAL ACTIVITIES
   Smart Timetable Activity Manager
   OPTION C
   Administrator chooses:
   WHAT + DAY + PERIOD
   SWIT calculates actual clock time from timetable config.
   ========================================================= */

"use strict";

/* =========================================================
   DATA
   ========================================================= */

const SWIT_SPECIAL_ACTIVITIES = {
  activities: [],
  initialized: false
};

const SWIT_ACTIVITY_TYPES = [
  "Assembly",
  "Sports",
  "Clubs",
  "Cultural Activity",
  "Examination",
  "Other"
];

const SWIT_ACTIVITY_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday"
];

/* =========================================================
   STORAGE
   ========================================================= */

function persistSpecialActivities() {
  try {
    const configuration =
      typeof getSchoolConfiguration === "function"
        ? getSchoolConfiguration()
        : null;

    if (!configuration) {
      return;
    }

    configuration.specialActivities =
      JSON.parse(
        JSON.stringify(
          SWIT_SPECIAL_ACTIVITIES.activities
        )
      );

    if (typeof saveSchoolConfiguration === "function") {
      saveSchoolConfiguration(configuration);
    }

  } catch (error) {
    console.error(
      "SWIT: Could not save Special Activities.",
      error
    );
  }
}

/* =========================================================
   INITIALIZE
   ========================================================= */

function initializeSpecialActivities() {

  if (SWIT_SPECIAL_ACTIVITIES.initialized) {
    return;
  }

  const addButton =
    document.getElementById(
      "addSpecialActivity"
    );

  if (addButton) {
    addButton.addEventListener(
      "click",
      addSpecialActivity
    );
  }

  renderSpecialActivities();

  SWIT_SPECIAL_ACTIVITIES.initialized = true;

  console.log(
    "SWIT Special Activities initialized."
  );
}

/* =========================================================
   ADD ACTIVITY
   ========================================================= */

function addSpecialActivity() {

  const container =
    document.getElementById(
      "specialActivitiesContainer"
    );

  if (!container) {
    console.error(
      "SWIT: Special Activities container not found."
    );
    return;
  }

  const activity = {

    id:
      "ACT-" +
      Date.now().toString(36) +
      Math.random()
        .toString(36)
        .slice(2, 7),

    name: "",

    type: "Other",

    day: "Monday",

    period: 1,

    /*
      IMPORTANT:
      Clock time is NOT stored as authoritative data.
      SWIT calculates it from the timetable configuration.
    */

    startTime: "",

    endTime: "",

    appliesTo: "All Classes"
  };

  SWIT_SPECIAL_ACTIVITIES.activities.push(
    activity
  );

  persistSpecialActivities();

  renderSpecialActivities();

  console.log(
    "SWIT: Special activity added.",
    activity
  );
}

/* =========================================================
   RENDER ACTIVITIES
   ========================================================= */

function renderSpecialActivities() {

  const container =
    document.getElementById(
      "specialActivitiesContainer"
    );

  if (!container) {
    return;
  }

  container.innerHTML = "";

  if (
    SWIT_SPECIAL_ACTIVITIES.activities.length === 0
  ) {

    const emptyMessage =
      document.createElement("p");

    emptyMessage.textContent =
      "No special activities added.";

    emptyMessage.className =
      "special-activities-empty";

    container.appendChild(
      emptyMessage
    );

    return;
  }

  SWIT_SPECIAL_ACTIVITIES.activities.forEach(
    function (activity) {

      container.appendChild(
        createActivityRow(activity)
      );

    }
  );
}

/* =========================================================
   CREATE ACTIVITY ROW
   ========================================================= */

function createActivityRow(activity) {

  const row =
    document.createElement("div");

  row.className =
    "special-activity-row";

  row.dataset.activityId =
    activity.id;

  row.style.display = "grid";

  row.style.gridTemplateColumns =
    "1.5fr 1.2fr 1.2fr 1fr 1.2fr auto";

  row.style.gap = "10px";

  row.style.alignItems = "end";

  row.style.marginBottom = "12px";

  /* =====================================================
     NAME
     ===================================================== */

  const nameField =
    createField(
      "Activity",
      "text"
    );

  nameField.input.value =
    activity.name;

  nameField.input.placeholder =
    "e.g. Sports";

  nameField.input.addEventListener(
    "input",
    function () {

      activity.name =
        nameField.input.value;

      persistSpecialActivities();

    }
  );

  row.appendChild(
    nameField.wrapper
  );

  /* =====================================================
     TYPE
     ===================================================== */

  const typeField =
    createSelectField(
      "Type",
      SWIT_ACTIVITY_TYPES,
      activity.type
    );

  typeField.select.addEventListener(
    "change",
    function () {

      activity.type =
        typeField.select.value;

      persistSpecialActivities();

    }
  );

  row.appendChild(
    typeField.wrapper
  );

  /* =====================================================
     DAY
     ===================================================== */

  const dayField =
    createSelectField(
      "Day",
      SWIT_ACTIVITY_DAYS,
      activity.day
    );

  dayField.select.addEventListener(
    "change",
    function () {

      activity.day =
        dayField.select.value;

      persistSpecialActivities();

    }
  );

  row.appendChild(
    dayField.wrapper
  );

  /* =====================================================
     PERIOD
     ===================================================== */

  const periodField =
    createNumberField(
      "Period",
      1,
      20,
      activity.period
    );

  periodField.input.addEventListener(
    "change",
    function () {

      const value =
        Number(
          periodField.input.value
        );

      activity.period =
        Number.isFinite(value) &&
        value > 0
          ? value
          : 1;

      persistSpecialActivities();

    }
  );

  row.appendChild(
    periodField.wrapper
  );

  /* =====================================================
     APPLIES TO
     ===================================================== */

  const appliesField =
    createField(
      "Applies To",
      "text"
    );

  appliesField.input.value =
    activity.appliesTo;

  appliesField.input.placeholder =
    "All Classes / JSS / JSS1A";

  appliesField.input.addEventListener(
    "input",
    function () {

      activity.appliesTo =
        appliesField.input.value;

      persistSpecialActivities();

    }
  );

  row.appendChild(
    appliesField.wrapper
  );

  /* =====================================================
     REMOVE
     ===================================================== */

  const deleteButton =
    document.createElement("button");

  deleteButton.type =
    "button";

  deleteButton.textContent =
    "REMOVE";

  deleteButton.className =
    "danger-button";

  deleteButton.addEventListener(
    "click",
    function () {

      removeSpecialActivity(
        activity.id
      );

    }
  );

  row.appendChild(
    deleteButton
  );

  return row;
}

/* =========================================================
   FIELD HELPERS
   ========================================================= */

function createField(
  labelText,
  inputType
) {

  const wrapper =
    document.createElement("div");

  wrapper.className =
    "form-field";

  const label =
    document.createElement("label");

  label.textContent =
    labelText;

  const input =
    document.createElement("input");

  input.type =
    inputType;

  wrapper.appendChild(
    label
  );

  wrapper.appendChild(
    input
  );

  return {
    wrapper,
    input
  };
}

/* =========================================================
   SELECT FIELD
   ========================================================= */

function createSelectField(
  labelText,
  options,
  selectedValue
) {

  const wrapper =
    document.createElement("div");

  wrapper.className =
    "form-field";

  const label =
    document.createElement("label");

  label.textContent =
    labelText;

  const select =
    document.createElement("select");

  options.forEach(
    function (optionValue) {

      const option =
        document.createElement("option");

      option.value =
        optionValue;

      option.textContent =
        optionValue;

      if (
        optionValue ===
        selectedValue
      ) {
        option.selected =
          true;
      }

      select.appendChild(
        option
      );
    }
  );

  wrapper.appendChild(
    label
  );

  wrapper.appendChild(
    select
  );

  return {
    wrapper,
    select
  };
}

/* =========================================================
   NUMBER FIELD
   ========================================================= */

function createNumberField(
  labelText,
  min,
  max,
  value
) {

  const wrapper =
    document.createElement("div");

  wrapper.className =
    "form-field";

  const label =
    document.createElement("label");

  label.textContent =
    labelText;

  const input =
    document.createElement("input");

  input.type =
    "number";

  input.min =
    String(min);

  input.max =
    String(max);

  input.value =
    value;

  wrapper.appendChild(
    label
  );

  wrapper.appendChild(
    input
  );

  return {
    wrapper,
    input
  };
}

/* =========================================================
   REMOVE ACTIVITY
   ========================================================= */

function removeSpecialActivity(id) {

  SWIT_SPECIAL_ACTIVITIES.activities =
    SWIT_SPECIAL_ACTIVITIES.activities.filter(
      function (activity) {
        return activity.id !== id;
      }
    );

  persistSpecialActivities();

  renderSpecialActivities();

  console.log(
    "SWIT: Special activity removed.",
    id
  );
}

/* =========================================================
   GET ACTIVITIES
   ========================================================= */

function getSpecialActivities() {

  return JSON.parse(
    JSON.stringify(
      SWIT_SPECIAL_ACTIVITIES.activities
    )
  );
}

/* =========================================================
   LOAD ACTIVITIES
   ========================================================= */

function loadSpecialActivities(
  activities
) {

  if (!Array.isArray(activities)) {

    SWIT_SPECIAL_ACTIVITIES.activities =
      [];

  } else {

    SWIT_SPECIAL_ACTIVITIES.activities =
      JSON.parse(
        JSON.stringify(
          activities
        )
      );

  }

  renderSpecialActivities();
}

/* =========================================================
   PUBLIC API
   ========================================================= */

window.SWIT_SPECIAL_ACTIVITIES = {

  initialize:
    initializeSpecialActivities,

  add:
    addSpecialActivity,

  remove:
    removeSpecialActivity,

  render:
    renderSpecialActivities,

  get:
    getSpecialActivities,

  load:
    loadSpecialActivities
};

/* =========================================================
   START
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  function () {

    initializeSpecialActivities();

  }
);

console.log(
  "SWIT Special Activities module loaded."
);
