/*
 * SWIT — ID TIMETABLE ALLOCATION CONTROLLER
 * Connects the existing button to the ID-based engine.
 * Generates and validates drafts only. Never publishes.
 */
"use strict";

(function (window, document) {
  function initialize() {
    const button = document.getElementById("runAutomaticAllocation");
    const container = document.getElementById("automaticAllocationContainer");

    if (!button || !container || button.dataset.idEngineBound === "true") {
      return;
    }

    button.dataset.idEngineBound = "true";
    const originalLabel = button.textContent.trim();

    function display(title, lines) {
      container.replaceChildren();

      const heading = document.createElement("h3");
      heading.textContent = title;
      container.appendChild(heading);

      (lines || []).forEach(line => {
        const paragraph = document.createElement("p");
        paragraph.textContent = String(line);
        container.appendChild(paragraph);
      });
    }

    function showErrors(errors) {
      display("Allocation could not be completed", errors.length
        ? errors
        : ["The engine did not provide further details."]);
    }

    function runAllocation() {
      const engine = window.ID_TIMETABLE_ENGINE;

      if (!engine) {
        display("Allocation engine unavailable", [
          "The ID-based timetable engine has not loaded. Refresh the page and try again."
        ]);
        return;
      }

      button.disabled = true;
      button.textContent = "Generating Draft...";

      try {
        const source = engine.collectSpecification();

        if (!source.success) {
          showErrors(source.errors || []);
          return;
        }

        const prepared = engine.prepareSchedulingData();

        if (!prepared.success) {
          showErrors(prepared.errors || []);
          return;
        }

        if (!prepared.capacitySufficient) {
          const capacityErrors = [];

          (prepared.classCapacity || []).filter(item => !item.capacitySufficient)
            .forEach(item => capacityErrors.push(
              "Insufficient periods for class: " + item.className
            ));

          (prepared.teacherCapacity || []).filter(item => !item.capacitySufficient)
            .forEach(item => capacityErrors.push(
              "Insufficient weekly capacity for teacher: " + item.teacherName
            ));

          showErrors(capacityErrors.length ? capacityErrors : [
            "Class or teacher weekly capacity is insufficient."
          ]);
          return;
        }

        const draft = engine.generateDraft();

        if (!draft.success) {
          showErrors(draft.errors || [
            "The engine could not place all required lessons.",
            "Placed: " + (draft.placedPlacements ?? 0),
            "Required: " + (draft.requiredPlacements ?? prepared.totalRequiredPeriods)
          ]);
          return;
        }

        const validation = engine.validateDraft(draft);

        if (!validation.valid) {
          display("Draft rejected — validation failed", [
            "Placed: " + draft.placedPlacements,
            "Required: " + draft.requiredPlacements,
            ...(validation.errors || [])
          ]);
          return;
        }

        const savedRecord = {
          status: "awaiting-review",
          createdAt: new Date().toISOString(),
          engineVersion: draft.engineVersion,
          draft: draft,
          validation: validation,
          specification: engine.getSpecification()
        };

        try {
          localStorage.setItem(
            "switIdTimetableReview",
            JSON.stringify(savedRecord)
          );
        } catch (storageError) {
          display("Draft could not be saved", [
            "Browser storage rejected the draft.",
            storageError.message || String(storageError)
          ]);
          return;
        }

        display("Draft generated, validated and saved", [
          "Classes: " + source.counts.classes,
          "Teachers: " + source.counts.teachers,
          "Subjects: " + source.counts.subjects,
          "Teaching allocations: " + source.counts.allocations,
          "Lessons placed: " + draft.placedPlacements,
          "Lessons required: " + draft.requiredPlacements,
          "Placements independently checked: " + validation.checkedPlacements,
          "Validation: PASSED",
          "Status: SAVED — AWAITING ADMINISTRATOR REVIEW.",
          "Publication: NOT PUBLISHED."
        ]);
      } catch (error) {
        display("Allocation error", [
          error && error.message ? error.message : String(error)
        ]);
      } finally {
        button.disabled = false;
        button.textContent = originalLabel;
      }
    }

    button.addEventListener("click", runAllocation);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})(window, document);
