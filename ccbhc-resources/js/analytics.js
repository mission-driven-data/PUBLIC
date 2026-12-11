/* Google Analytics 4. Only resource IDs and titles, clinic codes, routes, filters and search words are sent.
   Never names or emails. */
"use strict";

const ANALYTICS_WAIT_MS = 1000;   // the longest an event may hold up opening a file

// Add ?debug=1 to the address to see events in GA4 DebugView and the browser console
const isDebugging = pageParam("debug") === "1";

let analyticsOn = false;   // startAnalytics() turns it on when settings.js has a real GA_ID

// Google's own pattern: it reads the "arguments" object, so this can't take a normal list
window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}

// sendPageView is false for a tracked link: it counts as resource_open, not as a page view
function startAnalytics({ sendPageView }) {
  const isRealId = /^G-[A-Z0-9]+$/.test(SETTINGS.GA_ID);
  analyticsOn = isRealId && SETTINGS.GA_ID !== "G-XXXXXXXXXX";
  if (!analyticsOn) return;

  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + SETTINGS.GA_ID;
  document.head.append(tag);

  gtag("js", new Date());
  gtag("config", SETTINGS.GA_ID, {
    cookie_flags: "SameSite=None;Secure",   // lets the cookie work inside the MN frame where the browser allows it
    send_page_view: sendPageView,
    in_mn_frame: isInsideFrame() ? "yes" : "no",
    ...clinicFields(),
    ...debugFields()
  });
}

function clinicFields() {
  return { clinic_code: clinicCodeForReports(), clinic_source: visitorClinic.source };
}

function debugFields() {
  return isDebugging ? { debug_mode: true } : {};
}

// Sends one event. afterSent (optional) runs once it's sent, or after 1 second at most,
// so a blocked or slow analytics script never stops anyone getting their file.
function track(eventName, data, afterSent) {
  const fields = { ...clinicFields(), ...data };
  if (!analyticsOn || isDebugging) {
    console.log("[library event] " + eventName + " " + JSON.stringify(fields));
  }

  let isFinished = false;
  function finish() {
    if (isFinished) return;
    isFinished = true;
    if (afterSent) afterSent();
  }

  if (analyticsOn) {
    gtag("event", eventName, { ...fields, ...debugFields(), event_callback: finish });
  }
  setTimeout(finish, analyticsOn ? ANALYTICS_WAIT_MS : 0);
}

// Records that a resource was opened.
// route: where from (email, mn, call, other, link, library_mn or library_web). linkType: file or mn_page.
function trackResourceOpen(resource, route, linkType, afterSent) {
  track("resource_open", {
    resource_id: resource.id,
    resource_title: resource.title,
    link_type: linkType,
    route,
    touch_key: touchKey(resource.id, route, linkType)
  }, afterSent);
}

// All the facts about one resource open in a single value, so a GA4 export needs only one column for them
// (explorations allow 5 row dimensions). Format v1: version|resource|clinic|clinic source|route|link type
function touchKey(resourceId, route, linkType) {
  const clinicCode = clinicCodeForReports().slice(0, 30);
  return ["v1", resourceId, clinicCode, visitorClinic.source, route, linkType].join("|");
}
