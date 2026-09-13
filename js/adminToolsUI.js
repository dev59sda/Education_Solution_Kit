(function () {
  "use strict";

  function initializeAdminTools() {
    const schoolName = document.getElementById("adminLoginSchoolName");
    const password = document.getElementById("adminLoginPassword");
    const loginButton = document.getElementById("adminLoginButton");
    const logoutButton = document.getElementById("adminLogoutButton");
    const clearButton = document.getElementById("clearGeneratedDataButton");
    const message = document.getElementById("adminToolsMessage");
    const loginPanel = document.getElementById("adminLoginPanel");
    const toolsPanel = document.getElementById("adminToolsPanel");

    if (
      !schoolName ||
      !password ||
      !loginButton ||
      !logoutButton ||
      !clearButton ||
      !message ||
      !loginPanel ||
      !toolsPanel
    ) {
      return;
    }

    function showTools() {
      loginPanel.style.display = "none";
      toolsPanel.style.display = "block";
    }

    function showLogin() {
      loginPanel.style.display = "block";
      toolsPanel.style.display = "none";
    }

    function refreshAccess() {
      if (
        window.SWIT_ADMIN_AUTH &&
        window.SWIT_ADMIN_AUTH.isLoggedIn()
      ) {
        showTools();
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

      const result = window.SWIT_ADMIN_AUTH.login(
        school,
        pass
      );

      message.textContent = result.message;

      if (result.success) {
        password.value = "";
        showTools();
      }
    });

    logoutButton.addEventListener("click", function () {
      window.SWIT_ADMIN_AUTH.logout();
      message.textContent = "Administrator logged out.";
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
        "This will remove generated Automatic Allocation, " +
        "Conflict Detection, and Final Timetable data.\n\n" +
        "School Time Structure, Teachers, Classes, Subjects, " +
        "and Subject Allocations will NOT be deleted.\n\n" +
        "Continue?"
      );

      if (!confirmed) {
        return;
      }

      if (
        !window.SWIT_ADMIN ||
        typeof window.SWIT_ADMIN.clearGeneratedRecords !== "function"
      ) {
        message.textContent =
          "Administrator clearing tool is not available.";
        return;
      }

      window.SWIT_ADMIN.clearGeneratedRecords();

      message.textContent =
        "Generated timetable data has been cleared successfully.";
    });

    refreshAccess();
  }

  window.SWIT_ADMIN_TOOLS_UI = {
    initialize: initializeAdminTools
  };

  document.addEventListener(
    "DOMContentLoaded",
    initializeAdminTools
  );

})();
