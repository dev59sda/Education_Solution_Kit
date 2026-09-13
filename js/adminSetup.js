(function () {
  "use strict";

  function initializeAdminSetup() {
    const schoolName = document.getElementById("adminSchoolName");
    const adminName = document.getElementById("adminName");
    const password = document.getElementById("adminPassword");
    const confirmPassword =
      document.getElementById("adminConfirmPassword");
    const createButton =
      document.getElementById("createAdminAccountButton");
    const message =
      document.getElementById("adminSetupMessage");

    if (
      !schoolName ||
      !adminName ||
      !password ||
      !confirmPassword ||
      !createButton ||
      !message
    ) {
      return;
    }

    createButton.addEventListener("click", function () {
      const school = schoolName.value.trim();
      const administrator = adminName.value.trim();
      const pass = password.value;
      const confirm = confirmPassword.value;

      message.textContent = "";

      if (!school || !administrator || !pass || !confirm) {
        message.textContent =
          "Please complete all administrator account fields.";
        return;
      }

      if (pass !== confirm) {
        message.textContent =
          "Passwords do not match.";
        return;
      }

      if (pass.length < 6) {
        message.textContent =
          "Password must contain at least 6 characters.";
        return;
      }

      if (
        !window.SWIT_ADMIN_AUTH ||
        typeof window.SWIT_ADMIN_AUTH.createAdministrator !== "function"
      ) {
        message.textContent =
          "Administrator authentication is not available.";
        return;
      }

      const result =
        window.SWIT_ADMIN_AUTH.createAdministrator(
          school,
          administrator,
          pass
        );

      message.textContent = result.message;

      if (result.success) {
        schoolName.disabled = true;
        adminName.disabled = true;
        password.disabled = true;
        confirmPassword.disabled = true;
        createButton.disabled = true;
      }
    });
  }

  window.SWIT_ADMIN_SETUP = {
    initialize: initializeAdminSetup
  };

  document.addEventListener(
    "DOMContentLoaded",
    initializeAdminSetup
  );

})();
