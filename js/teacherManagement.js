/* =========================================================
   SWIT — TEACHER MANAGEMENT MACHINE
   =========================================================

   Responsibility:
   - Store teacher records.
   - Add, update, remove, and retrieve teachers.
   - Persist teacher data locally.
   - Provide a clean API for future SWIT engines.

   Does NOT:
   - Allocate subjects.
   - Allocate classes.
   - Generate timetables.
   - Detect conflicts.

   Those responsibilities belong to later machines.
   ========================================================= */

(function () {

  "use strict";

  /* =======================================================
     STORAGE
     ======================================================= */

  const TEACHER_STORAGE_KEY =
    "switTeachers";

  let teachers = [];
  let editingTeacherId = null;


  /* =======================================================
     ID GENERATOR
     ======================================================= */

  function generateTeacherId() {

    return (
      "T" +
      Date.now().toString(36).toUpperCase()
    );

  }


  /* =======================================================
     NORMALIZE TEACHER
     ======================================================= */

  function normalizeTeacher(teacher) {

    if (!teacher || typeof teacher !== "object") {
      return null;
    }

    const name =
      typeof teacher.name === "string"
        ? teacher.name.trim()
        : "";

    if (!name) {
      return null;
    }

    return {

      id:
        typeof teacher.id === "string" &&
        teacher.id.trim()
          ? teacher.id.trim()
          : generateTeacherId(),

      name: name,

      code:
        typeof teacher.code === "string"
          ? teacher.code.trim()
          : "",

      subjects:
        Array.isArray(teacher.subjects)
          ? teacher.subjects
              .filter(function (subject) {
                return (
                  typeof subject === "string" &&
                  subject.trim() !== ""
                );
              })
              .map(function (subject) {
                return subject.trim();
              })
          : [],

      classes:
        Array.isArray(teacher.classes)
          ? teacher.classes
              .filter(function (className) {
                return (
                  typeof className === "string" &&
                  className.trim() !== ""
                );
              })
              .map(function (className) {
                return className.trim();
              })
          : [],

      status:
        teacher.status === "inactive"
          ? "inactive"
          : "active"

    };

  }


  /* =======================================================
     LOAD
     ======================================================= */

  function loadTeachers() {

    try {

      const saved =
        localStorage.getItem(
          TEACHER_STORAGE_KEY
        );

      if (!saved) {

        teachers = [];

        return teachers;
      }

      const parsed =
        JSON.parse(saved);

      if (!Array.isArray(parsed)) {

        teachers = [];

        return teachers;
      }

      teachers =
        parsed
          .map(normalizeTeacher)
          .filter(Boolean);

      return teachers;

    } catch (error) {

      console.error(
        "SWIT: Unable to load teacher data.",
        error
      );

      teachers = [];

      return teachers;

    }

  }


  /* =======================================================
     SAVE
     ======================================================= */

  function saveTeachers() {

    try {

      localStorage.setItem(
        TEACHER_STORAGE_KEY,
        JSON.stringify(teachers)
      );

      return true;

    } catch (error) {

      console.error(
        "SWIT: Unable to save teacher data.",
        error
      );

      return false;

    }

  }


  /* =======================================================
     GET ALL
     ======================================================= */

  function getTeachers() {

    return teachers.map(function (teacher) {

      return {

        id: teacher.id,

        name: teacher.name,

        code: teacher.code,

        subjects: [...teacher.subjects],

        classes: [...teacher.classes],

        status: teacher.status

      };

    });

  }


  /* =======================================================
     GET ONE
     ======================================================= */

  function getTeacher(id) {

    if (!id) {
      return null;
    }

    const teacher =
      teachers.find(function (item) {

        return item.id === id;

      });

    if (!teacher) {
      return null;
    }

    return {

      id: teacher.id,

      name: teacher.name,

      code: teacher.code,

      subjects: [...teacher.subjects],

      classes: [...teacher.classes],

      status: teacher.status

    };

  }


  /* =======================================================
     ADD TEACHER
     ======================================================= */

  function addTeacher(data) {

    const teacher =
      normalizeTeacher(data);

    if (!teacher) {

      return {

        success: false,

        message:
          "Teacher name is required.",

        teacher: null

      };

    }

    const duplicate =
      teachers.some(function (item) {

        return (
          item.name.toLowerCase() ===
          teacher.name.toLowerCase()
        );

      });

    if (duplicate) {

      return {

        success: false,

        message:
          "A teacher with this name already exists.",

        teacher: null

      };

    }

    teachers.push(teacher);

    const saved =
      saveTeachers();

    if (!saved) {

      teachers.pop();

      return {

        success: false,

        message:
          "Teacher could not be saved.",

        teacher: null

      };

    }

    return {

      success: true,

      message:
        "Teacher added successfully.",

      teacher: getTeacher(teacher.id)

    };

  }


  /* =======================================================
     UPDATE TEACHER
     ======================================================= */

  function updateTeacher(id, changes) {

    if (!id || !changes) {

      return {

        success: false,

        message:
          "Teacher ID and changes are required.",

        teacher: null

      };

    }

    const index =
      teachers.findIndex(function (teacher) {

        return teacher.id === id;

      });

    if (index === -1) {

      return {

        success: false,

        message:
          "Teacher not found.",

        teacher: null

      };

    }

    const current =
      teachers[index];

    const updated =
      normalizeTeacher({

        id: current.id,

        name:
          changes.name !== undefined
            ? changes.name
            : current.name,

        code:
          changes.code !== undefined
            ? changes.code
            : current.code,

        subjects:
          changes.subjects !== undefined
            ? changes.subjects
            : current.subjects,

        classes:
          changes.classes !== undefined
            ? changes.classes
            : current.classes,

        status:
          changes.status !== undefined
            ? changes.status
            : current.status

      });

    if (!updated) {

      return {

        success: false,

        message:
          "Teacher name is required.",

        teacher: null

      };

    }

    const duplicate =
      teachers.some(function (teacher, itemIndex) {

        return (
          itemIndex !== index &&
          teacher.name.toLowerCase() ===
          updated.name.toLowerCase()
        );

      });

    if (duplicate) {

      return {

        success: false,

        message:
          "Another teacher already has this name.",

        teacher: null

      };

    }

    teachers[index] =
      updated;

    const saved =
      saveTeachers();

    if (!saved) {

      teachers[index] =
        current;

      return {

        success: false,

        message:
          "Teacher changes could not be saved.",

        teacher: null

      };

    }

    return {

      success: true,

      message:
        "Teacher updated successfully.",

      teacher:
        getTeacher(id)

    };

  }


  /* =======================================================
     REMOVE TEACHER
     ======================================================= */

  function removeTeacher(id) {

    if (!id) {

      return {

        success: false,

        message:
          "Teacher ID is required."

      };

    }

    const index =
      teachers.findIndex(function (teacher) {

        return teacher.id === id;

      });

    if (index === -1) {

      return {

        success: false,

        message:
          "Teacher not found."

      };

    }

    const removed =
      teachers.splice(index, 1)[0];

    const saved =
      saveTeachers();

    if (!saved) {

      teachers.splice(
        index,
        0,
        removed
      );

      return {

        success: false,

        message:
          "Teacher could not be removed."

      };

    }

    return {

      success: true,

      message:
        "Teacher removed successfully."

    };

  }


  /* =======================================================
     CLEAR ALL
     ======================================================= */

  function clearTeachers() {

    const previous =
      [...teachers];

    teachers = [];

    const saved =
      saveTeachers();

    if (!saved) {

      teachers =
        previous;

      return false;
    }

    return true;

  }


  /* =======================================================
     INITIALIZE
     ======================================================= */

  function initializeTeacherManagement() {

    loadTeachers();

    console.log(
      "SWIT Teacher Management Machine initialized."
    );

    if (document.getElementById(
      "teacherManagementContainer"
    )) {
      renderTeacherManagement();
    }

  }


  /* =======================================================
     TEACHER MANAGEMENT USER INTERFACE
     ======================================================= */

  function createElement(tag, className, text) {

    const element =
      document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = text;
    }

    return element;
  }


  function renderTeacherManagement() {

    const container =
      document.getElementById(
        "teacherManagementContainer"
      );

    if (!container) {
      return;
    }

    container.innerHTML = "";

    /* =====================================================
       COMMAND CENTER
       ===================================================== */

    const wrapper =
      createElement(
        "div",
        "teacher-management"
      );

    const heading =
      createElement(
        "div",
        "teacher-management-header"
      );

    const title =
      createElement(
        "h3",
        "",
        "Teacher Command Center"
      );

    const description =
      createElement(
        "p",
        "",
        "Add, manage and maintain teacher records."
      );

    heading.appendChild(title);
    heading.appendChild(description);
    wrapper.appendChild(heading);


    /* =====================================================
       FORM
       ===================================================== */

    const form =
      createElement(
        "form",
        "teacher-form"
      );

    form.id =
      "teacherManagementForm";

    form.noValidate = true;


    const grid =
      createElement(
        "div",
        "form-grid"
      );


    /* Teacher Name */

    const nameBox =
      createElement("div");

    const nameLabel =
      createElement(
        "label",
        "",
        "Teacher Name"
      );

    nameLabel.htmlFor =
      "teacherName";

    const nameInput =
      document.createElement("input");

    nameInput.type = "text";
    nameInput.id = "teacherName";
    nameInput.name = "teacherName";
    nameInput.placeholder =
      "Enter teacher name";
    nameInput.autocomplete =
      "off";

    nameBox.appendChild(nameLabel);
    nameBox.appendChild(nameInput);


    /* Teacher Code */

    const codeBox =
      createElement("div");

    const codeLabel =
      createElement(
        "label",
        "",
        "Teacher Code"
      );

    codeLabel.htmlFor =
      "teacherCode";

    const codeInput =
      document.createElement("input");

    codeInput.type = "text";
    codeInput.id = "teacherCode";
    codeInput.name = "teacherCode";
    codeInput.placeholder =
      "Optional teacher code";
    codeInput.autocomplete =
      "off";

    codeBox.appendChild(codeLabel);
    codeBox.appendChild(codeInput);


    /* Status */

    const statusBox =
      createElement("div");

    const statusLabel =
      createElement(
        "label",
        "",
        "Status"
      );

    statusLabel.htmlFor =
      "teacherStatus";

    const statusSelect =
      document.createElement("select");

    statusSelect.id =
      "teacherStatus";

    statusSelect.name =
      "teacherStatus";

    const activeOption =
      document.createElement("option");

    activeOption.value = "active";
    activeOption.textContent = "Active";

    const inactiveOption =
      document.createElement("option");

    inactiveOption.value = "inactive";
    inactiveOption.textContent = "Inactive";

    statusSelect.appendChild(
      activeOption
    );

    statusSelect.appendChild(
      inactiveOption
    );

    statusBox.appendChild(statusLabel);
    statusBox.appendChild(statusSelect);


    grid.appendChild(nameBox);
    grid.appendChild(codeBox);
    grid.appendChild(statusBox);


    /* =====================================================
       ACTIONS
       ===================================================== */

    const actions =
      createElement(
        "div",
        "teacher-form-actions"
      );

    const saveButton =
      document.createElement("button");

    saveButton.type = "submit";
    saveButton.id =
      "saveTeacherButton";
    saveButton.textContent =
      "ADD TEACHER";

    const cancelButton =
      document.createElement("button");

    cancelButton.type = "button";
    cancelButton.id = "cancelTeacherEditButton";
    cancelButton.textContent = "CANCEL EDIT";
    cancelButton.style.display = "none";

    actions.appendChild(
      saveButton
    );

    actions.appendChild(
      cancelButton
    );

    form.appendChild(grid);
    form.appendChild(actions);

    wrapper.appendChild(form);


    /* =====================================================
       MESSAGE
       ===================================================== */

    const message =
      createElement(
        "p",
        "teacher-message"
      );

    message.id =
      "teacherManagementMessage";

    wrapper.appendChild(message);


    /* =====================================================
       RECORDS
       ===================================================== */

    const recordsHeader =
      createElement(
        "div",
        "teacher-records-header"
      );

    const recordsTitle =
      createElement(
        "h3",
        "",
        "Teacher Records"
      );

    recordsHeader.appendChild(
      recordsTitle
    );

    wrapper.appendChild(
      recordsHeader
    );


    const tableContainer =
      createElement(
        "div",
        "timetable-container"
      );

    const table =
      document.createElement("table");

    table.id =
      "teacherRecordsTable";


    const thead =
      document.createElement("thead");

    const headerRow =
      document.createElement("tr");

    [
      "Teacher",
      "Code",
      "Status",
      "Actions"
    ].forEach(function (headingText) {

      const th =
        document.createElement("th");

      th.textContent =
        headingText;

      headerRow.appendChild(th);

    });

    thead.appendChild(
      headerRow
    );


    const tbody =
      document.createElement("tbody");

    tbody.id =
      "teacherRecordsBody";

    table.appendChild(thead);
    table.appendChild(tbody);

    tableContainer.appendChild(table);

    wrapper.appendChild(
      tableContainer
    );

    container.appendChild(
      wrapper
    );


    /* =====================================================
       FORM SUBMISSION
       ===================================================== */

    form.addEventListener(
      "submit",
      function (event) {

        event.preventDefault();

        let result;

        const teacherData = {

          name:
            nameInput.value,

          code:
            codeInput.value,

          status:
            statusSelect.value

        };

        if (editingTeacherId) {

          result =
            updateTeacher(
              editingTeacherId,
              teacherData
            );

        } else {

          result =
            addTeacher(
              teacherData
            );

        }

        message.textContent =
          result.message;

        message.className =
          result.success
            ? "success teacher-message"
            : "error teacher-message";

        if (result.success) {

          editingTeacherId = null;

          form.reset();

          statusSelect.value =
            "active";

          saveButton.textContent =
            "ADD TEACHER";

          cancelButton.style.display =
            "none";

          renderTeacherRecords();

        }

      }
    );


    cancelButton.addEventListener(
      "click",
      function () {

        editingTeacherId = null;

        form.reset();

        statusSelect.value =
          "active";

        saveButton.textContent =
          "ADD TEACHER";

        cancelButton.style.display =
          "none";

        message.textContent = "";
        message.className =
          "teacher-message";

      }
    );

    renderTeacherRecords();

  }


  /* =======================================================
     RENDER TEACHER RECORDS
     ======================================================= */

  function renderTeacherRecords() {

    const body =
      document.getElementById(
        "teacherRecordsBody"
      );

    if (!body) {
      return;
    }

    body.innerHTML = "";

    const records =
      getTeachers();

    if (records.length === 0) {

      const row =
        document.createElement("tr");

      const cell =
        document.createElement("td");

      cell.colSpan = 4;

      cell.textContent =
        "No teachers have been added yet.";

      row.appendChild(cell);
      body.appendChild(row);

      return;
    }


    records.forEach(function (teacher) {

      const row =
        document.createElement("tr");


      const nameCell =
        document.createElement("td");

      nameCell.textContent =
        teacher.name;


      const codeCell =
        document.createElement("td");

      codeCell.textContent =
        teacher.code || "—";


      const statusCell =
        document.createElement("td");

      statusCell.textContent =
        teacher.status === "active"
          ? "Active"
          : "Inactive";


      const actionsCell =
        document.createElement("td");


      const editButton =
        document.createElement("button");

      editButton.type =
        "button";

      editButton.textContent =
        "EDIT";

      editButton.dataset.teacherId =
        teacher.id;

      editButton.addEventListener(
        "click",
        function () {

          const selectedTeacher =
            getTeacher(
              teacher.id
            );

          if (!selectedTeacher) {
            return;
          }

          const nameInput =
            document.getElementById(
              "teacherName"
            );

          const codeInput =
            document.getElementById(
              "teacherCode"
            );

          const statusSelect =
            document.getElementById(
              "teacherStatus"
            );

          const saveButton =
            document.getElementById(
              "saveTeacherButton"
            );

          const cancelButton =
            document.getElementById(
              "cancelTeacherEditButton"
            );

          const message =
            document.getElementById(
              "teacherManagementMessage"
            );

          editingTeacherId =
            selectedTeacher.id;

          if (nameInput) {
            nameInput.value =
              selectedTeacher.name;
          }

          if (codeInput) {
            codeInput.value =
              selectedTeacher.code || "";
          }

          if (statusSelect) {
            statusSelect.value =
              selectedTeacher.status || "active";
          }

          if (saveButton) {
            saveButton.textContent =
              "UPDATE TEACHER";
          }

          if (cancelButton) {
            cancelButton.style.display =
              "inline-block";
          }

          if (message) {
            message.textContent =
              "Editing " +
              selectedTeacher.name +
              ".";

            message.className =
              "teacher-message";
          }

          if (nameInput) {
            nameInput.focus();
          }

        }
      );


      const removeButton =
        document.createElement("button");

      removeButton.type =
        "button";

      removeButton.textContent =
        "REMOVE";

      removeButton.dataset.teacherId =
        teacher.id;


      removeButton.addEventListener(
        "click",
        function () {

          const result =
            removeTeacher(
              teacher.id
            );

          const message =
            document.getElementById(
              "teacherManagementMessage"
            );

          if (message) {

            message.textContent =
              result.message;

            message.className =
              result.success
                ? "success teacher-message"
                : "error teacher-message";

          }

          if (result.success) {
            renderTeacherRecords();
          }

        }
      );


      actionsCell.appendChild(
        editButton
      );

      actionsCell.appendChild(
        removeButton
      );

      row.appendChild(nameCell);
      row.appendChild(codeCell);
      row.appendChild(statusCell);
      row.appendChild(actionsCell);

      body.appendChild(row);

    });

  }


  /* =======================================================
     PUBLIC UI API
     ======================================================= */

  function showTeacherManagement() {

    renderTeacherManagement();

  }


  /* =======================================================
     PUBLIC API
     ======================================================= */

  window.SWIT_TEACHERS = {

    initialize:
      initializeTeacherManagement,

    load:
      loadTeachers,

    save:
      saveTeachers,

    getAll:
      getTeachers,

    get:
      getTeacher,

    add:
      addTeacher,

    update:
      updateTeacher,

    remove:
      removeTeacher,

    clear:
      clearTeachers,

    render:
      renderTeacherManagement,

    show:
      showTeacherManagement

  };


  /* =======================================================
     START
     ======================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    initializeTeacherManagement
  );

})();
