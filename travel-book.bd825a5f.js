/* Address autocomplete via /api/travel/suggest (Photon, server-side),
   then /api/travel. Origin stays on the server. $0 APIs.
   Also powers realtor pack near/far URLs and the meet-with-Sean chooser. */
(function () {
  var DEBOUNCE_MS = 300;
  var MIN_CHARS = 3;
  var FAIL_NOTE = "Choose a time below.";
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function show(el, on) { if (el) el.hidden = !on; }
  function isMeet(box) { return box.getAttribute("data-mode") === "meet"; }
  function packValue(box) {
    var name = box.getAttribute("data-pack-name");
    if (!name) return "";
    var root = box.parentElement || document;
    var checked = (root && root.querySelector('input[name="' + name + '"]:checked'))
      || document.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }
  function urlFor(box, tier) {
    var pack = packValue(box);
    if (pack) {
      var packed = box.getAttribute("data-" + tier + "-" + pack);
      if (packed) return packed;
    }
    return box.getAttribute("data-" + tier);
  }
  function fail(box) {
    show(qs(".travel-book-fallback", box), true);
    show(qs(".travel-book-primary", box), false);
    var st = qs(".travel-book-status", box);
    if (st) {
      st.hidden = false;
      st.textContent = isMeet(box)
        ? "Please choose phone or video. In person can be offered once we know your location."
        : FAIL_NOTE;
    }
  }
  function hideSuggest(box) {
    var list = qs(".travel-book-suggest", box);
    var input = qs("input[name=place]", box);
    if (list) { list.hidden = true; list.innerHTML = ""; }
    if (input) input.setAttribute("aria-expanded", "false");
  }
  function priceFor(box, tier) {
    var custom = box.getAttribute(tier === "near" ? "data-near-label" : "data-far-label");
    if (custom) return custom;
    return tier === "near" ? "$140" : "$160";
  }
  function resultText(box, tier) {
    if (isMeet(box)) {
      if (tier === "near") return "In person is available.";
      return "In person is only available nearby. Please choose phone or video.";
    }
    return "Your price: " + priceFor(box, tier);
  }
  function showResult(box, minutes, tier) {
    box._lastMinutes = minutes;
    box._lastTier = tier;
    var res = qs(".travel-book-result", box);
    var go = qs(".travel-book-continue", box);
    var st = qs(".travel-book-status", box);
    if (st) st.hidden = true;
    if (res) { res.hidden = false; res.textContent = resultText(box, tier); }
    if (isMeet(box)) {
      var inPerson = box.getAttribute("data-in-person");
      if (go) {
        if (tier === "near" && inPerson) {
          go.hidden = false;
          go.href = inPerson;
          go.textContent = "Continue · In person";
        } else {
          go.hidden = true;
          go.removeAttribute("href");
        }
      }
      return;
    }
    var url = urlFor(box, tier);
    if (go) {
      if (url) { go.hidden = false; go.href = url; go.textContent = "Continue"; }
      else { go.hidden = true; }
    }
  }
  function ask(box, payload) {
    var st = qs(".travel-book-status", box);
    var res = qs(".travel-book-result", box);
    var go = qs(".travel-book-continue", box);
    if (res) res.hidden = true;
    if (go) go.hidden = true;
    if (st) { st.hidden = false; st.textContent = "Checking your price\u2026"; }
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, 10000);
    fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: ctl.signal
    }).then(function (r) { return r.json(); }).then(function (d) {
      clearTimeout(t);
      if (d && d.fallback) { fail(box); return; }
      if (d && typeof d.minutes === "number" && (d.tier === "near" || d.tier === "far")) showResult(box, d.minutes, d.tier);
      else fail(box);
    }).catch(function () { clearTimeout(t); fail(box); });
  }
  function renderSuggestions(box, items) {
    var list = qs(".travel-book-suggest", box);
    var input = qs("input[name=place]", box);
    if (!list || !input) return;
    list.innerHTML = "";
    if (!items || !items.length) { hideSuggest(box); return; }
    items.forEach(function (item, i) {
      var li = document.createElement("li");
      li.setAttribute("role", "option");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = item.label;
      btn.setAttribute("aria-selected", i === 0 ? "true" : "false");
      btn.addEventListener("click", function () { pick(box, item); });
      li.appendChild(btn);
      list.appendChild(li);
    });
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function pick(box, item) {
    var input = qs("input[name=place]", box);
    if (input) input.value = item.label;
    hideSuggest(box);
    ask(box, { lat: item.lat, lon: item.lon });
  }
  function suggest(box, q) {
    var ctl = box._suggestCtl;
    if (ctl) ctl.abort();
    ctl = box._suggestCtl = new AbortController();
    fetch("/api/travel/suggest?q=" + encodeURIComponent(q), {
      headers: { "Accept": "application/json" },
      signal: ctl.signal
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (ctl.signal.aborted) return;
      renderSuggestions(box, (d && d.suggestions) || []);
    }).catch(function (e) {
      if (e && e.name === "AbortError") return;
      hideSuggest(box);
    });
  }
  function onType(box) {
    var input = qs("input[name=place]", box);
    var q = ((input && input.value) || "").trim();
    clearTimeout(box._debounce);
    var res = qs(".travel-book-result", box);
    var go = qs(".travel-book-continue", box);
    if (res) res.hidden = true;
    if (go) go.hidden = true;
    box._lastTier = null;
    if (q.length < MIN_CHARS) { hideSuggest(box); return; }
    box._debounce = setTimeout(function () { suggest(box, q); }, DEBOUNCE_MS);
  }
  function geo(box) {
    if (!navigator.geolocation) {
      var st = qs(".travel-book-status", box);
      if (st) { st.hidden = false; st.textContent = "Enter a street address or place and pick a suggestion."; }
      return;
    }
    var st = qs(".travel-book-status", box);
    if (st) { st.hidden = false; st.textContent = "Checking your price\u2026"; }
    navigator.geolocation.getCurrentPosition(function (p) {
      ask(box, { lat: p.coords.latitude, lon: p.coords.longitude });
    }, function () {
      if (st) st.textContent = "Enter a street address or place and pick a suggestion.";
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
  }
  function bindPack(box) {
    var name = box.getAttribute("data-pack-name");
    if (!name) return;
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (!t || t.name !== name) return;
      if (box._lastTier && typeof box._lastMinutes === "number") showResult(box, box._lastMinutes, box._lastTier);
    });
  }
  function bind(box) {
    show(qs(".travel-book-fallback", box), false);
    show(qs(".travel-book-primary", box), true);
    var input = qs("input[name=place]", box);
    var form = qs(".travel-book-place", box);
    var geoBtn = qs(".travel-book-geo", box);
    if (input) {
      input.addEventListener("input", function () { onType(box); });
      input.addEventListener("keydown", function (e) {
        var list = qs(".travel-book-suggest", box);
        if (!list || list.hidden) return;
        var btns = list.querySelectorAll("button");
        if (!btns.length) return;
        var i = Array.prototype.findIndex.call(btns, function (b) { return b.getAttribute("aria-selected") === "true"; });
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (i < 0) i = 0;
          else i = e.key === "ArrowDown" ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
          btns.forEach(function (b, k) { b.setAttribute("aria-selected", k === i ? "true" : "false"); });
          btns[i].scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter" && i >= 0 && !list.hidden) {
          e.preventDefault();
          btns[i].click();
        } else if (e.key === "Escape") hideSuggest(box);
      });
      input.addEventListener("blur", function () {
        setTimeout(function () { hideSuggest(box); }, 150);
      });
    }
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      var sel = qs('.travel-book-suggest button[aria-selected="true"]', box);
      if (sel && qs(".travel-book-suggest", box) && !qs(".travel-book-suggest", box).hidden) { sel.click(); return; }
      var st = qs(".travel-book-status", box);
      if (st) { st.hidden = false; st.textContent = "Pick a suggestion from the list."; }
    });
    if (geoBtn) geoBtn.addEventListener("click", function () { geo(box); });
    document.addEventListener("click", function (e) {
      if (!box.contains(e.target)) hideSuggest(box);
    });
    bindPack(box);
  }
  function run() { document.querySelectorAll(".travel-book").forEach(bind); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
