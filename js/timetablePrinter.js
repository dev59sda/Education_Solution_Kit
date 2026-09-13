(function () {
  "use strict";

  /* =========================================================
     SWIT TIMETABLE PRINTER
     Standalone printer
     ========================================================= */

  function getElement(selector) {
    return document.querySelector(selector);
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /* =========================================================
     PRINT ENGINE
     ========================================================= */

  function printTable(title, table) {
    if (!table) {
      alert("No timetable is available to print.");
      return;
    }

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("The print window was blocked by the browser.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${escapeHTML(title)}</title>

        <style>
          body {
            font-family: Arial, sans-serif;
            margin: 20px;
          }

          h1 {
            text-align: center;
            margin-bottom: 20px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th,
          td {
            border: 1px solid #000;
            padding: 8px;
            text-align: center;
            vertical-align: middle;
          }

          th {
            font-weight: bold;
          }

          .timetable-entry {
            margin: 3px 0;
          }

          .timetable-break-cell {
            font-weight: bold;
          }

          @media print {
            body {
              margin: 10mm;
            }
          }
        </style>
      </head>

      <body>
        <h1>${escapeHTML(title)}</h1>
        ${table.outerHTML}
      </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();

    setTimeout(function () {
      printWindow.print();
    }, 300);
  }

  /* =========================================================
     SCHOOL TIMETABLE
     ========================================================= */

  function printSchoolTimetable() {
    const table = getElement("#schoolTimetable");

    if (!table) {
      alert("School timetable table not found.");
      return;
    }

    printTable("School Timetable", table);
  }

  /* =========================================================
     INDIVIDUAL TIMETABLE
     ========================================================= */

  function createIndividualTable(name) {
    const source = getElement("#schoolTimetable");

    if (!source) {
      return null;
    }

    const clone = source.cloneNode(true);

    const entries = clone.querySelectorAll(".timetable-entry");

    let found = false;

    entries.forEach(function (entry) {
      const text = entry.textContent.trim();

      if (
        text.toLowerCase().includes(
          String(name).trim().toLowerCase()
        )
      ) {
        found = true;
      } else {
        entry.remove();
      }
    });

    return found ? clone : null;
  }

  /* =========================================================
     TEACHER TIMETABLE
     ========================================================= */

  function printTeacherTimetable() {
    const name = window.prompt(
      "Enter the teacher's name exactly as shown in the timetable:"
    );

    if (!name || !name.trim()) {
      return;
    }

    const table = createIndividualTable(name.trim());

    if (!table) {
      alert(
        "No timetable entry was found for teacher:\n\n" +
        name.trim()
      );
      return;
    }

    printTable(
      "Teacher Timetable — " + name.trim(),
      table
    );
  }

  /* =========================================================
     CLASS TIMETABLE
     ========================================================= */

  function printClassTimetable() {
    const name = window.prompt(
      "Enter the class name exactly as shown in the timetable:"
    );

    if (!name || !name.trim()) {
      return;
    }

    const table = createIndividualTable(name.trim());

    if (!table) {
      alert(
        "No timetable entry was found for class:\n\n" +
        name.trim()
      );
      return;
    }

    printTable(
      "Class Timetable — " + name.trim(),
      table
    );
  }

  /* =========================================================
     BUTTON CREATOR
     ========================================================= */

  function createPrintButton(id, label, handler) {
    const existing = document.getElementById(id);

    if (existing) {
      return existing;
    }

    const button = document.createElement("button");

    button.type = "button";
    button.id = id;
    button.textContent = label;

    button.addEventListener("click", handler);

    return button;
  }

  /* =========================================================
     SCHOOL BUTTON
     ========================================================= */

  function initializeSchoolPrint() {
    const section = getElement("#timetableSection");

    if (!section) {
      return;
    }

    if (document.getElementById("printSchoolTimetable")) {
      return;
    }

    const header = section.querySelector(".section-header");

    if (!header) {
      return;
    }

    header.appendChild(
      createPrintButton(
        "printSchoolTimetable",
        "PRINT TIMETABLE",
        printSchoolTimetable
      )
    );
  }

  /* =========================================================
     TEACHER BUTTON
     ========================================================= */

  function initializeTeacherPrint() {
    const container = getElement(
      "#teacherManagementContainer"
    );

    if (!container) {
      return;
    }

    const actions = container.querySelector(
      ".teacher-form-actions"
    );

    if (!actions) {
      return;
    }

    if (document.getElementById("printTeacherTimetable")) {
      return;
    }

    actions.appendChild(
      createPrintButton(
        "printTeacherTimetable",
        "PRINT TIMETABLE",
        printTeacherTimetable
      )
    );
  }

  /* =========================================================
     CLASS BUTTON
     ========================================================= */

  function initializeClassPrint() {
    const container = getElement(
      "#classManagementContainer"
    );

    if (!container) {
      return;
    }

    const saveButton = container.querySelector(
      "#saveClassButton"
    );

    if (!saveButton || !saveButton.parentElement) {
      return;
    }

    if (document.getElementById("printClassTimetable")) {
      return;
    }

    saveButton.parentElement.appendChild(
      createPrintButton(
        "printClassTimetable",
        "PRINT TIMETABLE",
        printClassTimetable
      )
    );
  }

  /* =========================================================
     INITIALIZE
     ========================================================= */

  function initialize() {
    initializeSchoolPrint();
    initializeTeacherPrint();
    initializeClassPrint();
  }

  window.SWIT_TIMETABLE_PRINTER = {
    printSchoolTimetable,
    printTeacherTimetable,
    printClassTimetable,
    initialize
  };

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize
    );
  } else {
    initialize();
  }

})();
