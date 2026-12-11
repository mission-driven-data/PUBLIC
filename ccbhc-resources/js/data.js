/* Gets the CSV files and turns them into the resources and clinics the page uses. */
"use strict";

const CSV_FILES = {
  "resources.csv": ["id", "title", "description", "link", "link text", "topics", "roles", "format",
                    "module", "sessions", "added", "status"],
  "mn_pages.csv": ["resource id", "label", "url", "order"],
  "clinics.csv": ["code", "name", "state"]
};
const CSV_NAMES = Object.keys(CSV_FILES);
const LIST_SEPARATOR = ";";   // between the values in a topics, roles or sessions cell
const STATUSES = ["live", "coming", "hidden"];

// Filled in by useLibraryData() before anything else runs
let allResources = [];
let allClinics = [];
let resourceById = new Map();   // looked up by ID in capitals
let clinicByCode = new Map();


// ---------- Getting the files ----------

// Browsers don't let a page opened by double-click read the files next to it
const isOpenedFromDisk = location.protocol === "file:";

// Returns the text of each CSV file, by file name
async function getCsvTexts() {
  return isOpenedFromDisk ? askForCsvFiles() : fetchCsvFiles();
}

async function fetchCsvFiles() {
  const texts = {};
  await Promise.all(CSV_NAMES.map(async (name) => {
    const response = await fetch("data/" + name, { cache: "no-cache" });
    if (!response.ok) throw new Error("data/" + name + " could not be loaded (error " + response.status + ").");
    texts[name] = decodeCsvBytes(await response.arrayBuffer());
  }));
  return texts;
}

// Asks the person previewing to choose the CSV files, and waits until all of them are chosen
function askForCsvFiles() {
  showPreviewMessage("You're previewing the library on your computer. Choose the CSV files in the data folder " +
    "(" + CSV_NAMES.join(", ") + "): select all three at once.");

  return new Promise((resolve, reject) => {
    const picker = byId("preview-files");
    picker.addEventListener("change", () => {
      const chosen = new Map([...picker.files].map((file) => [file.name.toLowerCase(), file]));
      const missing = CSV_NAMES.filter((name) => !chosen.has(name));
      if (missing.length) {
        showPreviewMessage("Please choose all three files at once. Missing: " + missing.join(", ") + ".");
        return;
      }
      picker.disabled = true;
      readChosenFiles(chosen).then(resolve, reject);
    });
  });
}

async function readChosenFiles(chosen) {
  const texts = {};
  for (const name of CSV_NAMES) {
    texts[name] = decodeCsvBytes(await chosen.get(name).arrayBuffer());
  }
  return texts;
}

function showPreviewMessage(message) {
  byId("preview").hidden = false;
  byId("preview-message").textContent = message;
}


// ---------- Turning the files into resources and clinics ----------

function buildLibraryData(csvTexts) {
  const records = (name) => parseCsv(csvTexts[name], name, CSV_FILES[name]);
  const resources = records("resources.csv").map(toResource);
  const clinics = records("clinics.csv").map(toClinic);
  const mnPages = records("mn_pages.csv").map(toMnPage);

  if (resources.length === 0) throw new Error("resources.csv has no resources in it.");
  addMnPages(resources, mnPages);
  return { resources, clinics, mnPages };
}

function toResource(record) {
  if (record["id"] === "") throw new Error("resources.csv, row " + record.rowNumber + ": the id is empty.");
  return {
    id: record["id"],
    title: record["title"],
    description: record["description"],
    link: record["link"],
    linkText: record["link text"],
    mnPages: [],   // filled in by addMnPages
    topic: splitList(record["topics"]),
    role: splitList(record["roles"]),
    format: record["format"],
    module: record["module"],
    session: splitList(record["sessions"]),
    added: toIsoDate(record["added"]),
    status: record["status"].toLowerCase()
  };
}

function toClinic(record) {
  return { code: record["code"], name: record["name"], state: record["state"] };
}

function toMnPage(record) {
  return {
    resourceId: record["resource id"],
    label: record["label"],
    url: record["url"],
    order: Number(record["order"]) || 0,
    rowNumber: record.rowNumber
  };
}

// "Leadership; Quality staff" becomes ["Leadership", "Quality staff"]
function splitList(cell) {
  return cell.split(LIST_SEPARATOR).map((value) => value.trim()).filter((value) => value !== "");
}

// Excel rewrites 2026-12-15 as 12/15/2026 when it saves a CSV, so both are accepted
function toIsoDate(text) {
  const parts = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/);
  if (!parts) return text;
  const [, month, day, year] = parts;
  const fullYear = year.length === 2 ? "20" + year : year;
  return fullYear + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0");
}

function addMnPages(resources, mnPages) {
  for (const resource of resources) {
    resource.mnPages = mnPages
      .filter((page) => page.resourceId.toUpperCase() === resource.id.toUpperCase())
      .sort((a, b) => a.order - b.order)
      .map((page) => ({ label: page.label, url: page.url }));
  }
}

function useLibraryData({ resources, clinics }) {
  allResources = resources;
  allClinics = clinics;
  resourceById = new Map(resources.map((resource) => [resource.id.toUpperCase(), resource]));
  clinicByCode = new Map(clinics.map((clinic) => [clinic.code, clinic]));
}


// ---------- Spotting likely mistakes ----------

// Things that don't stop the page working but are probably typing mistakes. They are written to the
// browser console, and shown on the page while previewing. Visitors never see them.
function findLikelyMistakes({ resources, mnPages }) {
  const mistakes = [];
  const seenIds = new Set();

  for (const resource of resources) {
    const id = resource.id.toUpperCase();
    if (seenIds.has(id)) mistakes.push(resource.id + ": this id is used more than once.");
    seenIds.add(id);

    if (!STATUSES.includes(resource.status)) {
      mistakes.push(resource.id + ': the status "' + resource.status + '" is not live, coming or hidden, so it is not shown.');
    }
    if (resource.added && Number.isNaN(Date.parse(resource.added + "T00:00:00"))) {
      mistakes.push(resource.id + ': the added date "' + resource.added + '" is not a date like 2026-12-15.');
    }
    if (resource.status === "live" && !resource.link) mistakes.push(resource.id + ": the link is empty.");
    for (const column of ["title", "format", "module"]) {
      if (!resource[column]) mistakes.push(resource.id + ": the " + column + " is empty.");
    }
  }

  for (const page of mnPages) {
    const where = "mn_pages.csv, row " + page.rowNumber + ": ";
    if (!seenIds.has(page.resourceId.toUpperCase())) {
      mistakes.push(where + 'no resource has the id "' + page.resourceId + '".');
    }
    if (!page.label || !page.url) mistakes.push(where + "the label or url is empty.");
  }
  return mistakes;
}

function reportLikelyMistakes(mistakes) {
  for (const mistake of mistakes) console.warn("[library data] " + mistake);
  if (!isOpenedFromDisk) return;

  const result = mistakes.length
    ? "Please check:\n" + mistakes.join("\n")
    : "No problems found.";
  showPreviewMessage("Previewing on your computer. " + result +
    "\nTo see a change: save the CSV, reload this page and choose the files again.");
}
