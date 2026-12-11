/* Small helpers used by every other script. */
"use strict";

// The part of the address after the "?", for example ?r=R03&c=trilogy
const pageParams = new URLSearchParams(location.search);

// One value from the address, or "" when it isn't there
function pageParam(name) {
  return pageParams.get(name) || "";
}

function byId(id) {
  return document.getElementById(id);
}

// Turns one value, a list, or nothing into a list
function asList(value) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Makes text from the CSV files safe to put inside HTML
function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

// True when the library is shown inside an MN page rather than in its own tab
function isInsideFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;   // a browser that refuses to answer is inside a frame
  }
}
