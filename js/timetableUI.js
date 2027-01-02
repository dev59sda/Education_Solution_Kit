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

  function getDays() {
    return [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday"
    ];
  }

  function getTeacherName(id) {
    if (
      window.SWIT_TEACHERS &&
      typeof window.SWIT_TEACHERS.get === "function"
    ) {
      const teacher = window.SWIT_TEACHERS.get(id);
      return teacher ? teacher.name : id;
    }

    return id;
  }

  function getSubjectName(id) {
    if (
      window.SWIT_SUBJECTS &&
      typeof window.SWIT_SUBJECTS.get === "function"
    ) {
      const subject = window.SWIT_SUBJECTS.get(id);
      return subject ? subject.name : id;
    }

    return id;
  }

  function getClassName(id) {
    if (
      window.SWIT_CLASSES &&
      typeof window.SWIT_CLASSES.get === "function"
    ) {
      const schoolClass = window.SWIT_CLASSES.get(id);
      return schoolClass ? schoolClass.name : id;
    }

    return id;
  }

  function normalizeTime(value) {
    return typeof value === "string"
      ? value.trim()
      : "";
  }

  function normalizePeriodNumber(value) {
    const number = Number(value);

    return Number.isInteger(number) && number > 0
      ? number
      : null;
  }

  function getDaySchedule(dayName) {
    if (
      window.SWIT_TIME &&
      typeof window.SWIT_TIME.getDay === "function"
    ) {
      return window.SWIT_TIME.getDay(dayName);
    }

    return null;
  }

  function getTimeSchedule() {
    if (
      window.SWIT_TIME &&
      typeof window.SWIT_TIME.get === "function"
    ) {
      return window.SWIT_TIME.get();
    }

    return null;
  }

  function ensureTimeSchedule() {
    let schedule = getTimeSchedule();

    if (
      !schedule &&
      window.SWIT_TIME &&
      typeof window.SWIT_TIME.generate === "function"
    ) {
      schedule = window.SWIT_TIME.generate();
    }

    return schedule;
  }

  /*
   * =========================================================
   * SPECIAL EVENT HELPERS
   * =========================================================
   */

  function isSpecialEvent(event) {
    if (!event) {
      return false;
    }

    const type =
      typeof event.type === "string"
        ? event.type.trim().toLowerCase()
        : "";

    return (
      type === "assembly" ||
      type === "break" ||
      type === "long-break" ||
      type === "short-break" ||
      type === "long_break" ||
      type === "short_break"
    );
  }

  function getSpecialEventLabel(event) {
    if (!event) {
      return "";
    }

    if (event.label) {
      return event.label;
    }

    if (event.name) {
      return event.name;
    }

    if (event.title) {
      return event.title;
    }

    if (event.type === "assembly") {
      return "Assembly";
    }

    if (event.type === "long-break") {
      return "Long Break";
    }

    if (event.type === "short-break") {
      return "Short Break";
    }

    if (event.type === "break") {
      return "BREAK";
    }

    return "";
  }

  /*
   * =========================================================
   * BUILD TIME ROWS FROM AUTHORITATIVE TIME ENGINE
   * =========================================================
   */

  function getTimeRows() {
    ensureTimeSchedule();

    const rows = {};

    getDays().forEach(function (dayName) {
      const day = getDaySchedule(dayName);

      if (!day || !Array.isArray(day.events)) {
        return;
      }

      day.events.forEach(function (event) {
        if (!event) {
          return;
        }

        const type =
          typeof event.type === "string"
            ? event.type.trim().toLowerCase()
            : "";

        const periodNumber =
          normalizePeriodNumber(
            event.periodNumber ??
            event.period ??
            event.number
          );

        const startTime =
          normalizeTime(
            event.startTime ??
            event.start ??
            event.from
          );

        const endTime =
          normalizeTime(
            event.endTime ??
            event.end ??
            event.to
          );

        if (
          periodNumber === null &&
          !isSpecialEvent({ type: type })
        ) {
          return;
        }

        const key =
          periodNumber !== null
            ? "period|" + periodNumber
            : "event|" + startTime + "|" + endTime;

        if (!rows[key]) {
          rows[key] = {
            periodNumber: periodNumber,
            startTime: startTime,
            endTime: endTime,
            events: {}
          };
        }

        rows[key].events[dayName] = {
          type: type,
          label:
            event.label ||
            event.name ||
            event.title ||
            ""
        };

        if (!rows[key].startTime) {
          rows[key].startTime = startTime;
        }

        if (!rows[key].endTime) {
          rows[key].endTime = endTime;
        }
      });
    });

    return Object.values(rows).sort(function (a, b) {
      const aTime =
        String(a.startTime || "99:99");

      const bTime =
        String(b.startTime || "99:99");

      const timeOrder =
        (Number(aTime.split(":")[0]) * 60 + Number(aTime.split(":")[1])) - (Number(bTime.split(":")[0]) * 60 + Number(bTime.split(":")[1]));

      if (timeOrder !== 0) {
        return timeOrder;
      }

      const aNumber =
        a.periodNumber === null
          ? 9999
          : a.periodNumber;

      const bNumber =
        b.periodNumber === null
          ? 9999
          : b.periodNumber;

      return aNumber - bNumber;
    });
  }

  function createPlacementMap(rows) {
    const map = {};

    if (!Array.isArray(rows)) {
      return map;
    }

    rows.forEach(function (row) {
      if (!row) {
        return;
      }

      const periodNumber =
        normalizePeriodNumber(
          row.periodNumber
        );

      if (periodNumber === null) {
        return;
      }

      const key =
        String(row.day || "").trim() +
        "|" +
        periodNumber;

      if (!map[key]) {
        map[key] = [];
      }

      map[key].push(row);
    });

    return map;
  }

  function renderPlacement(placements) {
    if (
      !Array.isArray(placements) ||
      placements.length === 0
    ) {
      return "—";
    }

    let html = "";

    placements.forEach(function (placement) {
      html += `
        <div class="timetable-entry">
          <strong>
            ${escapeHTML(
              getSubjectName(
                placement.subjectId
              )
            )}
          </strong>
          <br>
          <span>
            ${escapeHTML(
              getClassName(
                placement.classId
              )
            )}
          </span>
          <br>
          <small>
            ${escapeHTML(
              getTeacherName(
                placement.teacherId
              )
            )}
          </small>
        </div>
      `;
    });

    return html;
  }


  function getSpecialActivitiesFor(dayName, periodNumber) {
    if (!window.SWIT_SPECIAL_ACTIVITIES ||
        typeof window.SWIT_SPECIAL_ACTIVITIES.get !== "function") {
      return [];
    }
    return window.SWIT_SPECIAL_ACTIVITIES.get().filter(function (a) {
      return a && a.name && a.day === dayName &&
        normalizePeriodNumber(a.period) === periodNumber;
    });
  }

  function renderSpecialActivities(dayName, periodNumber) {
    let html = "";
    getSpecialActivitiesFor(dayName, periodNumber)
      .forEach(function (a) {
        html += `
          <div class="timetable-entry timetable-special-activity">
            <strong>${escapeHTML(a.name)}</strong>
            <br><span>${escapeHTML(a.appliesTo || "All Classes")}</span>
            <br><small>${escapeHTML(a.type || "Special Activity")}</small>
          </div>`;
      });
    return html;
  }

  /*
   * =========================================================
   * DEFAULT VISIBLE TIMETABLE
   * =========================================================
   */

  function renderDefaultGrid() {
    const table =
      getElement("schoolTimetable");

    const body =
      getElement("timetableBody");

    if (!table || !body) {
      return;
    }

    table.style.display = "table";

    const timeRows =
      getTimeRows();

    if (timeRows.length === 0) {
      body.innerHTML = `
        <tr>
          <td colspan="6">
            School time periods are not available yet.
          </td>
        </tr>
      `;

      return;
    }

    let html = "";

    timeRows.forEach(function (row) {
      let rowLabel = "";

      if (row.periodNumber !== null) {
        rowLabel =
          "Period " + row.periodNumber;
      } else {
        getDays().some(function (dayName) {
          const event =
            row.events[dayName];

          if (isSpecialEvent(event)) {
            rowLabel =
              getSpecialEventLabel(event);

            return true;
          }

          return false;
        });
      }

      const timeText =
        row.startTime && row.endTime
          ? escapeHTML(row.startTime) +
            " – " +
            escapeHTML(row.endTime)
          : "";

      let specialRow = false;

      getDays().forEach(function (dayName) {
        const event =
          row.events[dayName];

        if (isSpecialEvent(event)) {
          specialRow = true;
        }
      });

      html += `
        <tr class="${
          specialRow
            ? "timetable-break-row"
            : ""
        }">

          <td>
            <strong>
              ${escapeHTML(rowLabel)}
            </strong>

            ${
              timeText
                ? `
                  <br>
                  <small>
                    ${timeText}
                  </small>
                `
                : ""
            }
          </td>
      `;

      getDays().forEach(function (dayName) {
        const event =
          row.events[dayName];

        if (isSpecialEvent(event)) {
          html += `
            <td class="timetable-break-cell">
              <strong>
                ${escapeHTML(
                  getSpecialEventLabel(event)
                )}
              </strong>
            </td>
          `;
        } else {
          html += `
            <td>—</td>
          `;
        }
      });

      html += `
        </tr>
      `;
    });

    body.innerHTML = html;
  }

  /*
   * =========================================================
   * FINAL TIMETABLE
   * =========================================================
   */

  function renderFinalTimetable(result) {
    const body =
      getElement("timetableBody");

    if (
      !body ||
      !result ||
      !Array.isArray(result.rows)
    ) {
      renderDefaultGrid();
      return;
    }

    const placementMap =
      createPlacementMap(
        result.rows
      );

    const timeRows =
      getTimeRows();

    if (timeRows.length === 0) {
      renderDefaultGrid();
      return;
    }

    let html = "";

    timeRows.forEach(function (row) {
      const periodNumber =
        row.periodNumber;

      let periodText = "";

      if (periodNumber !== null) {
        periodText =
          "Period " + periodNumber;
      } else {
        getDays().some(function (dayName) {
          const event =
            row.events[dayName];

          if (isSpecialEvent(event)) {
            periodText =
              getSpecialEventLabel(event);

            return true;
          }

          return false;
        });
      }

      const timeText =
        row.startTime && row.endTime
          ? escapeHTML(row.startTime) +
            " – " +
            escapeHTML(row.endTime)
          : "";

      let specialRow = false;

      getDays().forEach(function (dayName) {
        const event =
          row.events[dayName];

        if (isSpecialEvent(event)) {
          specialRow = true;
        }
      });

      html += `
        <tr class="${
          specialRow
            ? "timetable-break-row"
            : ""
        }">

          <td>
            <strong>
              ${escapeHTML(periodText)}
            </strong>

            ${
              timeText
                ? `
                  <br>
                  <small>
                    ${timeText}
                  </small>
                `
                : ""
            }
          </td>
      `;

      getDays().forEach(function (dayName) {
        const event =
          row.events[dayName];

        if (isSpecialEvent(event)) {
          html += `
            <td class="timetable-break-cell">
              <strong>
                ${escapeHTML(
                  getSpecialEventLabel(event)
                )}
              </strong>
            </td>
          `;

          return;
        }

        const key =
          dayName +
          "|" +
          periodNumber;

        const placements =
          placementMap[key] || [];

        html += `
          <td>
            ${
              placements.length
                ? renderPlacement(placements)
                : (
                    renderSpecialActivities(
                      dayName,
                      periodNumber
                    ) || "—"
                  )
            }
          </td>
        `;
      });

      html += `
        </tr>
      `;
    });

    body.innerHTML = html;
  }

  /*
   * =========================================================
   * RENDER
   * =========================================================
   */

  function render() {
    const table =
      getElement("schoolTimetable");

    if (!table) {
      return;
    }

    table.style.display = "table";

    renderDefaultGrid();

    if (
      window.SWIT_TIMETABLE &&
      typeof window.SWIT_TIMETABLE.get ===
        "function"
    ) {
      const result =
        window.SWIT_TIMETABLE.get();

      if (
        result &&
        result.valid === true &&
        result.status === "complete"
      ) {
        renderFinalTimetable(result);
      }
    }
  }

  function generate() {
    if (
      !window.SWIT_TIMETABLE ||
      typeof window.SWIT_TIMETABLE.generate !==
        "function"
    ) {
      renderDefaultGrid();
      return null;
    }

    const result =
      window.SWIT_TIMETABLE.generate();

    if (
      result &&
      result.valid === true &&
      result.status === "complete"
    ) {
      renderFinalTimetable(result);
    } else {
      renderDefaultGrid();
    }

    return result;
  }

  /*
   * =========================================================
   * INITIALIZATION
   * =========================================================
   */

  function initialize() {
    render();

    document.addEventListener(
      "swit:automatic-allocation-complete",
      function () {
        renderDefaultGrid();
      }
    );

    document.addEventListener(
      "swit:conflict-detection-complete",
      function () {
        generate();
      }
    );
  }

  window.SWIT_TIMETABLE_UI = {
    initialize: initialize,
    generate: generate,
    render: render
  };

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
