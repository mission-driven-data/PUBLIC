/* The library page: the list, the search box and the filter switches. */
"use strict";

const FILTER_GROUPS = [
  { key: "role", label: "Role" },
  { key: "topic", label: "Topic" },
  { key: "format", label: "Format" },
  { key: "program", label: "Program" }   // module and session together
];
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SEARCH_PAUSE_MS = 2000;       // how long someone must stop typing before a search is recorded
const SHORTEST_SEARCH = 3;          // shorter searches aren't recorded

let listItems = [];                 // the resources that can be shown, in list order
let lastRecordedSearch = "";
let searchTimer;

// The values switched on in each filter group, for example switchedOn.role
const switchedOn = {};
for (const group of FILTER_GROUPS) switchedOn[group.key] = new Set();

function showLibrary() {
  byId("library").hidden = false;
  listItems = buildListItems();
  buildFilterSwitches();
  listenForClicksAndTyping();
  byId("updated").textContent = "Last updated " + SETTINGS.LAST_UPDATED + ".";
  setUpClinicQuestion();
  renderList();
}


// ---------- Preparing the list ----------

// Live resources first, then "coming". "hidden" never shows.
function buildListItems() {
  const live = allResources.filter((resource) => resource.status === "live");
  const coming = allResources.filter((resource) => resource.status === "coming");
  return [...live, ...coming].map(toListItem);
}

// Adds the Program labels and the search text, worked out once here
function toListItem(resource) {
  const program = programLabels(resource);
  const searchWords = [resource.title, resource.description, resource.format,
                       ...resource.topic, ...resource.role, ...program];
  return { ...resource, program, searchText: searchWords.join(" ").toLowerCase() };
}

function programLabels(resource) {
  if (resource.session.length === 0) return [resource.module];
  return resource.session.map((session) => resource.module + ": Session " + session);
}


// ---------- Search and filter rules ----------

function currentSearchWords() {
  return byId("search").value.toLowerCase().split(/\s+/).filter(Boolean);
}

// Every search word must be found somewhere in the resource
function matchesSearch(item, searchWords) {
  return searchWords.every((word) => item.searchText.includes(word));
}

// Within a group, any switch that's on counts. A group with nothing on lets everything through.
function matchesGroup(item, groupKey) {
  const wanted = switchedOn[groupKey];
  if (wanted.size === 0) return true;
  return asList(item[groupKey]).some((value) => wanted.has(value));
}

// Every group must match. groupToSkip leaves one out, to count what each switch in it would show.
function matchesFilters(item, groupToSkip) {
  return FILTER_GROUPS.every(({ key }) => key === groupToSkip || matchesGroup(item, key));
}


// ---------- Drawing the list ----------

function renderList() {
  const searchWords = currentSearchWords();
  const shown = listItems.filter((item) => matchesSearch(item, searchWords) && matchesFilters(item));

  byId("count").textContent = countText(shown.length);
  byId("list").innerHTML = shown.map(rowHtml).join("") ||
    '<li class="empty">No resources match. Try turning off a filter or using a different search word.</li>';
  updateSwitchCounts(searchWords);
}

function countText(shownCount) {
  const total = listItems.length;
  return shownCount === total ? total + " resources" : shownCount + " of " + total + " resources";
}

function rowHtml(resource) {
  const description = visibleDescription(resource);
  return `<li class="row ${resource.status}">
        <h3>${escapeHtml(resource.title)}${isNew(resource) ? '<span class="badge">New</span>' : ""}</h3>
        <p class="meta">${escapeHtml(metaText(resource))}</p>
        ${description ? `<p class="desc">${escapeHtml(description)}</p>` : ""}
        <div class="actions">${actionsHtml(resource)}</div>
      </li>`;
}

// A description in square brackets, such as [NEEDS DESCRIPTION], is a note to the editor, not for visitors
function visibleDescription(resource) {
  return resource.description.startsWith("[") ? "" : resource.description;
}

// For example "Tool · Learning Series, Sessions 1 and 2"
function metaText(resource) {
  const place = [resource.module, sessionText(resource.session)].filter(Boolean).join(", ");
  return resource.format + " · " + place;
}

function sessionText(sessions) {
  if (sessions.length === 0) return "";
  if (sessions.length === 1) return "Session " + sessions[0];
  return "Sessions " + sessions.join(" and ");
}

function isNew(resource) {
  if (resource.status !== "live") return false;
  const daysSinceAdded = (Date.now() - new Date(resource.added + "T00:00:00")) / MS_PER_DAY;
  return daysSinceAdded >= 0 && daysSinceAdded <= SETTINGS.NEW_DAYS;   // false when the added date is empty
}

function actionsHtml(resource) {
  if (resource.status === "coming") return '<span class="soon">Coming soon</span>';
  return fileLinkHtml(resource) + mnLinksHtml(resource);
}

function fileLinkHtml(resource) {
  if (!resource.link) return "";
  return linkHtml(resource, {
    cssClass: "btn",
    url: resource.link,
    text: buttonText(resource),
    type: "file",
    screenReaderText: ": " + resource.title
  });
}

function mnLinksHtml(resource) {
  return resource.mnPages.map((page) => linkHtml(resource, {
    cssClass: "mn",
    url: page.url,
    text: page.label,
    type: "mn_page",
    screenReaderText: " for " + resource.title
  })).join("");
}

