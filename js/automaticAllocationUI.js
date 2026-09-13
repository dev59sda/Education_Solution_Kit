(function () {
  "use strict";

  function getElement(id) {
    return document.getElementById(id);
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getTeacherName(teacherId) {
    if (
      !window.SWIT_TEACHERS ||
      typeof window.SWIT_TEACHERS.get !== "function"
    ) {
      return teacherId;
    }

    const teacher =
      window.SWIT_TEACHERS.get(teacherId);

    return teacher
      ? teacher.name
      : teacherId;
  }

  function getSubjectName(subjectId) {
    if (
      !window.SWIT_SUBJECTS ||
      typeof window.SWIT_SUBJECTS.get !== "function"
    ) {
      return subjectId;
    }

    const subject =
      window.SWIT_SUBJECTS.get(subjectId);

    return subject
      ? subject.name
      : subjectId;
  }

  function getClassName(classId) {
    if (
      !window.SWIT_CLASSES ||
      typeof window.SWIT_CLASSES.get !== "function"
    ) {
      return classId;
    }

    const schoolClass =
      window.SWIT_CLASSES.get(classId);

    return schoolClass
      ? schoolClass.name
      : classId;
  }

  function renderResult(result) {
    const container =
      getElement("automaticAllocationContainer");

    if (!container) {
      console.warn(
        "SWIT: Automatic Allocation container not found."
      );
      return;
    }

    if (!result) {
      container.innerHTML =
        "<p>No automatic allocation result.</p>";
      return;
    }

    const placements =
      Array.isArray(result.placements)
        ? result.placements
        : [];

    const unplaced =
      Array.isArray(result.unplaced)
        ? result.unplaced
        : [];

    const status =
      result.status || "unknown";

    let html = "";

    html += `
      <div class="swit-result-card">
        <h3>Automatic Allocation Result</h3>

        <p>
          <strong>Status:</strong>
          ${escapeHTML(status)}
        </p>

        <p>
          <strong>Requested Periods:</strong>
          ${escapeHTML(
            result.totals?.requestedPeriods ?? 0
          )}
        </p>

        <p>
          <strong>Placed Periods:</strong>
          ${escapeHTML(
            result.totals?.placedPeriods ?? 0
          )}
        </p>

        <p>
          <strong>Unplaced Periods:</strong>
          ${escapeHTML(
            result.totals?.unplacedPeriods ?? 0
          )}
        </p>
    `;

    if (placements.length > 0) {
      html += `
        <h4>Proposed Placements</h4>

        <div class="timetable-container">
          <table>
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Subject</th>
                <th>Class</th>
                <th>Day</th>
                <th>Period</th>
                <th>Time</th>
              </tr>
            </thead>

            <tbody>
      `;

      placements.forEach(function (placement) {
        html += `
          <tr>
            <td>
              ${escapeHTML(
                getTeacherName(
                  placement.teacherId
                )
              )}
            </td>

            <td>
              ${escapeHTML(
                getSubjectName(
                  placement.subjectId
                )
              )}
            </td>

            <td>
              ${escapeHTML(
                getClassName(
                  placement.classId
                )
              )}
            </td>

            <td>
              ${escapeHTML(
                placement.day
              )}
            </td>

            <td>
              ${escapeHTML(
                placement.periodNumber
              )}
            </td>

            <td>
              ${escapeHTML(
                placement.startTime
              )}
              –
              ${escapeHTML(
                placement.endTime
              )}
            </td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;
    } else {
      html += `
        <p>
          No placements were generated.
        </p>
      `;
    }

    if (unplaced.length > 0) {
      html += `
        <h4>Unplaced Periods</h4>

        <div class="timetable-container">
          <table>
            <thead>
              <tr>
                <th>Allocation</th>
                <th>Requested</th>
                <th>Placed</th>
                <th>Unplaced</th>
                <th>Reason</th>
              </tr>
            </thead>

            <tbody>
      `;

      unplaced.forEach(function (item) {
        html += `
          <tr>
            <td>
              ${escapeHTML(
                item.allocationId
              )}
            </td>

            <td>
              ${escapeHTML(
                item.requestedPeriods
              )}
            </td>

            <td>
              ${escapeHTML(
                item.placedPeriods
              )}
            </td>

            <td>
              ${escapeHTML(
                item.unplacedPeriods
              )}
            </td>

            <td>
              ${escapeHTML(
                item.reason
              )}
            </td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;
    }

    html += `
      </div>
    `;

    container.innerHTML = html;
  }

  function runAutomaticAllocation() {
    const container =
      getElement("automaticAllocationContainer");

    if (!window.SWIT_AUTO_ALLOCATION) {
      if (container) {
        container.innerHTML =
          "<p>Automatic Allocation Engine is not available.</p>";
      }
      return;
    }

    try {
      /*
       * The Time Engine must generate
       * the school's available periods first.
       */
      if (
        !window.SWIT_TIME ||
        typeof window.SWIT_TIME.generate !== "function"
      ) {
        throw new Error(
          "Time Engine is not available."
        );
      }

      window.SWIT_TIME.generate();

      /*
       * Automatic Allocation now consumes
       * the periods supplied by the Time Engine.
       */
      const result =
        window.SWIT_AUTO_ALLOCATION.generate();

      renderResult(result);

      /*
       * Notify Conflict Detection UI,
       * if it has been connected.
       */
      document.dispatchEvent(
        new CustomEvent(
          "swit:automatic-allocation-complete",
          {
            detail: result
          }
        )
      );

      return result;

    } catch (error) {

      console.error(
        "SWIT Automatic Allocation UI Error:",
        error
      );

      if (container) {
        container.innerHTML = `
          <div class="swit-result-card">
            <h3>Automatic Allocation Error</h3>
            <p>
              ${escapeHTML(
                error.message
              )}
            </p>
          </div>
        `;
      }

      return null;
    }
  }

  function initialize() {
    const button =
      getElement("runAutomaticAllocation");

    if (!button) {
      console.warn(
        "SWIT: Automatic Allocation button not found."
      );
      return;
    }

    button.addEventListener(
      "click",
      runAutomaticAllocation
    );

    console.log(
      "SWIT Automatic Allocation UI initialized."
    );
  }

  window.SWIT_AUTO_ALLOCATION_UI = {
    initialize:
      initialize,

    run:
      runAutomaticAllocation,

    render:
      renderResult
  };

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
