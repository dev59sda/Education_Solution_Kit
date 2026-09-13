/* =========================================================
   SWIT — APPLICATION CONTROLLER
   =========================================================

   Responsibility:
   - Control SWIT section navigation.
   - Show one application section at a time.
   - Keep application navigation separate from engines.

   Engines and modules:
   - schoolConfig.js
   - schoolSetup.js
   - timeEngine.js
   - future management modules
   ========================================================= */

(function () {

  "use strict";

  /* =======================================================
     SHOW SECTION
     ======================================================= */

  function showSection(sectionId) {

    if (!sectionId) {
      return;
    }

    const sections =
      document.querySelectorAll(
        ".app-section"
      );

    sections.forEach(
      function (section) {

        section.style.display =
          section.id === sectionId
            ? "block"
            : "none";

      }
    );

    const buttons =
      document.querySelectorAll(
        "#switNavigation [data-section]"
      );

    buttons.forEach(
      function (button) {

        const active =
          button.dataset.section === sectionId;

        button.classList.toggle(
          "active",
          active
        );

      }
    );
  }

  /* =======================================================
     NAVIGATION
     ======================================================= */

  function initializeNavigation() {

    const navigation =
      document.getElementById(
        "switNavigation"
      );

    if (!navigation) {
      console.warn(
        "SWIT: Navigation container not found."
      );

      return;
    }

    navigation.addEventListener(
      "click",
      function (event) {

        const button =
          event.target.closest(
            "[data-section]"
          );

        if (!button) {
          return;
        }

        showSection(
          button.dataset.section
        );

      }
    );

    const firstSection =
      document.querySelector(
        ".app-section"
      );

    if (firstSection) {
      showSection(
        firstSection.id
      );
    }

  }

  /* =======================================================
     INITIALIZE APPLICATION
     ======================================================= */

  function initializeApp() {

    initializeNavigation();

    console.log(
      "SWIT Application Controller initialized."
    );

  }

  /* =======================================================
     PUBLIC API
     ======================================================= */

  window.SWIT_APP = {
    initialize:
      initializeApp,

    showSection:
      showSection
  };

  /* =======================================================
     START AFTER DOM IS READY
     ======================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    initializeApp
  );

})();
