/* Which clinic the visitor is with: from a ?c= link first, otherwise what this browser remembers. */
"use strict";

const CLINIC_STORE_KEY = "ccbhct_library_clinic";

// source is "link", "self_reported", "skipped", "none" (not asked yet) or "link_unknown_code"
let visitorClinic = { code: "", source: "none" };


// ---------- Remembering the clinic ----------

// If the browser blocks storage, everything still works; the question is just asked again next visit
function loadSavedClinic() {
  try {
    visitorClinic = JSON.parse(localStorage.getItem(CLINIC_STORE_KEY)) || visitorClinic;
  } catch {
    // nothing saved, or storage is blocked
  }
}

function saveClinic() {
  try {
    localStorage.setItem(CLINIC_STORE_KEY, JSON.stringify(visitorClinic));
  } catch {
    // storage is blocked
  }
}

function setClinic(code, source) {
  visitorClinic = { code, source };
  saveClinic();
}

function readClinicFromLink() {
  const code = pageParam("c").trim().toLowerCase();
  if (!code) return;

  if (clinicByCode.has(code)) {
    setClinic(code, "link");
  } else {
    // A mistyped code counts for this visit only, so it can't stick to the browser
    visitorClinic = { code, source: "link_unknown_code" };
  }
}

// How reports name the clinic
function clinicCodeForReports() {
  return visitorClinic.code || "(not set)";
}


// ---------- The clinic question ----------

// "ask": the question. "known": "Clinic: X  Change". "skipped": a quiet link at the bottom of the page.
function showClinicQuestion(mode) {
  byId("clinic-ask").hidden = mode !== "ask";
  byId("clinic-known").hidden = mode !== "known";
  byId("clinic-footer").hidden = mode !== "skipped";
  if (mode === "known") {
    byId("clinic-name").textContent = clinicByCode.get(visitorClinic.code).name;
  }
}

function firstClinicQuestionMode() {
  if (clinicByCode.has(visitorClinic.code)) return "known";
  if (visitorClinic.source === "skipped") return "skipped";
  return "ask";
}

// Dropdown options, grouped by state
function fillClinicDropdown() {
  const states = [...new Set(allClinics.map((clinic) => clinic.state))];
  byId("clinic-select").insertAdjacentHTML("beforeend", states.map(stateOptionsHtml).join(""));
}

function stateOptionsHtml(state) {
  const options = allClinics
    .filter((clinic) => clinic.state === state)
    .map((clinic) => `<option value="${escapeHtml(clinic.code)}">${escapeHtml(clinic.name)}</option>`);
  return `<optgroup label="${escapeHtml(state)}">${options.join("")}</optgroup>`;
}

function onClinicSave() {
  const code = byId("clinic-select").value;
  if (!code) {
    byId("clinic-select").focus();
    return;
  }
  setClinic(code, "self_reported");
  track("clinic_select", { selected_clinic: code });
  showClinicQuestion("known");
}

function onClinicSkip() {
  setClinic("", "skipped");
  track("clinic_select", { selected_clinic: "(skipped)" });
  showClinicQuestion("skipped");
}

function onClinicFooter() {
  showClinicQuestion("ask");
  byId("clinic-ask").scrollIntoView();
}

function setUpClinicQuestion() {
  fillClinicDropdown();
  byId("clinic-save").addEventListener("click", onClinicSave);
  byId("clinic-skip").addEventListener("click", onClinicSkip);
  byId("clinic-change").addEventListener("click", () => showClinicQuestion("ask"));
  byId("clinic-footer").addEventListener("click", onClinicFooter);
  showClinicQuestion(firstClinicQuestionMode());
}
