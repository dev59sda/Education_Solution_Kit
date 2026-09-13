/* =========================================================
   SWIT — SCHOOL SETUP CONTROLLER
   Universal Timetable Machine
   ========================================================= */

"use strict";

/*
  RESPONSIBILITY:

  SCHOOL SETUP FORM
        ↓
  READ ADMINISTRATOR DATA
        ↓
  VALIDATE DATA
        ↓
  SAVE TO SCHOOL CONFIGURATION
        ↓
  REFRESH SWIT DISPLAY

  This controller does NOT contain school-specific rules.
*/

const SWIT_SETUP = {
  initialized: false
};

/* =========================================================
   INITIALIZE
   ========================================================= */

function initializeSchoolSetup() {
  if (SWIT_SETUP.initialized) {
    return;
  }

  const saveButton =
    document.getElementById("saveSchoolSetup");

  if (saveButton) {
    saveButton.addEventListener(
      "click",
      handleSaveSchoolSetup
    );
  }

  if (
    window.SWIT_CONFIG &&
    typeof SWIT_CONFIG.loadForm === "function"
  ) {
    SWIT_CONFIG.loadForm();
  }

  SWIT_SETUP.initialized = true;

  console.log(
    "SWIT School Setup Controller initialized."
  );
}

/* =========================================================
   SAVE SCHOOL SETUP
   ========================================================= */

function handleSaveSchoolSetup(event) {
  if (event) {
    event.preventDefault();
  }

  if (
    !window.SWIT_CONFIG ||
    typeof SWIT_CONFIG.readForm !== "function"
  ) {
    console.error(
      "SWIT: School Configuration Engine is not available."
    );

    showSetupMessage(
      "SWIT configuration engine is not available.",
      "error"
    );

    return false;
  }

  const configuration =
    SWIT_CONFIG.readForm();

  const validation =
    SWIT_CONFIG.validate(configuration);

  if (!validation.valid) {
    showSetupValidationErrors(
      validation.errors
    );

    return false;
  }

  const savedConfiguration =
    SWIT_CONFIG.save(configuration);

  refreshSchoolIdentityDisplay(
    savedConfiguration
  );

  refreshDashboardDisplay(
    savedConfiguration
  );

  showSetupMessage(
    "School setup saved successfully.",
    "success"
  );

  console.log(
    "SWIT: School configuration saved.",
    savedConfiguration
  );

  return true;
}

/* =========================================================
   REFRESH HEADER IDENTITY
   ========================================================= */

function refreshSchoolIdentityDisplay(config) {
  setDisplayText(
    "displaySchoolName",
    config.schoolIdentity.schoolName
  );

  setDisplayText(
    "displayAcademicSession",
    config.schoolIdentity.academicSession
  );

  setDisplayText(
    "displayCurrentTerm",
    config.schoolIdentity.currentTerm
  );
}

/* =========================================================
   REFRESH DASHBOARD
   ========================================================= */

function refreshDashboardDisplay(config) {
  setDisplayText(
    "dashboardSchool",
    config.schoolIdentity.schoolName
  );

  setDisplayText(
    "dashboardSession",
    config.schoolIdentity.academicSession
  );

  setDisplayText(
    "dashboardTerm",
    config.schoolIdentity.currentTerm
  );

  setDisplayText(
    "dashboardSchoolDays",
    config.schoolDays.join(" – ")
  );
}

/* =========================================================
   DISPLAY TEXT SAFELY
   ========================================================= */

function setDisplayText(id, value) {
  const element =
    document.getElementById(id);

  if (!element) {
    return;
  }

  element.textContent =
    value === null ||
    value === undefined ||
    value === ""
      ? "Not configured"
      : String(value);
}

/* =========================================================
   SETUP MESSAGE
   ========================================================= */

function showSetupMessage(
  message,
  type = "info"
) {
  let messageBox =
    document.getElementById(
      "schoolSetupMessage"
    );

  if (!messageBox) {
    messageBox =
      document.createElement("div");

    messageBox.id =
      "schoolSetupMessage";

    const setupSection =
      document.getElementById(
        "schoolSetupSection"
      );

    if (setupSection) {
      setupSection.prepend(messageBox);
    } else {
      document.body.prepend(messageBox);
    }
  }

  messageBox.className =
    `setup-message ${type}`;

  messageBox.textContent = message;
}

/* =========================================================
   VALIDATION ERRORS
   ========================================================= */

function showSetupValidationErrors(errors) {
  if (!Array.isArray(errors)) {
    showSetupMessage(
      "Please check the school setup information.",
      "error"
    );

    return;
  }

  if (errors.length === 0) {
    return;
  }

  showSetupMessage(
    errors.join(" "),
    "error"
  );

  console.warn(
    "SWIT setup validation failed:",
    errors
  );
}

/* =========================================================
   LOAD SAVED SETUP
   ========================================================= */

function loadSavedSchoolSetup() {
  if (
    !window.SWIT_CONFIG ||
    typeof SWIT_CONFIG.get !== "function"
  ) {
    return;
  }

  const config =
    SWIT_CONFIG.get();

  if (
    typeof SWIT_CONFIG.loadForm === "function"
  ) {
    SWIT_CONFIG.loadForm();
  }

  refreshSchoolIdentityDisplay(config);
  refreshDashboardDisplay(config);
}

/* =========================================================
   START AFTER DOM IS READY
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  function () {
    initializeSchoolSetup();
    loadSavedSchoolSetup();
  }
);

/* =========================================================
   PUBLIC CONTROLLER API
   ========================================================= */

window.SWIT_SETUP = {
  initialize: initializeSchoolSetup,
  save: handleSaveSchoolSetup,
  load: loadSavedSchoolSetup
};

console.log(
  "SWIT School Setup Controller loaded."
);
