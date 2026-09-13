/* =========================================================
   SWIT — SUBJECT MANAGEMENT MACHINE
   =========================================================

   Responsibility:
   - Store subject records.
   - Add subjects.
   - Update subjects.
   - Remove subjects.
   - Retrieve subjects.
   - Persist subject data locally.

   This machine does NOT:
   - allocate subjects to classes
   - allocate subjects to teachers
   - generate timetables
   - detect conflicts

   Those responsibilities belong to future SWIT engines.
   ========================================================= */

(function () {

  "use strict";

  const SUBJECT_STORAGE_KEY =
    "switSubjects";

  let subjects = [];


  /* =========================================================
     SUBJECT ID
     ========================================================= */

  function generateSubjectId() {

    return (
      "S" +
      Date.now().toString(36) +
      Math.random()
        .toString(36)
        .substring(2, 7)
    ).toUpperCase();

  }


  /* =========================================================
     NORMALIZE SUBJECT
     ========================================================= */

  function normalizeSubject(data) {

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

    const category =
      typeof data.category === "string"
        ? data.category.trim()
        : "";

    const status =
      data.status === "inactive"
        ? "inactive"
        : "active";

    return {

      id:
        data.id ||
        generateSubjectId(),

      name:
        name,

      code:
        code,

      category:
        category,

      status:
        status

    };

  }


  /* =========================================================
     LOAD SUBJECTS
     ========================================================= */

  function loadSubjects() {

    try {

      const stored =
        localStorage.getItem(
          SUBJECT_STORAGE_KEY
        );

      if (!stored) {

        subjects = [];

        return subjects;

      }

      const parsed =
        JSON.parse(stored);

      if (!Array.isArray(parsed)) {

        subjects = [];

        return subjects;

      }

      subjects =
        parsed
          .map(normalizeSubject)
          .filter(Boolean);

      return subjects;

    } catch (error) {

      console.error(
        "SWIT: Could not load subject records.",
        error
      );

      subjects = [];

      return subjects;

    }

  }


  /* =========================================================
     SAVE SUBJECTS
     ========================================================= */

  function saveSubjects() {

    try {

      localStorage.setItem(
        SUBJECT_STORAGE_KEY,
        JSON.stringify(subjects)
      );

      return true;

    } catch (error) {

      console.error(
        "SWIT: Could not save subject records.",
        error
      );

      return false;

    }

  }


  /* =========================================================
     GET ALL SUBJECTS
     ========================================================= */

  function getSubjects() {

    return subjects.map(function (subject) {

      return {
        ...subject
      };

    });

  }


  /* =========================================================
     GET ONE SUBJECT
     ========================================================= */

  function getSubject(id) {

    if (!id) {
      return null;
    }

    const subject =
      subjects.find(function (item) {

        return item.id === id;

      });

    if (!subject) {
      return null;
    }

    return {
      ...subject
    };

  }


  /* =========================================================
     ADD SUBJECT
     ========================================================= */

  function addSubject(data) {

    const newSubject =
      normalizeSubject(data);

    if (!newSubject) {

      return {

        success: false,

        message:
          "Subject name is required.",

        subject: null

      };

    }

    const duplicate =
      subjects.some(function (subject) {

        return (
          subject.name.toLowerCase() ===
          newSubject.name.toLowerCase()
        );

      });

    if (duplicate) {

      return {

        success: false,

        message:
          "Another subject already has this name.",

        subject: null

      };

    }

    subjects.push(
      newSubject
    );

    const saved =
      saveSubjects();

    if (!saved) {

      subjects.pop();

      return {

        success: false,

        message:
          "Subject could not be saved.",

        subject: null

      };

    }

    return {

      success: true,

      message:
        "Subject added successfully.",

      subject:
        getSubject(newSubject.id)

    };

  }


  /* =========================================================
     UPDATE SUBJECT
     ========================================================= */

  function updateSubject(
    id,
    changes
  ) {

    if (!id || !changes) {

      return {

        success: false,

        message:
          "Subject ID and changes are required.",

        subject: null

      };

    }

    const index =
      subjects.findIndex(function (subject) {

        return subject.id === id;

      });

    if (index === -1) {

      return {

        success: false,

        message:
          "Subject not found.",

        subject: null

      };

    }

    const current =
      subjects[index];

    const updated =
      normalizeSubject({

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

        category:
          changes.category !== undefined
            ? changes.category
            : current.category,

        status:
          changes.status !== undefined
            ? changes.status
            : current.status

      });

    if (!updated) {

      return {

        success: false,

        message:
          "Subject name is required.",

        subject: null

      };

    }

    const duplicate =
      subjects.some(function (
        subject,
        itemIndex
      ) {

        return (

          itemIndex !== index &&

          subject.name.toLowerCase() ===
          updated.name.toLowerCase()

        );

      });

    if (duplicate) {

      return {

        success: false,

        message:
          "Another subject already has this name.",

        subject: null

      };

    }

    subjects[index] =
      updated;

    const saved =
      saveSubjects();

    if (!saved) {

      subjects[index] =
        current;

      return {

        success: false,

        message:
          "Subject changes could not be saved.",

        subject: null

      };

    }

    return {

      success: true,

      message:
        "Subject updated successfully.",

      subject:
        getSubject(id)

    };

  }


  /* =========================================================
     REMOVE SUBJECT
     ========================================================= */

  function removeSubject(id) {

    if (!id) {

      return {

        success: false,

        message:
          "Subject ID is required.",

        subject: null

      };

    }

    const index =
      subjects.findIndex(function (subject) {

        return subject.id === id;

      });

    if (index === -1) {

      return {

        success: false,

        message:
          "Subject not found.",

        subject: null

      };

    }

    const removed =
      subjects[index];

    subjects.splice(
      index,
      1
    );

    const saved =
      saveSubjects();

    if (!saved) {

      subjects.splice(
        index,
        0,
        removed
      );

      return {

        success: false,

        message:
          "Subject could not be removed.",

        subject: null

      };

    }

    return {

      success: true,

      message:
        "Subject removed successfully.",

      subject:
        {
          ...removed
        }

    };

  }


  /* =========================================================
     CLEAR SUBJECTS
     ========================================================= */

  function clearSubjects() {

    const previous =
      subjects.slice();

    subjects = [];

    const saved =
      saveSubjects();

    if (!saved) {

      subjects =
        previous;

      return {

        success: false,

        message:
          "Subject records could not be cleared."

      };

    }

    return {

      success: true,

      message:
        "All subject records cleared."

    };

  }


  /* =========================================================
     INITIALIZE
     ========================================================= */

  function initialize() {

    loadSubjects();

    console.log(
      "SWIT Subject Management Machine initialized."
    );

  }


  /* =========================================================
     PUBLIC API
     ========================================================= */

  window.SWIT_SUBJECTS = {

    initialize:
      initialize,

    load:
      loadSubjects,

    save:
      saveSubjects,

    getAll:
      getSubjects,

    get:
      getSubject,

    add:
      addSubject,

    update:
      updateSubject,

    remove:
      removeSubject,

    clear:
      clearSubjects

  };


  /* =========================================================
     DOM READY
     ========================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
/* =========================================================
   SUBJECT COMMAND CENTER INTERFACE
   ========================================================= */

(function () {

  "use strict";

  let editingSubjectId = null;


  function renderSubjectManagement() {

    const container =
      document.getElementById(
        "subjectManagementContainer"
      );

    if (!container) {
      return;
    }

    container.innerHTML = `
      <div class="subject-management">

        <h3>Subject Command Center</h3>

        <p>
          Add, manage and maintain subject records.
        </p>

        <form id="subjectManagementForm">

          <div class="form-grid">

            <div>
              <label for="subjectName">
                Subject Name
              </label>

              <input
                type="text"
                id="subjectName"
                placeholder="Enter subject name"
                required
              >
            </div>

            <div>
              <label for="subjectCode">
                Subject Code
              </label>

              <input
                type="text"
                id="subjectCode"
                placeholder="Enter subject code"
              >
            </div>

            <div>
              <label for="subjectCategory">
                Category
              </label>

              <input
                type="text"
                id="subjectCategory"
                placeholder="e.g. Science, Arts, Commercial"
              >
            </div>

            <div>
              <label for="subjectStatus">
                Status
              </label>

              <select id="subjectStatus">

                <option value="active">
                  Active
                </option>

                <option value="inactive">
                  Inactive
                </option>

              </select>
            </div>

          </div>

          <button
            type="submit"
            id="saveSubjectButton"
          >
            ADD SUBJECT
          </button>

          <button
            type="button"
            id="cancelSubjectEditButton"
            style="display:none;"
          >
            CANCEL EDIT
          </button>

          <p id="subjectManagementMessage"></p>

        </form>

        <h3>Subject Records</h3>

        <div class="table-container">

          <table id="subjectRecordsTable">

            <thead>
              <tr>
                <th>Subject</th>
                <th>Code</th>
                <th>Category</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody id="subjectRecordsBody"></tbody>

          </table>

        </div>

      </div>
    `;

    bindSubjectManagementEvents();

    renderSubjectRecords();

  }


  function bindSubjectManagementEvents() {

    const form =
      document.getElementById(
        "subjectManagementForm"
      );

    const cancelButton =
      document.getElementById(
        "cancelSubjectEditButton"
      );

    if (form) {

      form.addEventListener(
        "submit",
        function (event) {

          event.preventDefault();

          const name =
            document.getElementById(
              "subjectName"
            ).value;

          const code =
            document.getElementById(
              "subjectCode"
            ).value;

          const category =
            document.getElementById(
              "subjectCategory"
            ).value;

          const status =
            document.getElementById(
              "subjectStatus"
            ).value;

          let result;

          if (editingSubjectId) {

            result =
              window.SWIT_SUBJECTS.update(
                editingSubjectId,
                {
                  name: name,
                  code: code,
                  category: category,
                  status: status
                }
              );

          } else {

            result =
              window.SWIT_SUBJECTS.add(
                {
                  name: name,
                  code: code,
                  category: category,
                  status: status
                }
              );

          }

          showSubjectMessage(
            result.message
          );

          if (result.success) {

            resetSubjectForm();

            renderSubjectRecords();

          }

        }
      );

    }


    if (cancelButton) {

      cancelButton.addEventListener(
        "click",
        function () {

          resetSubjectForm();

        }
      );

    }

  }


  function renderSubjectRecords() {

    const body =
      document.getElementById(
        "subjectRecordsBody"
      );

    if (!body) {
      return;
    }

    const subjects =
      window.SWIT_SUBJECTS.getAll();

    body.innerHTML = "";

    if (!subjects.length) {

      body.innerHTML = `
        <tr>
          <td colspan="5">
            No subjects have been added yet.
          </td>
        </tr>
      `;

      return;

    }

    subjects.forEach(
      function (subject) {

        const row =
          document.createElement("tr");

        row.innerHTML = `
          <td>${escapeSubjectHtml(subject.name)}</td>
          <td>${escapeSubjectHtml(subject.code)}</td>
          <td>${escapeSubjectHtml(subject.category)}</td>
          <td>${escapeSubjectHtml(subject.status)}</td>

          <td>

            <button
              type="button"
              data-action="edit"
              data-id="${subject.id}"
            >
              EDIT
            </button>

            <button
              type="button"
              data-action="remove"
              data-id="${subject.id}"
            >
              REMOVE
            </button>

          </td>
        `;

        body.appendChild(row);

      }
    );


    body
      .querySelectorAll("[data-action]")
      .forEach(
        function (button) {

          button.addEventListener(
            "click",
            function () {

              const id =
                button.dataset.id;

              if (
                button.dataset.action ===
                "edit"
              ) {

                editSubject(id);

              }

              if (
                button.dataset.action ===
                "remove"
              ) {

                removeSubjectRecord(id);

              }

            }
          );

        }
      );

  }


  function editSubject(id) {

    const subject =
      window.SWIT_SUBJECTS.get(id);

    if (!subject) {
      return;
    }

    editingSubjectId =
      subject.id;

    document.getElementById(
      "subjectName"
    ).value =
      subject.name;

    document.getElementById(
      "subjectCode"
    ).value =
      subject.code;

    document.getElementById(
      "subjectCategory"
    ).value =
      subject.category;

    document.getElementById(
      "subjectStatus"
    ).value =
      subject.status;

    document.getElementById(
      "saveSubjectButton"
    ).textContent =
      "UPDATE SUBJECT";

    document.getElementById(
      "cancelSubjectEditButton"
    ).style.display =
      "inline-block";

    showSubjectMessage(
      "Editing " +
      subject.name +
      "."
    );

  }


  function removeSubjectRecord(id) {

    const subject =
      window.SWIT_SUBJECTS.get(id);

    if (!subject) {
      return;
    }

    const result =
      window.SWIT_SUBJECTS.remove(id);

    showSubjectMessage(
      result.message
    );

    if (result.success) {

      if (editingSubjectId === id) {
        resetSubjectForm();
      }

      renderSubjectRecords();

    }

  }


  function resetSubjectForm() {

    editingSubjectId = null;

    const form =
      document.getElementById(
        "subjectManagementForm"
      );

    if (form) {
      form.reset();
    }

    document.getElementById(
      "saveSubjectButton"
    ).textContent =
      "ADD SUBJECT";

    document.getElementById(
      "cancelSubjectEditButton"
    ).style.display =
      "none";

  }


  function showSubjectMessage(message) {

    const element =
      document.getElementById(
        "subjectManagementMessage"
      );

    if (element) {
      element.textContent = message;
    }

  }


  function escapeSubjectHtml(value) {

    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  }


  window.SWIT_SUBJECTS.render =
    renderSubjectManagement;

  window.SWIT_SUBJECTS.show =
    renderSubjectManagement;


  document.addEventListener(
    "DOMContentLoaded",
    function () {

      renderSubjectManagement();

    }
  );

})();
