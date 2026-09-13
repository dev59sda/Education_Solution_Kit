/* =========================================================
   SWIT — CLASS MANAGEMENT MACHINE
   =========================================================

   Responsibility:
   - Store class records.
   - Add classes.
   - Update classes.
   - Remove classes.
   - Retrieve classes.
   - Persist class data locally.

   This machine does NOT:
   - allocate subjects
   - allocate teachers
   - generate timetables
   - detect conflicts

   Those responsibilities belong to future SWIT engines.
   ========================================================= */

(function () {

  "use strict";


  /* =======================================================
     STORAGE
     ======================================================= */

  const CLASS_STORAGE_KEY =
    "switClasses";


  /* =======================================================
     INTERNAL STATE
     ======================================================= */

  let classes = [];


  /* =======================================================
     ID GENERATOR
     ======================================================= */

  function generateClassId() {

    return (
      "C" +
      Date.now().toString(36) +
      Math.random()
        .toString(36)
        .substring(2, 7)
    ).toUpperCase();

  }


  /* =======================================================
     NORMALIZE CLASS
     ======================================================= */

  function normalizeClass(data) {

    if (!data || typeof data !== "object") {
      return null;
    }


    const name =
      typeof data.name === "string"
        ? data.name.trim()
        : "";


    if (!name) {
      return null;
    }


    const code =
      typeof data.code === "string"
        ? data.code.trim()
        : "";


    const level =
      typeof data.level === "string"
        ? data.level.trim()
        : "";


    const status =
      data.status === "inactive"
        ? "inactive"
        : "active";


    return {

      id:
        data.id ||
        generateClassId(),

      name:
        name,

      code:
        code,

      level:
        level,

      status:
        status

    };

  }


  /* =======================================================
     LOAD CLASSES
     ======================================================= */

  function loadClasses() {

    try {

      const stored =
        localStorage.getItem(
          CLASS_STORAGE_KEY
        );


      if (!stored) {

        classes = [];

        return classes;

      }


      const parsed =
        JSON.parse(stored);


      if (!Array.isArray(parsed)) {

        classes = [];

        return classes;

      }


      classes =
        parsed
          .map(normalizeClass)
          .filter(Boolean);


      return classes;

    } catch (error) {

      console.error(
        "SWIT: Could not load class records.",
        error
      );

      classes = [];

      return classes;

    }

  }


  /* =======================================================
     SAVE CLASSES
     ======================================================= */

  function saveClasses() {

    try {

      localStorage.setItem(
        CLASS_STORAGE_KEY,
        JSON.stringify(classes)
      );

      return true;

    } catch (error) {

      console.error(
        "SWIT: Could not save class records.",
        error
      );

      return false;

    }

  }


  /* =======================================================
     GET ALL CLASSES
     ======================================================= */

  function getClasses() {

    return classes.map(function (classRecord) {

      return {
        ...classRecord
      };

    });

  }


  /* =======================================================
     GET ONE CLASS
     ======================================================= */

  function getClass(id) {

    if (!id) {
      return null;
    }


    const classRecord =
      classes.find(function (item) {

        return item.id === id;

      });


    if (!classRecord) {
      return null;
    }


    return {
      ...classRecord
    };

  }


  /* =======================================================
     ADD CLASS
     ======================================================= */

  function addClass(data) {

    const newClass =
      normalizeClass(data);


    if (!newClass) {

      return {

        success: false,

        message:
          "Class name is required.",

        classRecord: null

      };

    }


    const duplicate =
      classes.some(function (classRecord) {

        return (
          classRecord.name.toLowerCase() ===
          newClass.name.toLowerCase()
        );

      });


    if (duplicate) {

      return {

        success: false,

        message:
          "Another class already has this name.",

        classRecord: null

      };

    }


    classes.push(
      newClass
    );


    const saved =
      saveClasses();


    if (!saved) {

      classes.pop();

      return {

        success: false,

        message:
          "Class could not be saved.",

        classRecord: null

      };

    }


    return {

      success: true,

      message:
        "Class added successfully.",

      classRecord:
        getClass(newClass.id)

    };

  }


  /* =======================================================
     UPDATE CLASS
     ======================================================= */

  function updateClass(id, changes) {

    if (!id || !changes) {

      return {

        success: false,

        message:
          "Class ID and changes are required.",

        classRecord: null

      };

    }


    const index =
      classes.findIndex(function (classRecord) {

        return classRecord.id === id;

      });


    if (index === -1) {

      return {

        success: false,

        message:
          "Class not found.",

        classRecord: null

      };

    }


    const current =
      classes[index];


    const updated =
      normalizeClass({

        id:
          current.id,

        name:
          changes.name !== undefined
            ? changes.name
            : current.name,

        code:
          changes.code !== undefined
            ? changes.code
            : current.code,

        level:
          changes.level !== undefined
            ? changes.level
            : current.level,

        status:
          changes.status !== undefined
            ? changes.status
            : current.status

      });


    if (!updated) {

      return {

        success: false,

        message:
          "Class name is required.",

        classRecord: null

      };

    }


    const duplicate =
      classes.some(function (
        classRecord,
        itemIndex
      ) {

        return (
          itemIndex !== index &&
          classRecord.name.toLowerCase() ===
          updated.name.toLowerCase()
        );

      });


    if (duplicate) {

      return {

        success: false,

        message:
          "Another class already has this name.",

        classRecord: null

      };

    }


    classes[index] =
      updated;


    const saved =
      saveClasses();


    if (!saved) {

      classes[index] =
        current;


      return {

        success: false,

        message:
          "Class changes could not be saved.",

        classRecord: null

      };

    }


    return {

      success: true,

      message:
        "Class updated successfully.",

      classRecord:
        getClass(id)

    };

  }


  /* =======================================================
     REMOVE CLASS
     ======================================================= */

  function removeClass(id) {

    if (!id) {

      return {

        success: false,

        message:
          "Class ID is required.",

        classRecord: null

      };

    }


    const index =
      classes.findIndex(function (classRecord) {

        return classRecord.id === id;

      });


    if (index === -1) {

      return {

        success: false,

        message:
          "Class not found.",

        classRecord: null

      };

    }


    const removed =
      classes[index];


    classes.splice(
      index,
      1
    );


    const saved =
      saveClasses();


    if (!saved) {

      classes.splice(
        index,
        0,
        removed
      );


      return {

        success: false,

        message:
          "Class could not be removed.",

        classRecord: null

      };

    }


    return {

      success: true,

      message:
        "Class removed successfully.",

      classRecord:
        {
          ...removed
        }

    };

  }


  /* =======================================================
     CLEAR ALL CLASSES
     ======================================================= */

  function clearClasses() {

    const previous =
      classes.slice();


    classes = [];


    const saved =
      saveClasses();


    if (!saved) {

      classes =
        previous;

      return {

        success: false,

        message:
          "Class records could not be cleared."

      };

    }


    return {

      success: true,

      message:
        "All class records cleared."

    };

  }


  /* =======================================================
     INITIALIZE
     ======================================================= */

  function initialize() {

    loadClasses();

    console.log(
      "SWIT Class Management Machine initialized."
    );

  }


  /* =======================================================
     PUBLIC API
     ======================================================= */

  window.SWIT_CLASSES = {

    initialize:
      initialize,

    load:
      loadClasses,

    save:
      saveClasses,

    getAll:
      getClasses,

    get:
      getClass,

    add:
      addClass,

    update:
      updateClass,

    remove:
      removeClass,

    clear:
      clearClasses

  };


  /* =======================================================
     START
     ======================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );


})();


/* =========================================================
   CLASS COMMAND CENTER INTERFACE
   ========================================================= */

(function () {

  "use strict";

  let editingClassId = null;

  function el(tag, options = {}) {
    const element = document.createElement(tag);

    if (options.id) element.id = options.id;
    if (options.className) element.className = options.className;
    if (options.text !== undefined) element.textContent = options.text;
    if (options.type) element.type = options.type;
    if (options.name) element.name = options.name;
    if (options.value !== undefined) element.value = options.value;
    if (options.placeholder) element.placeholder = options.placeholder;

    return element;
  }

  function renderClassManagement() {

    const container =
      document.getElementById("classManagementContainer");

    if (!container) return;

    container.innerHTML = "";

    const wrapper =
      el("div", {
        className: "class-management"
      });

    wrapper.appendChild(
      el("h3", {
        text: "Class Command Center"
      })
    );

    wrapper.appendChild(
      el("p", {
        text: "Add, manage and maintain class records."
      })
    );

    const form =
      el("form", {
        id: "classManagementForm"
      });

    form.autocomplete = "off";

    const grid =
      el("div", {
        className: "form-grid"
      });

    function createField(
      labelText,
      inputId,
      type,
      placeholder
    ) {

      const field = el("div");

      const label =
        el("label", {
          text: labelText
        });

      label.htmlFor = inputId;

      const input =
        el("input", {
          id: inputId,
          type: type,
          name: inputId,
          placeholder: placeholder
        });

      field.appendChild(label);
      field.appendChild(input);

      return field;
    }

    grid.appendChild(
      createField(
        "Class Name",
        "className",
        "text",
        "Enter class name"
      )
    );

    grid.appendChild(
      createField(
        "Class Code",
        "classCode",
        "text",
        "Enter class code"
      )
    );

    grid.appendChild(
      createField(
        "Level",
        "classLevel",
        "text",
        "e.g. JSS 1, SS 2"
      )
    );

    const statusField = el("div");

    const statusLabel =
      el("label", {
        text: "Status"
      });

    statusLabel.htmlFor = "classStatus";

    const status =
      el("select", {
        id: "classStatus",
        name: "classStatus"
      });

    status.appendChild(
      el("option", {
        value: "active",
        text: "Active"
      })
    );

    status.appendChild(
      el("option", {
        value: "inactive",
        text: "Inactive"
      })
    );

    statusField.appendChild(statusLabel);
    statusField.appendChild(status);

    grid.appendChild(statusField);

    form.appendChild(grid);

    const actions = el("div");

    const saveButton =
      el("button", {
        id: "saveClassButton",
        type: "submit",
        text: "ADD CLASS"
      });

    const cancelButton =
      el("button", {
        id: "cancelClassEditButton",
        type: "button",
        text: "CANCEL EDIT"
      });

    cancelButton.style.display = "none";

    actions.appendChild(saveButton);
    actions.appendChild(cancelButton);

    form.appendChild(actions);

    form.appendChild(
      el("p", {
        id: "classManagementMessage"
      })
    );

    wrapper.appendChild(form);

    wrapper.appendChild(
      el("h3", {
        text: "Class Records"
      })
    );

    const table =
      el("table", {
        id: "classRecordsTable"
      });

    const thead = el("thead");
    const headerRow = el("tr");

    [
      "Class",
      "Code",
      "Level",
      "Status",
      "Actions"
    ].forEach(function (heading) {

      headerRow.appendChild(
        el("th", {
          text: heading
        })
      );

    });

    thead.appendChild(headerRow);

    const tbody =
      el("tbody", {
        id: "classRecordsBody"
      });

    table.appendChild(thead);
    table.appendChild(tbody);

    wrapper.appendChild(table);

    container.appendChild(wrapper);

    form.addEventListener(
      "submit",
      function (event) {

        event.preventDefault();

        const name =
          document.getElementById("className");

        const code =
          document.getElementById("classCode");

        const level =
          document.getElementById("classLevel");

        const classStatus =
          document.getElementById("classStatus");

        const message =
          document.getElementById(
            "classManagementMessage"
          );

        let result;

        if (editingClassId) {

          result =
            window.SWIT_CLASSES.update(
              editingClassId,
              {
                name: name.value,
                code: code.value,
                level: level.value,
                status: classStatus.value
              }
            );

        } else {

          result =
            window.SWIT_CLASSES.add(
              {
                name: name.value,
                code: code.value,
                level: level.value,
                status: classStatus.value
              }
            );

        }

        message.textContent =
          result.message;

        if (result.success) {

          editingClassId = null;

          form.reset();

          saveButton.textContent =
            "ADD CLASS";

          cancelButton.style.display =
            "none";

          renderClassRecords();

        }

      }
    );

    cancelButton.addEventListener(
      "click",
      function () {

        editingClassId = null;

        form.reset();

        saveButton.textContent =
          "ADD CLASS";

        cancelButton.style.display =
          "none";

        document.getElementById(
          "classManagementMessage"
        ).textContent =
          "Edit cancelled.";

      }
    );

    renderClassRecords();
  }


  function renderClassRecords() {

    const tbody =
      document.getElementById(
        "classRecordsBody"
      );

    if (!tbody) return;

    tbody.innerHTML = "";

    const records =
      window.SWIT_CLASSES.getAll();

    if (records.length === 0) {

      const row = el("tr");

      const cell =
        el("td", {
          text: "No classes have been added yet."
        });

      cell.colSpan = 5;

      row.appendChild(cell);
      tbody.appendChild(row);

      return;
    }

    records.forEach(function (classRecord) {

      const row = el("tr");

      row.appendChild(
        el("td", {
          text: classRecord.name
        })
      );

      row.appendChild(
        el("td", {
          text: classRecord.code || "—"
        })
      );

      row.appendChild(
        el("td", {
          text: classRecord.level || "—"
        })
      );

      row.appendChild(
        el("td", {
          text:
            classRecord.status === "active"
              ? "Active"
              : "Inactive"
        })
      );

      const actions =
        el("td");

      const editButton =
        el("button", {
          type: "button",
          text: "EDIT"
        });

      const removeButton =
        el("button", {
          type: "button",
          text: "REMOVE"
        });

      editButton.addEventListener(
        "click",
        function () {

          const selected =
            window.SWIT_CLASSES.get(
              classRecord.id
            );

          if (!selected) return;

          const name =
            document.getElementById("className");

          const code =
            document.getElementById("classCode");

          const level =
            document.getElementById("classLevel");

          const status =
            document.getElementById("classStatus");

          const saveButton =
            document.getElementById(
              "saveClassButton"
            );

          const cancelButton =
            document.getElementById(
              "cancelClassEditButton"
            );

          const message =
            document.getElementById(
              "classManagementMessage"
            );

          editingClassId =
            selected.id;

          name.value =
            selected.name;

          code.value =
            selected.code;

          level.value =
            selected.level;

          status.value =
            selected.status;

          saveButton.textContent =
            "UPDATE CLASS";

          cancelButton.style.display =
            "inline-block";

          message.textContent =
            "Editing " +
            selected.name +
            ".";

          name.focus();

        }
      );

      removeButton.addEventListener(
        "click",
        function () {

          const result =
            window.SWIT_CLASSES.remove(
              classRecord.id
            );

          const message =
            document.getElementById(
              "classManagementMessage"
            );

          if (message) {
            message.textContent =
              result.message;
          }

          if (
            editingClassId ===
            classRecord.id
          ) {
            editingClassId = null;
          }

          renderClassRecords();

        }
      );

      actions.appendChild(editButton);
      actions.appendChild(removeButton);

      row.appendChild(actions);

      tbody.appendChild(row);

    });
  }


  function showClassManagement() {

    if (
      window.SWIT_APP &&
      window.SWIT_APP.showSection
    ) {

      window.SWIT_APP.showSection(
        "classSection"
      );

    }

  }


  const existingAPI =
    window.SWIT_CLASSES || {};

  window.SWIT_CLASSES =
    Object.assign(
      {},
      existingAPI,
      {
        render: renderClassManagement,
        show: showClassManagement
      }
    );


  document.addEventListener(
    "DOMContentLoaded",
    function () {

      if (
        document.getElementById(
          "classManagementContainer"
        )
      ) {

        renderClassManagement();

      }

    }
  );

})();
