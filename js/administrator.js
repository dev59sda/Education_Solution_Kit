(function () {
  "use strict";

  function initializeAdministrator() {
    const loginPanel =
      document.getElementById("administratorLoginPanel");

    const controlPanel =
      document.getElementById("administratorControlPanel");

    const schoolName =
      document.getElementById("administratorSchoolName");

    const password =
      document.getElementById("administratorPassword");

    const loginButton =
      document.getElementById("administratorLoginButton");

    const logoutButton =
      document.getElementById("administratorLogoutButton");

    const clearButton =
      document.getElementById("administratorClearButton");

    const message =
      document.getElementById("administratorMessage");

    if (
      !loginPanel ||
      !controlPanel ||
      !schoolName ||
      !password ||
      !loginButton ||
      !logoutButton ||
      !clearButton ||
      !message
    ) {
      return;
    }

    function showLogin() {
      loginPanel.style.display = "block";
      controlPanel.style.display = "none";
    }

    function showControlCenter() {
      loginPanel.style.display = "none";
      controlPanel.style.display = "block";
    }

    function refreshAccess() {
      if (
        window.SWIT_ADMIN_AUTH &&
        window.SWIT_ADMIN_AUTH.isLoggedIn()
      ) {
        showControlCenter();
      } else {
        showLogin();
      }
    }

    loginButton.addEventListener("click", function () {
      const school = schoolName.value.trim();
      const pass = password.value;

      message.textContent = "";

      if (!school || !pass) {
        message.textContent =
          "Enter the school name and administrator password.";
        return;
      }

      const result =
        window.SWIT_ADMIN_AUTH.login(school, pass);

      message.textContent = result.message;

      if (result.success) {
        password.value = "";
        showControlCenter();
      }
    });

    logoutButton.addEventListener("click", function () {
      window.SWIT_ADMIN_AUTH.logout();

      message.textContent =
        "Administrator logged out successfully.";

      showLogin();
    });

    clearButton.addEventListener("click", function () {
      if (
        !window.SWIT_ADMIN_AUTH ||
        !window.SWIT_ADMIN_AUTH.isLoggedIn()
      ) {
        message.textContent =
          "Administrator login is required.";

        showLogin();
        return;
      }

      const confirmed = window.confirm(
        "CLEAR GENERATED DATA?\n\n" +
        "This removes generated Automatic Allocation, " +
        "Conflict Detection and Final Timetable data.\n\n" +
        "It will NOT delete:\n" +
        "• School Time Structure\n" +
        "• Teachers\n" +
        "• Classes\n" +
        "• Subjects\n" +
        "• Subject Allocations\n\n" +
        "Do you want to continue?"
      );

      if (!confirmed) {
        return;
      }

      if (
        !window.SWIT_ADMIN ||
        typeof window.SWIT_ADMIN.clearGeneratedRecords !==
          "function"
      ) {
        message.textContent =
          "Administrator clearing tool is unavailable.";
        return;
      }

      window.SWIT_ADMIN.clearGeneratedRecords();

      message.textContent =
        "Generated timetable data cleared successfully.";
    });

    refreshAccess();
  }

  window.SWIT_ADMINISTRATOR = {
    initialize: initializeAdministrator
  };

  document.addEventListener(
    "DOMContentLoaded",
    initializeAdministrator
  );

})();
