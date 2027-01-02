/* =========================================================
   SWIT — DOUBLE PERIOD SCHOOL SETUP
   Stores school instructions inside SWIT_CONFIG.
   ========================================================= */

(function () {
  "use strict";

  const ids = {
    allocation: "doublePeriodAllocation",
    day: "doublePeriodDay",
    first: "doublePeriodFirst",
    second: "doublePeriodSecond",
    save: "saveDoublePeriod",
    records: "doublePeriodRecords",
    message: "doublePeriodMessage"
  };

  function element(name) {
    return document.getElementById(ids[name]);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function getRecords() {
    const config = window.SWIT_CONFIG.get();
    return Array.isArray(config.doublePeriodSchedule)
      ? config.doublePeriodSchedule
      : [];
  }

  function getAllocationLabel(allocation) {
    const teacher = window.SWIT_TEACHERS?.getAll?.()
      .find(item => item.id === allocation.teacherId);
    const subject = window.SWIT_SUBJECTS?.getAll?.()
      .find(item => item.id === allocation.subjectId);
    const schoolClass = window.SWIT_CLASSES?.getAll?.()
      .find(item => item.id === allocation.classId);

    return [
      subject?.name || "Unknown subject",
      schoolClass?.name || "Unknown class",
      teacher?.name || "Unknown teacher"
    ].join(" — ");
  }

  function fillSelect(select, options, placeholder) {
    if (!select) return;

    const previous = select.value;
    select.innerHTML =
      `<option value="">${escapeHtml(placeholder)}</option>` +
      options.map(item =>
        `<option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>`
      ).join("");

    if (options.some(item => String(item.value) === previous)) {
      select.value = previous;
    }
  }

  function renderPeriods() {
    const config = window.SWIT_CONFIG.get();
    const count = Number(config.schoolStructure?.numberOfPeriods) || 0;
    const periods = Array.from({ length: count }, (_, index) => ({
      value: String(index + 1),
      label: `Period ${index + 1}`
    }));

    fillSelect(element("first"), periods, "Select first period");
    fillSelect(element("second"), periods, "Select second period");
  }

  function renderRecords() {
    const container = element("records");
    if (!container) return;

    const records = getRecords();

    if (!records.length) {
      container.innerHTML = "<p>No double-period instructions saved.</p>";
      return;
    }

    container.innerHTML = `
      <h4>Saved Double Period Instructions</h4>
      ${records.map(record => {
        const allocation = window.SWIT_ALLOCATIONS.get(record.allocationId);
        const label = allocation
          ? getAllocationLabel(allocation)
          : "Allocation no longer available";

        return `
          <div class="double-period-record">
            <p>
              <strong>${escapeHtml(label)}</strong><br>
              ${escapeHtml(record.day)} —
              Period ${escapeHtml(record.firstPeriod)} and
              Period ${escapeHtml(record.secondPeriod)}
            </p>
            <button type="button"
              data-remove-double-period="${escapeHtml(record.id)}">
              Remove
            </button>
          </div>
        `;
      }).join("")}
    `;
  }

  function render() {
    const allocations = window.SWIT_ALLOCATIONS?.getAll?.() || [];
    const config = window.SWIT_CONFIG.get();
    const days = Array.isArray(config.schoolDays) ? config.schoolDays : [];

    fillSelect(
      element("allocation"),
      allocations.map(item => ({
        value: item.id,
        label: getAllocationLabel(item)
      })),
      "Select allocation"
    );

    fillSelect(
      element("day"),
      days.map(day => ({ value: day, label: day })),
      "Select day"
    );

    renderPeriods();
    renderRecords();
  }

  function showMessage(message, error = false) {
    const target = element("message");
    if (!target) return;
    target.textContent = message;
    target.style.color = error ? "red" : "green";
  }

  function saveInstruction() {
    const allocationId = element("allocation")?.value;
    const day = element("day")?.value;
    const firstPeriod = Number(element("first")?.value);
    const secondPeriod = Number(element("second")?.value);

    if (!allocationId || !day || !firstPeriod || !secondPeriod) {
      showMessage("Please complete all double-period fields.", true);
      return;
    }

    if (secondPeriod !== firstPeriod + 1) {
      showMessage("The second period must immediately follow the first.", true);
      return;
    }

    const allocation = window.SWIT_ALLOCATIONS.get(allocationId);
    if (!allocation) {
      showMessage("The selected allocation could not be found.", true);
      return;
    }

    const records = getRecords();

    const duplicate = records.some(record =>
      record.allocationId === allocationId &&
      record.day === day &&
      Number(record.firstPeriod) === firstPeriod
    );

    if (duplicate) {
      showMessage("This double-period instruction already exists.", true);
      return;
    }

    records.push({
      id: `DP-${Date.now()}`,
      allocationId,
      day,
      firstPeriod,
      secondPeriod,
      enabled: true
    });

    window.SWIT_CONFIG.update({
      doublePeriodSchedule: records
    });

    renderRecords();
    showMessage("Double-period instruction saved successfully.");

    element("allocation").value = "";
    element("day").value = "";
    element("first").value = "";
    element("second").value = "";
  }

  function removeInstruction(id) {
    const records = getRecords().filter(record => record.id !== id);

    window.SWIT_CONFIG.update({
      doublePeriodSchedule: records
    });

    renderRecords();
    showMessage("Double-period instruction removed.");
  }

  function initialize() {
    if (!window.SWIT_CONFIG || !window.SWIT_ALLOCATIONS) {
      console.error("SWIT: Double Period Setup dependencies are unavailable.");
      return;
    }

    render();

    element("save")?.addEventListener("click", saveInstruction);

    element("records")?.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-double-period]");
      if (button) {
        removeInstruction(button.dataset.removeDoublePeriod);
      }
    });

    console.log("SWIT Double Period Setup loaded.");
  }

  document.addEventListener("DOMContentLoaded", initialize);
})();
