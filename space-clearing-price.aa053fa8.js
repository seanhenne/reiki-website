/* Space clearing price: $500 per 2,500 sq ft (or part). Same for video or in person.
   Units 1–4 at $500. Gold 5–9 at $450. Diamond 10–19 at $400. Platinum 20+ at $350.
   Quantity is calculated; the client cannot pick or edit it. */
(function () {
  var UNIT_SQFT = 2500;
  var LIST = 500;
  function unitsForSqft(sqft) {
    var n = Number(sqft);
    if (!Number.isFinite(n) || n < 1) return null;
    return Math.ceil(n / UNIT_SQFT);
  }
  function quoteForUnits(units) {
    if (units == null || units < 1 || !Number.isInteger(units)) return null;
    if (units <= 4) return { units: units, unitPrice: LIST, total: units * LIST, tier: "standard", name: "list" };
    if (units <= 9) return { units: units, unitPrice: 450, total: units * 450, tier: "gold", name: "Gold" };
    if (units <= 19) return { units: units, unitPrice: 400, total: units * 400, tier: "diamond", name: "Diamond" };
    return { units: units, unitPrice: 350, total: units * 350, tier: "platinum", name: "Platinum" };
  }
  function rangeLabel(units) {
    var lo = units === 1 ? 1 : (units - 1) * UNIT_SQFT + 1;
    var hi = units * UNIT_SQFT;
    return fmtInt(lo) + "–" + fmtInt(hi) + " sq ft";
  }
  function fmtInt(n) { return Number(n).toLocaleString("en-US"); }
  function fmtMoney(n) { return "$" + Number(n).toLocaleString("en-US"); }
  function explain(sqft, q) {
    var entered = fmtInt(Math.round(Number(sqft)));
    if (q.tier === "standard") {
      return entered + " sq ft is " + rangeLabel(q.units) + ". " + q.units + " × " + fmtMoney(q.unitPrice) + " = " + fmtMoney(q.total) + ".";
    }
    return entered + " sq ft is " + rangeLabel(q.units) + " (" + q.units + " units). That is the " + q.name + " package: " + q.units + " × " + fmtMoney(q.unitPrice) + " = " + fmtMoney(q.total) + ".";
  }
  function quoteFromForm(root) {
    var mode = (root.getAttribute("data-mode") || "sqft");
    var sqftEl = root.querySelector('[name="sqft"]');
    var unitsEl = root.querySelector('[name="units"]');
    var sqft = sqftEl && sqftEl.value !== "" ? Number(sqftEl.value) : null;
    var units = null;
    var hasSqft = sqft != null && Number.isFinite(sqft);
    var hasUnits = unitsEl && unitsEl.value !== "";
    if (mode === "units" || (mode === "units-or-sqft" && hasUnits && !hasSqft)) {
      units = Number(unitsEl && unitsEl.value);
      if (!Number.isInteger(units) || units < 1) return { error: "Enter a whole number of units, at least 1." };
    } else {
      if (!hasSqft || sqft < 1) {
        if (mode === "units-or-sqft") return { error: "Enter the square footage, or the number of units." };
        return { error: "Enter the square footage, at least 1." };
      }
      units = unitsForSqft(sqft);
    }
    var q = quoteForUnits(units);
    if (!q) return { error: "Enter a valid size." };
    if (mode === "units") {
      q.sqft = null;
      q.explain = q.units + " units. " + (q.tier === "standard"
        ? (q.units + " × " + fmtMoney(q.unitPrice) + " = " + fmtMoney(q.total) + ".")
        : ("That is the " + q.name + " package: " + q.units + " × " + fmtMoney(q.unitPrice) + " = " + fmtMoney(q.total) + "."));
    } else {
      q.sqft = sqft;
      q.explain = explain(sqft, q);
    }
    return { quote: q };
  }

  /* Reference math: 1–2500=1 $500; 2501–5000=2 $1000; 4900=2; 5000=2; 5001–7500=3 $1500; 5100=3; 7501=4 $2000. */
  var _tests = [
    [1, 1, 500], [2500, 1, 500], [2501, 2, 1000], [4900, 2, 1000], [5000, 2, 1000],
    [5001, 3, 1500], [5100, 3, 1500], [7500, 3, 1500], [7501, 4, 2000]
  ];
  for (var i = 0; i < _tests.length; i++) {
    var t = _tests[i], u = unitsForSqft(t[0]), q = quoteForUnits(u);
    if (u !== t[1] || q.total !== t[2]) console.error("space-clearing-price math failed", t, u, q);
  }

  function kindFor(scope, q) {
    if (scope === "standard") return q.tier === "standard" ? "standard" : "bulk";
    return "bulk";
  }

  function paint(root) {
    var result = root.querySelector(".sp-result");
    var err = root.querySelector(".sp-error");
    var pay = root.querySelector(".sp-pay");
    var out = quoteFromForm(root);
    if (out.error) {
      if (result) result.hidden = true;
      if (pay) pay.hidden = true;
      if (err) { err.hidden = false; err.textContent = out.error; }
      return;
    }
    if (err) { err.hidden = true; err.textContent = ""; }
    var q = out.quote;
    var scope = root.getAttribute("data-scope") || "standard";
    var explainEl = root.querySelector(".sp-explain");
    var totalEl = root.querySelector(".sp-total");
    var noteEl = root.querySelector(".sp-note");
    var packagesHref = root.getAttribute("data-packages") || "../sarasota-realtor-bulk-packages/index.html";
    var standardHref = root.getAttribute("data-standard") || "../home-business-energy-clearing/index.html";
    /* Visible output is the price only. Explain/note math stays internal on q. */
    if (explainEl) { explainEl.textContent = ""; explainEl.hidden = true; }
    if (totalEl) totalEl.textContent = fmtMoney(q.total);
    if (noteEl) { noteEl.textContent = ""; noteEl.hidden = true; }
    if (result) result.hidden = false;
    if (pay) {
      var canPayHere = (scope === "standard" && q.tier === "standard") || (scope === "bulk" && q.tier !== "standard");
      pay.hidden = !canPayHere;
      pay.setAttribute("data-units", String(q.units));
      pay.setAttribute("data-total", String(q.total));
      pay.setAttribute("data-tier", q.tier);
      if (q.sqft != null) pay.setAttribute("data-sqft", String(q.sqft));
    }
  }

  function bind(root) {
    var form = root.querySelector("form");
    if (!form) return;
    var result0 = root.querySelector(".sp-result");
    var total0 = root.querySelector(".sp-total");
    if (result0 && total0 && !total0.textContent.trim()) {
      total0.textContent = "—";
      result0.hidden = false;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      paint(root);
    });
    form.addEventListener("input", function () { paint(root); });
    var payBtn = root.querySelector(".sp-pay-btn");
    if (payBtn) {
      payBtn.addEventListener("click", function (e) {
        e.preventDefault();
        var pay = root.querySelector(".sp-pay");
        var status = root.querySelector(".sp-pay-status");
        if (!pay || pay.hidden) return;
        var can = root.getAttribute("data-checkout") === "1";
        if (!can) {
          if (status) {
            status.hidden = false;
            status.textContent = "Your total is shown above. Online payment for this calculated amount is not available on this page yet. Email reikibyseanhenne@gmail.com with your square footage and whether you would like video or in person, and I will send a payment link for this total.";
          }
          return;
        }
        var modeInput = root.querySelector('[name="mode"]:checked');
        var body = {
          units: Number(pay.getAttribute("data-units")),
          total: Number(pay.getAttribute("data-total")),
          tier: pay.getAttribute("data-tier"),
          sqft: pay.getAttribute("data-sqft") ? Number(pay.getAttribute("data-sqft")) : null,
          mode: modeInput ? modeInput.value : "video",
          scope: root.getAttribute("data-scope") || "standard"
        };
        if (status) { status.hidden = false; status.textContent = "Preparing a secure checkout…"; }
        fetch("/api/space-clearing-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(body)
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
            if (res.j && res.j.url) { window.location = res.j.url; return; }
            if (status) status.textContent = (res.j && res.j.message) || "Checkout is not available yet. Email reikibyseanhenne@gmail.com with this total, and I will send a payment link.";
          })
          .catch(function () {
            if (status) status.textContent = "Checkout is not available yet. Email reikibyseanhenne@gmail.com with this total, and I will send a payment link.";
          });
      });
    }
  }

  document.querySelectorAll(".space-price").forEach(bind);
})();