// Every link opens in a new tab (required inside MN) and says so to screen readers
function linkHtml(resource, { cssClass, url, text, type, screenReaderText }) {
  return `<a class="${cssClass}" href="${escapeHtml(url)}" target="_blank" rel="noopener"` +
    ` data-id="${escapeHtml(resource.id)}" data-type="${type}">` +
    `${escapeHtml(text)}<span class="sr-only">${escapeHtml(screenReaderText)} (opens in a new tab)</span></a>`;
}

// The resource's own link text if it has one, otherwise worked out from the link
function buttonText(resource) {
  if (resource.linkText) return resource.linkText;

  const extension = fileExtension(resource.link);
  const isOutside = resource.format === "External resource";
  if (extension === "pdf") return isOutside ? "Open PDF" : "Download PDF";
  if (extension.startsWith("xls")) return "Download Excel file";
  if (extension.startsWith("doc")) return "Download Word file";
  return isOutside ? "Open web page" : "Download";
}

// "https://site.com/Guide.PDF?x=1" gives "pdf"; no extension gives ""
function fileExtension(url) {
  const addressOnly = url.split(/[?#]/)[0];
  const found = addressOnly.match(/\.(\w+)$/);
  return found ? found[1].toLowerCase() : "";
}


// ---------- Filter switches ----------

// Built from the tags the resources actually use
function buildFilterSwitches() {
  for (const { key, label } of FILTER_GROUPS) {
    const values = valuesUsed(key);
    if (values.length === 0) continue;
    byId("filters").insertAdjacentHTML("beforeend",
      `<h2 id="h-${key}">${label}</h2><ul class="toggles" aria-labelledby="h-${key}">` +
      values.map((value) => switchHtml(key, value)).join("") + "</ul>");
  }
}

function valuesUsed(groupKey) {
  const values = [...new Set(listItems.flatMap((item) => asList(item[groupKey])))];
  if (groupKey !== "program") values.sort((a, b) => a.localeCompare(b));   // Program keeps list order
  return values;
}

function switchHtml(groupKey, value) {
  const safeValue = escapeHtml(value);
  return `<li><button type="button" class="toggle" role="switch" aria-checked="false" data-group="${groupKey}" data-value="${safeValue}">` +
    `<span class="switch" aria-hidden="true"></span><span class="name">${safeValue}</span><span class="n"></span></button></li>`;
}

function allSwitches() {
  return document.querySelectorAll(".toggle");
}

// The number beside each switch: how many resources it would show, given everything else that's on
function updateSwitchCounts(searchWords) {
  for (const button of allSwitches()) {
    const { group, value } = button.dataset;
    const count = listItems.filter((item) =>
      asList(item[group]).includes(value) && matchesSearch(item, searchWords) && matchesFilters(item, group)).length;
    button.querySelector(".n").textContent = count;
    button.classList.toggle("zero", count === 0 && !switchedOn[group].has(value));
  }
}


// ---------- Clicks and typing ----------

function listenForClicksAndTyping() {
  byId("filters").addEventListener("click", onSwitchClick);
  byId("list").addEventListener("click", onLinkClick);
  byId("list").addEventListener("auxclick", onLinkClick);   // middle-clicks
  byId("search").addEventListener("input", onSearchTyping);
  byId("clear").addEventListener("click", onClearAll);
  byId("filter-toggle").addEventListener("click", onFilterToggle);
}

function onSwitchClick(event) {
  const button = event.target.closest(".toggle");
  if (!button) return;

  const { group, value } = button.dataset;
  const turnOn = !switchedOn[group].has(value);
  if (turnOn) {
    switchedOn[group].add(value);
    track("library_filter", { filter_group: group, filter_value: value });
  } else {
    switchedOn[group].delete(value);
  }
  button.setAttribute("aria-checked", turnOn);
  renderList();
}

// Records the click on a Download or MN link. The link opens as normal.
function onLinkClick(event) {
  const clickedLink = event.target.closest("a[data-id]");
  if (!clickedLink) return;
  const resource = resourceById.get(clickedLink.dataset.id.toUpperCase());
  const route = isInsideFrame() ? "library_mn" : "library_web";
  trackResourceOpen(resource, route, clickedLink.dataset.type);
}

// The list updates as you type; the search words are recorded once the person pauses
function onSearchTyping() {
  renderList();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(recordSearch, SEARCH_PAUSE_MS);
}

function recordSearch() {
  const term = byId("search").value.trim().toLowerCase();
  if (term.length < SHORTEST_SEARCH || term === lastRecordedSearch) return;
  lastRecordedSearch = term;
  track("library_search", { search_term: term });
}

function onClearAll() {
  for (const values of Object.values(switchedOn)) values.clear();
  for (const button of allSwitches()) button.setAttribute("aria-checked", "false");
  byId("search").value = "";
  renderList();
}

// Phones: show or hide the filter panel
function onFilterToggle() {
  const opening = byId("filters").dataset.collapsed === "true";
  byId("filters").dataset.collapsed = !opening;
  byId("filter-toggle").setAttribute("aria-expanded", opening);
  byId("filter-toggle").textContent = opening ? "Hide filters" : "Show filters";
}
