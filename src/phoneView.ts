/** TEMPORARY: which phone front-view treatment to show (?pv=ext | a | b), to compare them */
export const PV = (typeof location !== "undefined" && new URLSearchParams(location.search).get("pv")) || "ext";
