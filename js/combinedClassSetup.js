/* SWIT Combined Class Setup */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));

  function records(api) {
    try { return api && typeof api.getAll === "function" ? api.getAll() : []; }
    catch (_) { return []; }
  }

  function getGroups() {
    const config = window.SWIT_CONFIG.get();
    return Array.isArray(config.combinedClassGroups) ? config.combinedClassGroups : [];
  }

  function saveGroups(groups) {
    window.SWIT_CONFIG.update({ combinedClassGroups: groups });
  }

  function initialize() {
    if (!$("combinedClassSetup")) {
      const anchor = $("doublePeriodAllocation");
      if (!anchor) {
        console.error("Combined Class Setup: Double Period setup anchor not found.");
        return;
      }
      const card = anchor.closest(".module-card") ||
        anchor.closest(".card") || anchor.parentElement;
      if (!card || !card.parentElement) return;

      const section = document.createElement("div");
      section.className = "card";
      section.id = "combinedClassSetup";
      section.innerHTML = `
        <h3>Combined Class Setup</h3>
        <p>Select two or more existing classes, then assign the subject, teacher and weekly periods for each shared lesson.</p>
        <div id="combinedClassForm">
          <label for="combinedGroupName">Group name</label>
          <input id="combinedGroupName" type="text" placeholder="e.g. JSS 1 and JSS 2 combined">
          <p><strong>Participating classes</strong></p>
          <div id="combinedClassChoices"></div>
          <hr>
          <p><strong>Shared lesson assignments</strong></p>
          <div id="combinedAssignments"></div>
          <button type="button" id="addCombinedAssignment">Add subject and teacher</button>
          <button type="button" id="saveCombinedGroup">Save Combined Class</button>
          <button type="button" id="cancelCombinedEdit" style="display:none">Cancel edit</button>
          <p id="combinedClassMessage" role="status"></p>
        </div>
        <hr>
        <h4>Saved Combined Class Groups</h4>
        <div id="combinedClassRecords"></div>
      `;
      if (card.nextElementSibling) {
        card.parentElement.insertBefore(section, card.nextElementSibling);
      } else {
        card.parentElement.appendChild(section);
      }
    }

    renderChoices();
    renderAssignments();
    renderGroups();

    $("addCombinedAssignment").onclick = () => addAssignmentRow();
    $("saveCombinedGroup").onclick = saveGroup;
    $("cancelCombinedEdit").onclick = resetForm;
  }

  function renderChoices(selected = []) {
    const classes = records(window.SWIT_CLASSES);
    $("combinedClassChoices").innerHTML = classes.length
      ? classes.map(c => `
          <label style="display:block;margin:6px 0">
            <input type="checkbox" class="combined-class-choice" value="${esc(c.id)}"
              ${selected.includes(c.id) ? "checked" : ""}>
            ${esc(c.name)}
          </label>`).join("")
      : "<p>No registered classes are available.</p>";
  }

  function assignmentRow(data = {}) {
    const subjects = records(window.SWIT_SUBJECTS);
    const teachers = records(window.SWIT_TEACHERS);
    const row = document.createElement("div");
    row.className = "combined-assignment-row";
    row.style.cssText = "border:1px solid #ccc;padding:10px;margin:8px 0;border-radius:6px";
    row.innerHTML = `
      <label>Subject</label>
      <select class="combined-subject">
        <option value="">Select subject</option>
        ${subjects.map(s => `<option value="${esc(s.id)}" ${s.id === data.subjectId ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
      </select>
      <label>Teacher</label>
      <select class="combined-teacher">
        <option value="">Select teacher</option>
        ${teachers.map(t => `<option value="${esc(t.id)}" ${t.id === data.teacherId ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
      </select>
      <label>Periods per week</label>
      <input class="combined-periods" type="number" min="1" step="1"
        value="${esc(data.periodsPerWeek || 1)}">
      <button type="button" class="remove-combined-assignment">Remove assignment</button>
    `;
    row.querySelector(".remove-combined-assignment").onclick = () => row.remove();
    return row;
  }

  function renderAssignments(items = [{}]) {
    const container = $("combinedAssignments");
    container.innerHTML = "";
    items.forEach(item => container.appendChild(assignmentRow(item)));
  }

  function addAssignmentRow(data = {}) {
    $("combinedAssignments").appendChild(assignmentRow(data));
  }

  function message(text, error = false) {
    const el = $("combinedClassMessage");
    el.textContent = text;
    el.style.color = error ? "#b00020" : "";
  }

  function resetForm() {
    $("combinedGroupName").value = "";
    renderChoices();
    renderAssignments();
    $("combinedClassSetup").removeAttribute("data-editing");
    $("saveCombinedGroup").textContent = "Save Combined Class";
    $("cancelCombinedEdit").style.display = "none";
    message("");
  }

  function saveGroup() {
    const name = $("combinedGroupName").value.trim();
    const classIds = Array.from(document.querySelectorAll(".combined-class-choice:checked"))
      .map(el => el.value);
    const rows = Array.from(document.querySelectorAll(".combined-assignment-row"));
    const assignments = [];

    if (!name) return message("Enter a group name.", true);
    if (classIds.length < 2) return message("Select at least two classes.", true);

    for (const row of rows) {
      const subjectId = row.querySelector(".combined-subject").value;
      const teacherId = row.querySelector(".combined-teacher").value;
      const periodsPerWeek = Number(row.querySelector(".combined-periods").value);
      if (!subjectId || !teacherId || !Number.isInteger(periodsPerWeek) || periodsPerWeek < 1) {
        return message("Every assignment needs a subject, teacher and positive whole number of weekly periods.", true);
      }
      assignments.push({
        assignmentId: (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : "CCA-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        subjectId, teacherId, periodsPerWeek
      });
    }

    if (!assignments.length) return message("Add at least one shared lesson assignment.", true);

    const groups = getGroups();
    const editingId = $("combinedClassSetup").getAttribute("data-editing");
    const existing = groups.find(g => g.groupId === editingId);
    const group = {
      groupId: editingId || ("CCG-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8)),
      groupName: name,
      classIds,
      assignments,
      status: "active",
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const next = editingId
      ? groups.map(g => g.groupId === editingId ? group : g)
      : [...groups, group];

    try {
      saveGroups(next);
      resetForm();
      renderGroups();
      message("Combined Class group saved.");
    } catch (error) {
      console.error(error);
      message("Could not save the Combined Class group.", true);
    }
  }

  function renderGroups() {
    const container = $("combinedClassRecords");
    const groups = getGroups();
    const classes = records(window.SWIT_CLASSES);
    const subjects = records(window.SWIT_SUBJECTS);
    const teachers = records(window.SWIT_TEACHERS);

    if (!groups.length) {
      container.innerHTML = "<p>No Combined Class groups have been saved.</p>";
      return;
    }

    container.innerHTML = groups.map(g => {
      const classNames = (g.classIds || []).map(id => classes.find(c => c.id === id)?.name || id);
      const lessons = (g.assignments || []).map(a => {
        const subject = subjects.find(s => s.id === a.subjectId)?.name || a.subjectId;
        const teacher = teachers.find(t => t.id === a.teacherId)?.name || a.teacherId;
        return `${esc(subject)} — ${esc(teacher)} — ${esc(a.periodsPerWeek)} periods/week`;
      });
      return `
        <div style="border:1px solid #ccc;padding:10px;margin:8px 0;border-radius:6px">
          <strong>${esc(g.groupName)}</strong>
          <p>Classes: ${classNames.map(esc).join(", ")}</p>
          <ul>${lessons.map(x => `<li>${x}</li>`).join("")}</ul>
          <button type="button" data-edit="${esc(g.groupId)}">Edit</button>
          <button type="button" data-remove="${esc(g.groupId)}">Remove</button>
        </div>`;
    }).join("");

    container.querySelectorAll("[data-edit]").forEach(button => {
      button.onclick = () => editGroup(button.getAttribute("data-edit"));
    });
    container.querySelectorAll("[data-remove]").forEach(button => {
      button.onclick = () => removeGroup(button.getAttribute("data-remove"));
    });
  }

  function editGroup(id) {
    const group = getGroups().find(g => g.groupId === id);
    if (!group) return;
    $("combinedGroupName").value = group.groupName || "";
    renderChoices(group.classIds || []);
    renderAssignments(group.assignments || [{}]);
    $("combinedClassSetup").setAttribute("data-editing", id);
    $("saveCombinedGroup").textContent = "Update Combined Class";
    $("cancelCombinedEdit").style.display = "";
    message("Editing saved group.");
    $("combinedClassSetup").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function removeGroup(id) {
    if (!window.confirm("Remove this Combined Class group?")) return;
    saveGroups(getGroups().filter(g => g.groupId !== id));
    renderGroups();
    message("Combined Class group removed.");
  }

  window.SWIT_COMBINED_CLASS_SETUP = Object.freeze({ initialize, render: renderGroups });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else {
    initialize();
  }
})();
