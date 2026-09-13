(function () {
  "use strict";

  const ADMIN_KEY = "switAdministrator";

  function getAdministrator() {
    const saved = localStorage.getItem(ADMIN_KEY);

    if (!saved) {
      return null;
    }

    try {
      return JSON.parse(saved);
    } catch (error) {
      return null;
    }
  }

  function administratorExists() {
    return !!getAdministrator();
  }

  function createAdministrator(schoolName, administratorName, password) {
    schoolName = String(schoolName || "").trim();
    administratorName = String(administratorName || "").trim();
    password = String(password || "");

    if (!schoolName || !administratorName || !password) {
      return {
        success: false,
        message: "All administrator account fields are required."
      };
    }

    if (administratorExists()) {
      return {
        success: false,
        message: "An administrator account already exists."
      };
    }

    const administrator = {
      schoolName: schoolName,
      administratorName: administratorName,
      password: password,
      createdAt: new Date().toISOString(),
      activated: true
    };

    localStorage.setItem(
      ADMIN_KEY,
      JSON.stringify(administrator)
    );

    return {
      success: true,
      message: "Administrator account created successfully."
    };
  }

  function login(schoolName, password) {
    const administrator = getAdministrator();

    if (!administrator) {
      return {
        success: false,
        message: "No administrator account exists."
      };
    }

    if (
      String(schoolName || "").trim() !==
      administrator.schoolName
    ) {
      return {
        success: false,
        message: "School name is incorrect."
      };
    }

    if (String(password || "") !== administrator.password) {
      return {
        success: false,
        message: "Administrator password is incorrect."
      };
    }

    sessionStorage.setItem(
      "switAdministratorLoggedIn",
      "true"
    );

    return {
      success: true,
      message: "Administrator login successful."
    };
  }

  function isLoggedIn() {
    return sessionStorage.getItem(
      "switAdministratorLoggedIn"
    ) === "true";
  }

  function logout() {
    sessionStorage.removeItem(
      "switAdministratorLoggedIn"
    );
  }

  window.SWIT_ADMIN_AUTH = {
    getAdministrator: getAdministrator,
    administratorExists: administratorExists,
    createAdministrator: createAdministrator,
    login: login,
    isLoggedIn: isLoggedIn,
    logout: logout
  };

})();
