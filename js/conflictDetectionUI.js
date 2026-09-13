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

  function renderResult(result) {
    const container =
      getElement("conflictResults");

    if (!container) {
      console.warn(
        "SWIT: Conflict Results container not found."
      );
      return;
    }

    if (!result) {
      container.innerHTML =
        "<p>No conflict detection result.</p>";
      return;
    }

    const conflicts =
      Array.isArray(result.conflicts)
        ? result.conflicts
        : [];

    const status =
      result.status || "unknown";

    const valid =
      result.valid === true;

    let html = "";

    html += `
      <div class="swit-result-card">
        <h3>Conflict Detection Result</h3>

        <p>
          <strong>Status:</strong>
          ${escapeHTML(status)}
        </p>

        <p>
          <strong>Placements Checked:</strong>
          ${escapeHTML(
            result.placementsChecked ?? 0
          )}
        </p>

        <p>
          <strong>Conflicts Found:</strong>
          ${escapeHTML(
            result.totals?.conflictCount ?? conflicts.length
          )}
        </p>
    `;

    if (valid) {
      html += `
        <div class="swit-success-message">
          <strong>✓ No conflicts detected.</strong>
          <p>
            The proposed allocation passed
            Conflict Detection.
          </p>
        </div>
      `;
    } else {
      html += `
        <div class="swit-warning-message">
          <strong>⚠ Conflicts detected.</strong>
          <p>
            SWIT found issues that must be
            reviewed before the timetable is
            accepted as final.
          </p>
        </div>
      `;
    }

    if (conflicts.length > 0) {
      html += `
        <h4>Detected Conflicts</h4>

        <div class="timetable-container">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Day</th>
                <th>Period</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
      `;

      conflicts.forEach(function (conflict) {
        html += `
          <tr>
            <td>
              ${escapeHTML(
                conflict.type || "Conflict"
              )}
            </td>

            <td>
              ${escapeHTML(
                conflict.day || ""
              )}
            </td>

            <td>
              ${escapeHTML(
                conflict.periodNumber ?? ""
              )}
            </td>

            <td>
              ${escapeHTML(
                conflict.message ||
                conflict.reason ||
                "Conflict detected."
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

  function runConflictDetection() {
    const container =
      getElement("conflictResults");

    if (!window.SWIT_CONFLICTS) {
      if (container) {
        container.innerHTML =
          "<p>Conflict Detection Engine is not available.</p>";
      }
      return null;
    }

    try {
      /*
       * Conflict Detection audits the
       * proposed allocation produced by
       * Automatic Allocation.
       */
      const result =
        window.SWIT_CONFLICTS.detect();

      renderResult(result);

      document.dispatchEvent(
        new CustomEvent(
          "swit:conflict-detection-complete",
          {
            detail: result
          }
        )
      );

      return result;

    } catch (error) {

      console.error(
        "SWIT Conflict Detection UI Error:",
        error
      );

      if (container) {
        container.innerHTML = `
          <div class="swit-result-card">
            <h3>Conflict Detection Error</h3>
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
    /*
     * There is currently no separate
     * Conflict Detection button.
     *
     * The UI listens for the completion
     * of Automatic Allocation.
     */
    document.addEventListener(
      "swit:automatic-allocation-complete",
      function () {
        runConflictDetection();
      }
    );

    /*
     * If an Automatic Allocation result
     * already exists when the page loads,
     * audit it immediately.
     */
    if (
      window.SWIT_AUTO_ALLOCATION &&
      typeof window.SWIT_AUTO_ALLOCATION.get === "function"
    ) {
      const existingResult =
        window.SWIT_AUTO_ALLOCATION.get();

      if (existingResult) {
        runConflictDetection();
      }
    }

    console.log(
      "SWIT Conflict Detection UI initialized."
    );
  }

  window.SWIT_CONFLICTS_UI = {
    initialize:
      initialize,

    run:
      runConflictDetection,

    render:
      renderResult
  };

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
