/* Starts the page: loads the data, then either follows a tracked link or shows the library. */
"use strict";

const LINK_ROUTES = ["email", "mn", "call", "other"];   // allowed values for &s= in tracked links

startPage().catch(showLoadError);   // for example, when one of the other scripts didn't load

async function startPage() {
  // A tracked link shouldn't flash the library while the CSV files load
  if (pageParam("r") && !isOpenedFromDisk) byId("library").hidden = true;

  let data;
  try {
    if (typeof SETTINGS === "undefined") {
      throw new Error("settings.js has an error: check the commas and quote marks near your last edit.");
    }
    data = buildLibraryData(await getCsvTexts());
  } catch (error) {
    showLoadError(error);
    return;
  }

  reportLikelyMistakes(findLikelyMistakes(data));
  useLibraryData(data);
  loadSavedClinic();
  readClinicFromLink();

  const trackedLink = findTrackedLink();
  startAnalytics({ sendPageView: !trackedLink });
  if (trackedLink) {
    followTrackedLink(trackedLink);
  } else {
    showLibrary();
  }
}

// Visitors get a short message. The reason goes to the browser console, and on the page while previewing.
function showLoadError(error) {
  byId("library").hidden = false;
  byId("list").innerHTML =
    '<li class="empty">The resource list couldn\'t be loaded. Please try again later.</li>';
  console.error("[library data] " + error.message);
  if (isOpenedFromDisk) {
    showPreviewMessage("There is a problem to fix: " + error.message +
      "\nAfter fixing it, save, reload this page and choose the files again.");
  }
}


// ---------- Tracked links ----------
// SITE_URL?r=R03&c=trilogy&s=email records "R03 opened by Trilogy from an email", then opens the file
// (or the resource's first MN page, with &to=mn).

// Returns the resource and the address to open. Unknown, hidden or "coming" IDs return null.
function findTrackedLink() {
  const resource = resourceById.get(pageParam("r").toUpperCase());
  if (!resource || resource.status !== "live") return null;

  const firstMnPage = resource.mnPages[0];
  const wantsMnPage = pageParam("to") === "mn" && firstMnPage;
  const url = (wantsMnPage && firstMnPage.url) || resource.link;
  return url ? { resource, url } : null;
}

function followTrackedLink({ resource, url }) {
  byId("library").hidden = true;
  byId("opening").hidden = false;
  byId("opening-title").textContent = "Opening " + resource.title + "…";
  byId("opening-link").href = url;

  const linkType = url === resource.link ? "file" : "mn_page";
  trackResourceOpen(resource, trackedLinkRoute(), linkType, () => location.replace(url));
}

function trackedLinkRoute() {
  const route = pageParam("s").toLowerCase();
  return LINK_ROUTES.includes(route) ? route : "link";
}
