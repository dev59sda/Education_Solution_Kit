/* =========================================================
   SWIT — SUBJECT ALLOCATION MACHINE
   =========================================================

   Responsibility:
   - Allocate a subject to a class.
   - Assign a teacher to that subject/class allocation.
   - Store allocation records.
   - Update allocation records.
   - Remove allocation records.
   - Retrieve allocation records.
   - Persist allocation data locally.

   This machine does NOT:
   - generate timetables
   - detect timetable conflicts
   - calculate periods
   - alter teacher records
   - alter subject records
   - alter class records

   Future engines will consume these allocation records.

   DATA FLOW:

   TEACHER
      +
   SUBJECT
      +
   CLASS
      ↓
   SUBJECT ALLOCATION
   ========================================================= */

(function () {

  "use strict";


  const ALLOCATION_STORAGE_KEY =
    "switSubjectAllocations";

  let allocations = [];


  /* =========================================================
     ALLOCATION ID
     ========================================================= */

  function generateAllocationId() {

    return (
      "A" +
      Date.now().toString(36) +
      Math.random()
        .toString(36)
        .substring(2, 7)
    ).toUpperCase();

  }


  /* =========================================================
     NORMALIZE ALLOCATION
     ========================================================= */

  function normalizeAllocation(data) {

    if (!data || typeof data !== "object") {
      return null;
    }

    const teacherId =
      typeof data.teacherId === "string"
        ? data.teacherId.trim()
        : "";

    const subjectId =
      typeof data.subjectId === "string"
        ? data.subjectId.trim()
        : "";

    const classId =
      typeof data.classId === "string"
        ? data.classId.trim()
        : "";

    const periodsPerWeek =
      Number(data.periodsPerWeek);

    if (
      !teacherId ||
      !subjectId ||
      !classId
    ) {
      return null;
    }

    return {

      id:
        data.id ||
        generateAllocationId(),

      teacherId:
        teacherId,

      subjectId:
        subjectId,

      classId:
        classId,

      periodsPerWeek:
        Number.isInteger(periodsPerWeek) &&
        periodsPerWeek > 0
          ? periodsPerWeek
          : 1,

      status:
        data.status === "inactive"
          ? "inactive"
          : "active"

    };

  }


  /* =========================================================
     LOAD ALLOCATIONS
     ========================================================= */

  function loadAllocations() {

    try {

      const stored =
        localStorage.getItem(
          ALLOCATION_STORAGE_KEY
        );

      if (!stored) {

        allocations = [];

        return allocations;

      }

      const parsed =
        JSON.parse(stored);

      if (!Array.isArray(parsed)) {

        allocations = [];

        return allocations;

      }

      allocations =
        parsed
          .map(normalizeAllocation)
          .filter(Boolean);

      return allocations;

    } catch (error) {

      console.error(
        "SWIT: Could not load subject allocations.",
        error
      );

      allocations = [];

      return allocations;

    }

  }


  /* =========================================================
     SAVE ALLOCATIONS
     ========================================================= */

  function saveAllocations() {

    try {

      localStorage.setItem(
        ALLOCATION_STORAGE_KEY,
        JSON.stringify(allocations)
      );

      return true;

    } catch (error) {

      console.error(
        "SWIT: Could not save subject allocations.",
        error
      );

      return false;

    }

  }


  /* =========================================================
     GET ALL ALLOCATIONS
     ========================================================= */

  function getAllocations() {

    return allocations.map(
      function (allocation) {

        return {
          ...allocation
        };

      }
    );

  }


  /* =========================================================
     GET ONE ALLOCATION
     ========================================================= */

  function getAllocation(id) {

    if (!id) {
      return null;
    }

    const allocation =
      allocations.find(
        function (item) {

          return item.id === id;

        }
      );

    if (!allocation) {
      return null;
    }

    return {
      ...allocation
    };

  }


  /* =========================================================
     CHECK DUPLICATE
     =========================================================

     A class should not receive the same subject twice
     through separate allocation records.
     ========================================================= */

  function allocationExists(
    teacherId,
    subjectId,
    classId,
    ignoreId
  ) {

    return allocations.some(
      function (allocation) {

        if (
          ignoreId &&
          allocation.id === ignoreId
        ) {
          return false;
        }

        return (
          allocation.teacherId === teacherId &&
          allocation.subjectId === subjectId &&
          allocation.classId === classId
        );

      }
    );

  }


  /* =========================================================
     ADD ALLOCATION
     ========================================================= */

  function addAllocation(data) {

    const newAllocation =
      normalizeAllocation(data);

    if (!newAllocation) {

      return {

        success: false,

        message:
          "Teacher, subject and class are required.",

        allocation: null

      };

    }


    if (
      allocationExists(
        newAllocation.teacherId,
        newAllocation.subjectId,
        newAllocation.classId
      )
    ) {

      return {

        success: false,

        message:
          "This subject is already allocated to this class with this teacher.",

        allocation: null

      };

    }


    allocations.push(
      newAllocation
    );


    const saved =
      saveAllocations();


    if (!saved) {

      allocations.pop();

      return {

        success: false,

        message:
          "Subject allocation could not be saved.",

        allocation: null

      };

    }


    return {

      success: true,

      message:
        "Subject allocation added successfully.",

      allocation:
        getAllocation(
          newAllocation.id
        )

    };

  }


  /* =========================================================
     UPDATE ALLOCATION
     ========================================================= */

  function updateAllocation(
    id,
    changes
  ) {

    if (!id || !changes) {

      return {

        success: false,

        message:
          "Allocation ID and changes are required.",

        allocation: null

      };

    }


    const index =
      allocations.findIndex(
        function (allocation) {

          return allocation.id === id;

        }
      );


    if (index === -1) {

      return {

        success: false,

        message:
          "Allocation not found.",

        allocation: null

      };

    }


    const current =
      allocations[index];


    const updated =
      normalizeAllocation({

        id:
          current.id,

        teacherId:
          changes.teacherId !== undefined
            ? changes.teacherId
            : current.teacherId,

        subjectId:
          changes.subjectId !== undefined
            ? changes.subjectId
            : current.subjectId,

        classId:
          changes.classId !== undefined
            ? changes.classId
            : current.classId,

        periodsPerWeek:
          changes.periodsPerWeek !== undefined
            ? changes.periodsPerWeek
            : current.periodsPerWeek,

        status:
          changes.status !== undefined
            ? changes.status
            : current.status

      });


    if (!updated) {

      return {

        success: false,

        message:
          "Teacher, subject and class are required.",

        allocation: null

      };

    }


    if (
      allocationExists(
        updated.teacherId,
        updated.subjectId,
        updated.classId,
        id
      )
    ) {

      return {

        success: false,

        message:
          "Another allocation already uses this teacher, subject and class combination.",

        allocation: null

      };

    }


    allocations[index] =
      updated;


    const saved =
      saveAllocations();


    if (!saved) {

      allocations[index] =
        current;

      return {

        success: false,

        message:
          "Allocation changes could not be saved.",

        allocation: null

      };

    }


    return {

      success: true,

      message:
        "Subject allocation updated successfully.",

      allocation:
        getAllocation(id)

    };

  }


  /* =========================================================
     REMOVE ALLOCATION
     ========================================================= */

  function removeAllocation(id) {

    if (!id) {

      return {

        success: false,

        message:
          "Allocation ID is required.",

        allocation: null

      };

    }


    const index =
      allocations.findIndex(
        function (allocation) {

          return allocation.id === id;

        }
      );


    if (index === -1) {

      return {

        success: false,

        message:
          "Allocation not found.",

        allocation: null

      };

    }


    const removed =
      allocations[index];


    allocations.splice(
      index,
      1
    );


    const saved =
      saveAllocations();


    if (!saved) {

      allocations.splice(
        index,
        0,
        removed
      );

      return {

        success: false,

        message:
          "Subject allocation could not be removed.",

        allocation: null

      };

    }


    return {

      success: true,

      message:
        "Subject allocation removed successfully.",

      allocation:
        {
          ...removed
        }

    };

  }


  /* =========================================================
     CLEAR ALLOCATIONS
     ========================================================= */

  function clearAllocations() {

    const previous =
      allocations.slice();


    allocations = [];


    const saved =
      saveAllocations();


    if (!saved) {

      allocations =
        previous;

      return {

        success: false,

        message:
          "Subject allocations could not be cleared."

      };

    }


    return {

      success: true,

      message:
        "All subject allocations cleared."

    };

  }


  /* =========================================================
     GET ALLOCATIONS FOR CLASS
     ========================================================= */

  function getByClass(classId) {

    if (!classId) {
      return [];
    }

    return allocations
      .filter(
        function (allocation) {

          return (
            allocation.classId ===
            classId
          );

        }
      )
      .map(
        function (allocation) {

          return {
            ...allocation
          };

        }
      );

  }


  /* =========================================================
     GET ALLOCATIONS FOR TEACHER
     ========================================================= */

  function getByTeacher(teacherId) {

    if (!teacherId) {
      return [];
    }

    return allocations
      .filter(
        function (allocation) {

          return (
            allocation.teacherId ===
            teacherId
          );

        }
      )
      .map(
        function (allocation) {

          return {
            ...allocation
          };

        }
      );

  }


  /* =========================================================
     GET ALLOCATIONS FOR SUBJECT
     ========================================================= */

  function getBySubject(subjectId) {

    if (!subjectId) {
      return [];
    }

    return allocations
      .filter(
        function (allocation) {

          return (
            allocation.subjectId ===
            subjectId
          );

        }
      )
      .map(
        function (allocation) {

          return {
            ...allocation
          };

        }
      );

  }


  /* =========================================================
     INITIALIZE
     ========================================================= */

  function initialize() {

    loadAllocations();

    console.log(
      "SWIT Subject Allocation Machine initialized."
    );

  }


  /* =========================================================
     PUBLIC API
     ========================================================= */

  window.SWIT_ALLOCATIONS = {

    initialize:
      initialize,

    load:
      loadAllocations,

    save:
      saveAllocations,

    getAll:
      getAllocations,

    get:
      getAllocation,

    add:
      addAllocation,

    update:
      updateAllocation,

    remove:
      removeAllocation,

    clear:
      clearAllocations,

    getByClass:
      getByClass,

    getByTeacher:
      getByTeacher,

    getBySubject:
      getBySubject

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
   ALLOCATION COMMAND CENTER INTERFACE
   ========================================================= */

(function () {

  "use strict";

  let editingAllocationId = null;


  /* =========================================================
     ESCAPE HTML
     ========================================================= */

  function escapeAllocationHtml(value) {

    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  }


  /* =========================================================
     GET TEACHERS
     ========================================================= */

  function getTeachers() {

    if (
      window.SWIT_TEACHERS &&
      typeof window.SWIT_TEACHERS.getAll === "function"
    ) {
      return window.SWIT_TEACHERS.getAll();
    }

    return [];

  }


  /* =========================================================
     GET SUBJECTS
     ========================================================= */

  function getSubjects() {

    if (
      window.SWIT_SUBJECTS &&
      typeof window.SWIT_SUBJECTS.getAll === "function"
    ) {
      return window.SWIT_SUBJECTS.getAll();
    }

    return [];

  }


  /* =========================================================
     GET CLASSES
     ========================================================= */

  function getClasses() {

    if (
      window.SWIT_CLASSES &&
      typeof window.SWIT_CLASSES.getAll === "function"
    ) {
      return window.SWIT_CLASSES.getAll();
    }

    return [];

  }


  /* =========================================================
     RENDER ALLOCATION MANAGEMENT
     ========================================================= */

  function renderAllocationManagement() {

    const container =
      document.getElementById(
        "allocationManagementContainer"
      );

    if (!container) {
      return;
    }


    container.innerHTML = `
      <div class="allocation-management">

        <h3>Allocation Command Center</h3>

        <p>
          Assign teachers to subjects and classes.
        </p>

        <form id="allocationManagementForm">

          <div class="form-grid">

            <div>

              <label for="allocationTeacher">
                Teacher
              </label>

              <select id="allocationTeacher" required>
                <option value="">
                  Select teacher
                </option>
              </select>

            </div>


            <div>

              <label for="allocationSubject">
                Subject
              </label>

              <select id="allocationSubject" required>
                <option value="">
                  Select subject
                </option>
              </select>

            </div>


            <div>

              <label for="allocationClass">
                Class
              </label>

              <select id="allocationClass" required>
                <option value="">
                  Select class
                </option>
              </select>

            </div>


            <div>

              <label for="allocationPeriods">
                Periods Per Week
              </label>

              <input
                type="number"
                id="allocationPeriods"
                min="1"
                step="1"
                value="1"
                required
              >

            </div>


            <div>

              <label for="allocationStatus">
                Status
              </label>

              <select id="allocationStatus">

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
            id="saveAllocationButton"
          >
            ALLOCATE SUBJECT
          </button>


          <button
            type="button"
            id="cancelAllocationEditButton"
            style="display:none;"
          >
            CANCEL EDIT
          </button>


          <p id="allocationManagementMessage"></p>

        </form>


        <h3>Allocation Records</h3>


        <div class="table-container">

          <table id="allocationRecordsTable">

            <thead>

              <tr>
                <th>Teacher</th>
                <th>Subject</th>
                <th>Class</th>
                <th>Periods/Week</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>

            </thead>


            <tbody id="allocationRecordsBody"></tbody>

          </table>

        </div>

      </div>
    `;


    populateAllocationSelects();

    bindAllocationManagementEvents();

    renderAllocationRecords();

  }


  /* =========================================================
     POPULATE SELECT BOXES
     ========================================================= */

  function populateAllocationSelects() {

    const teacherSelect =
      document.getElementById(
        "allocationTeacher"
      );

    const subjectSelect =
      document.getElementById(
        "allocationSubject"
      );

    const classSelect =
      document.getElementById(
        "allocationClass"
      );


    if (
      !teacherSelect ||
      !subjectSelect ||
      !classSelect
    ) {
      return;
    }


    const teachers =
      getTeachers();

    const subjects =
      getSubjects();

    const classes =
      getClasses();


    teachers.forEach(
      function (teacher) {

        const option =
          document.createElement("option");

        option.value =
          teacher.id;

        option.textContent =
          teacher.name +
          (
            teacher.code
              ? " (" + teacher.code + ")"
              : ""
          );

        teacherSelect.appendChild(
          option
        );

      }
    );


    subjects.forEach(
      function (subject) {

        const option =
          document.createElement("option");

        option.value =
          subject.id;

        option.textContent =
          subject.name +
          (
            subject.code
              ? " (" + subject.code + ")"
              : ""
          );

        subjectSelect.appendChild(
          option
        );

      }
    );


    classes.forEach(
      function (item) {

        const option =
          document.createElement("option");

        option.value =
          item.id;

        option.textContent =
          item.name +
          (
            item.level
              ? " (" + item.level + ")"
              : ""
          );

        classSelect.appendChild(
          option
        );

      }
    );

  }


  /* =========================================================
     BIND EVENTS
     ========================================================= */

  function bindAllocationManagementEvents() {

    const form =
      document.getElementById(
        "allocationManagementForm"
      );

    const cancelButton =
      document.getElementById(
        "cancelAllocationEditButton"
      );


    if (form) {

      form.addEventListener(
        "submit",
        function (event) {

          event.preventDefault();


          const teacherId =
            document.getElementById(
              "allocationTeacher"
            ).value;


          const subjectId =
            document.getElementById(
              "allocationSubject"
            ).value;


          const classId =
            document.getElementById(
              "allocationClass"
            ).value;


          const periodsPerWeek =
            Number(
              document.getElementById(
                "allocationPeriods"
              ).value
            );


          const status =
            document.getElementById(
              "allocationStatus"
            ).value;


          let result;


          if (editingAllocationId) {

            result =
              window.SWIT_ALLOCATIONS.update(
                editingAllocationId,
                {
                  teacherId:
                    teacherId,

                  subjectId:
                    subjectId,

                  classId:
                    classId,

                  periodsPerWeek:
                    periodsPerWeek,

                  status:
                    status
                }
              );

          } else {

            result =
              window.SWIT_ALLOCATIONS.add(
                {
                  teacherId:
                    teacherId,

                  subjectId:
                    subjectId,

                  classId:
                    classId,

                  periodsPerWeek:
                    periodsPerWeek,

                  status:
                    status
                }
              );

          }


          showAllocationMessage(
            result.message
          );


          if (result.success) {

            resetAllocationForm();

            renderAllocationRecords();

          }

        }
      );

    }


    if (cancelButton) {

      cancelButton.addEventListener(
        "click",
        function () {

          resetAllocationForm();

        }
      );

    }

  }


  /* =========================================================
     FIND DISPLAY NAME
     ========================================================= */

  function getTeacherName(id) {

    const teacher =
      getTeachers().find(
        function (item) {

          return item.id === id;

        }
      );

    return teacher
      ? teacher.name
      : "Unknown teacher";

  }


  function getSubjectName(id) {

    const subject =
      getSubjects().find(
        function (item) {

          return item.id === id;

        }
      );

    return subject
      ? subject.name
      : "Unknown subject";

  }


  function getClassName(id) {

    const item =
      getClasses().find(
        function (classItem) {

          return classItem.id === id;

        }
      );

    return item
      ? item.name
      : "Unknown class";

  }


  /* =========================================================
     RENDER ALLOCATION RECORDS
     ========================================================= */

  function renderAllocationRecords() {

    const body =
      document.getElementById(
        "allocationRecordsBody"
      );

    if (!body) {
      return;
    }


    const records =
      window.SWIT_ALLOCATIONS.getAll();


    body.innerHTML = "";


    if (!records.length) {

      body.innerHTML = `
        <tr>
          <td colspan="6">
            No subject allocations have been added yet.
          </td>
        </tr>
      `;

      return;

    }


    records.forEach(
      function (allocation) {

        const row =
          document.createElement("tr");


        row.innerHTML = `
          <td>
            ${escapeAllocationHtml(
              getTeacherName(
                allocation.teacherId
              )
            )}
          </td>

          <td>
            ${escapeAllocationHtml(
              getSubjectName(
                allocation.subjectId
              )
            )}
          </td>

          <td>
            ${escapeAllocationHtml(
              getClassName(
                allocation.classId
              )
            )}
          </td>

          <td>
            ${allocation.periodsPerWeek}
          </td>

          <td>
            ${escapeAllocationHtml(
              allocation.status
            )}
          </td>

          <td>

            <button
              type="button"
              data-action="edit"
              data-id="${allocation.id}"
            >
              EDIT
            </button>

            <button
              type="button"
              data-action="remove"
              data-id="${allocation.id}"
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

                editAllocation(id);

              }


              if (
                button.dataset.action ===
                "remove"
              ) {

                removeAllocationRecord(id);

              }

            }
          );

        }
      );

  }


  /* =========================================================
     EDIT ALLOCATION
     ========================================================= */

  function editAllocation(id) {

    const allocation =
      window.SWIT_ALLOCATIONS.get(id);


    if (!allocation) {
      return;
    }


    editingAllocationId =
      allocation.id;


    document.getElementById(
      "allocationTeacher"
    ).value =
      allocation.teacherId;


    document.getElementById(
      "allocationSubject"
    ).value =
      allocation.subjectId;


    document.getElementById(
      "allocationClass"
    ).value =
      allocation.classId;


    document.getElementById(
      "allocationPeriods"
    ).value =
      allocation.periodsPerWeek;


    document.getElementById(
      "allocationStatus"
    ).value =
      allocation.status;


    document.getElementById(
      "saveAllocationButton"
    ).textContent =
      "UPDATE ALLOCATION";


    document.getElementById(
      "cancelAllocationEditButton"
    ).style.display =
      "inline-block";


    showAllocationMessage(
      "Editing allocation."
    );

  }


  /* =========================================================
     REMOVE ALLOCATION
     ========================================================= */

  function removeAllocationRecord(id) {

    const result =
      window.SWIT_ALLOCATIONS.remove(id);


    showAllocationMessage(
      result.message
    );


    if (result.success) {

      if (
        editingAllocationId === id
      ) {

        resetAllocationForm();

      }


      renderAllocationRecords();

    }

  }


  /* =========================================================
     RESET FORM
     ========================================================= */

  function resetAllocationForm() {

    editingAllocationId =
      null;


    const form =
      document.getElementById(
        "allocationManagementForm"
      );


    if (form) {
      form.reset();
    }


    document.getElementById(
      "allocationPeriods"
    ).value =
      "1";


    document.getElementById(
      "saveAllocationButton"
    ).textContent =
      "ALLOCATE SUBJECT";


    document.getElementById(
      "cancelAllocationEditButton"
    ).style.display =
      "none";

  }


  /* =========================================================
     MESSAGE
     ========================================================= */

  function showAllocationMessage(
    message
  ) {

    const element =
      document.getElementById(
        "allocationManagementMessage"
      );


    if (element) {
      element.textContent =
        message;
    }

  }


  /* =========================================================
     PUBLIC INTERFACE
     ========================================================= */

  window.SWIT_ALLOCATIONS.render =
    renderAllocationManagement;

  window.SWIT_ALLOCATIONS.show =
    renderAllocationManagement;


  /* =========================================================
     DOM READY
     ========================================================= */

  document.addEventListener(
    "DOMContentLoaded",
    function () {

      renderAllocationManagement();

    }
  );

})();
