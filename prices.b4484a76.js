/* ===== EDIT PRICES HERE (one place) =====
   PER_SESSION: the regular price charged for each session/reading/clearing. Subscriptions do NOT scale:
     Daily / Weekly / Biweekly / Monthly / Annual only set how often the client is scheduled,
     and each one is charged at this price (Sean, 2026-11-25).
   INTERVALS: which frequencies a service offers. Services not listed get all five.
   TERMS: Crystal Grid is $30/month, offered as 1, 3, 6 or 12 months (Sean, 2026-11-25). No biweekly.
   SLOTS_LEFT: Private Guide Year slots remaining; shows as "<N> left". */
var REIKI_PRICING = {
  PER_SESSION: {
    "distance-reiki": 120,
    "in-person-southgate": 120,
    "in-person-your-location": 140,
    "dog-energy-work": 140,
    "oracle-card-reading": 15,
    "home-business-video": 500,
    "home-business-in-person": 500
  },
  INTERVALS: {},
  /* Crystal Grid: price per month and the month terms offered (price = monthly x months). */
  TERMS: {"crystal-energy-grid": {monthly: 30, months: [1, 3, 6, 12]}},
  SLOTS_LEFT: 4
};
/* ===== end of editable section ===== */
(function () {
  var P = REIKI_PRICING, ALL = ["daily", "weekly", "biweekly", "monthly", "annual"];
  var per = {daily: 12/365, weekly: 12/52, biweekly: 12/26, monthly: 1, annual: 12};
  function fmt2(n) { return "$" + n.toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function fmt0(n) { return "$" + n.toLocaleString("en-US", {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}); }
  function run() {
    document.querySelectorAll("ul.intervals[data-sub]").forEach(function (ul) {
      var key = ul.getAttribute("data-sub"), mode = ul.getAttribute("data-mode"), allowed = P.INTERVALS[key] || ALL;
      ul.querySelectorAll("li[data-interval]").forEach(function (li) {
        var k = li.getAttribute("data-interval");
        li.hidden = allowed.indexOf(k) === -1;
      });
      if (mode === "terms" && P.TERMS[key]) {
        var T = P.TERMS[key];
        ul.querySelectorAll("li[data-months]").forEach(function (li) {
          var n = +li.getAttribute("data-months");
          li.hidden = T.months.indexOf(n) === -1;
          li.querySelector("[data-price]").textContent = fmt0(T.monthly * n);
        });
      }
      if (mode === "per-session" && P.PER_SESSION[key] != null) {
        var n = ul.nextElementSibling, b = n && n.querySelector("[data-session-price]");
        if (b) b.textContent = fmt0(P.PER_SESSION[key]);
      }
    });
    document.querySelectorAll("[data-slots-left]").forEach(function (el) { el.textContent = P.SLOTS_LEFT; });
    /* open the matching service row when arriving from a detail page link (#service-id) */
    var h = location.hash && document.getElementById(location.hash.slice(1));
    if (h && h.tagName === "DETAILS") h.open = true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
