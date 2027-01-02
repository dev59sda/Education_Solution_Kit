/*
 * SWIT — ADMINISTRATOR TIMETABLE REVIEW
 * Review and approval only. Publishing is a separate future action.
 */
"use strict";

(function (window, document) {
  const KEY = "switIdTimetableReview";

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function initialize() {
    const panel = document.getElementById("administratorControlPanel");
    if (!panel || document.getElementById("idTimetableReviewPanel")) return;

    const section = element("div");
    section.id = "idTimetableReviewPanel";
    section.className = "module-card";

    section.appendChild(element("h3", "Automatic Timetable Review"));
    section.appendChild(element(
      "p",
      "Inspect the saved, validated draft before approving it. Approval does not publish the timetable."
    ));

    const status = element("p", "No saved draft is currently available.");
    status.id = "idTimetableReviewStatus";
    section.appendChild(status);

    const details = element("div");
    details.id = "idTimetableReviewDetails";
    section.appendChild(details);

    const reviewButton = element("button", "LOAD / REFRESH SAVED DRAFT");
    reviewButton.type = "button";
    section.appendChild(reviewButton);

    const approveButton = element("button", "APPROVE REVIEWED TIMETABLE");
    approveButton.type = "button";
    approveButton.disabled = true;
    section.appendChild(approveButton);

    const publishButton = element("button", "PUBLISH APPROVED TIMETABLE");
    publishButton.type = "button";
    publishButton.disabled = true;
    section.appendChild(publishButton);

    panel.appendChild(section);

    function getRecord() {
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (error) {
        status.textContent = "Saved draft cannot be read: " + error.message;
        return null;
      }
    }

    function render() {
      details.replaceChildren();
      approveButton.disabled = true;
      publishButton.disabled = true;

      if (!window.SWIT_ADMIN_AUTH || !window.SWIT_ADMIN_AUTH.isLoggedIn()) {
        status.textContent = "Administrator login is required to review drafts.";
        return;
      }

      const record = getRecord();
      if (!record || !record.draft || !record.specification) {
        status.textContent = "No saved draft is available. Run Automatic Allocation first.";
        return;
      }

      const draft = record.draft;
      const spec = record.specification;
      const validation = record.validation || {};

      status.textContent =
        "Status: " + record.status.toUpperCase() +
        " | Generated: " + new Date(record.createdAt).toLocaleString();

      details.appendChild(element("p",
        "Classes: " + spec.classes.length +
        " | Teachers: " + spec.teachers.length +
        " | Subjects: " + spec.subjects.length
      ));
      details.appendChild(element("p",
        "Lessons placed: " + draft.placedPlacements +
        " | Required: " + draft.requiredPlacements +
        " | Validation: " + (validation.valid ? "PASSED" : "FAILED")
      ));

      const classNames = new Map(spec.classes.map(item => [
        item.id, item.name || item.code || item.id
      ]));
      const teacherNames = new Map(spec.teachers.map(item => [
        item.id, item.name || item.id
      ]));
      const subjectNames = new Map(spec.subjects.map(item => [
        item.id, item.name || item.subjectName || item.id
      ]));

      const weekOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      const days = [...new Set(draft.placements.map(item => item.day))]
        .sort((a, b) => weekOrder.indexOf(a) - weekOrder.indexOf(b));

      spec.classes.forEach(schoolClass => {
        const heading = element("h4",
          "Class: " + (classNames.get(schoolClass.id) || schoolClass.id)
        );
        details.appendChild(heading);

        const table = element("table");
        const header = element("tr");
        ["Day", "Period", "Time", "Subject", "Teacher", "Type"].forEach(label => {
          header.appendChild(element("th", label));
        });
        table.appendChild(header);

        const rows = draft.placements
          .filter(item => item.classId === schoolClass.id)
          .sort((a, b) => days.indexOf(a.day) - days.indexOf(b.day) ||
            a.periodNumber - b.periodNumber);

        rows.forEach(item => {
          const row = element("tr");
          [
            item.day,
            item.periodNumber,
            (item.startTime || "") + " – " + (item.endTime || ""),
            subjectNames.get(item.subjectId) || item.subjectId,
            teacherNames.get(item.teacherId) || item.teacherId,
            item.isCombined ? "Combined Class" : item.fixed ? "Administrator fixed" : "Generated"
          ].forEach(value => row.appendChild(element("td", value)));
          table.appendChild(row);
        });

        details.appendChild(table);
      });

      if (!validation.valid || !draft.success) {
        details.appendChild(element("p", "This draft cannot be approved because validation has not passed."));
        (validation.errors || []).forEach(error =>
          details.appendChild(element("p", error))
        );
        return;
      }

      if (record.status === "approved") {
        if (record.publicationStatus === "published") {
          details.appendChild(element("p",
            "PUBLISHED — " + new Date(record.publishedAt).toLocaleString()
          ));
          return;
        }

        details.appendChild(element("p",
          "APPROVED — this timetable is ready for publication."
        ));
        publishButton.disabled = false;
        return;
      }

      approveButton.disabled = false;
    }

    reviewButton.addEventListener("click", render);

    approveButton.addEventListener("click", function () {
      if (!window.SWIT_ADMIN_AUTH || !window.SWIT_ADMIN_AUTH.isLoggedIn()) {
        status.textContent = "Administrator login is required.";
        return;
      }

      const record = getRecord();
      if (!record || !record.validation || !record.validation.valid ||
          !record.draft || !record.draft.success) {
        status.textContent = "Approval refused: a successfully validated draft is required.";
        return;
      }

      if (!window.confirm(
        "Approve this reviewed timetable draft?\n\n" +
        "This records administrator approval only. It does NOT publish the timetable."
      )) return;

      record.status = "approved";
      record.approvedAt = new Date().toISOString();

      try {
        localStorage.setItem(KEY, JSON.stringify(record));
        status.textContent = "APPROVED — saved as an approved draft. NOT PUBLISHED.";
        render();
      } catch (error) {
        status.textContent = "Approval could not be saved: " + error.message;
      }
    });

    publishButton.addEventListener("click", function () {
      if (!window.SWIT_ADMIN_AUTH || !window.SWIT_ADMIN_AUTH.isLoggedIn()) {
        status.textContent = "Administrator login is required.";
        return;
      }

      if (!window.SWIT_TIMETABLE ||
          typeof window.SWIT_TIMETABLE.publishApprovedDraft !== "function") {
        status.textContent = "Publication engine is unavailable. Refresh the application.";
        return;
      }

      if (!window.confirm(
        "Publish the approved timetable now?\\n\\n" +
        "This will replace the current final timetable."
      )) return;

      const result = window.SWIT_TIMETABLE.publishApprovedDraft();

      if (!result || result.valid !== true || result.status !== "complete") {
        status.textContent = result && result.message
          ? result.message
          : "Publication failed.";
        return;
      }

      status.textContent = "PUBLISHED — approved timetable saved to the final timetable.";
      render();
    });

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})(window, document);
