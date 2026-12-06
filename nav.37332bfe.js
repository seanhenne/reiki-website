/* Main menu: hamburger + Services dropdown. Keyboard: Enter/Space toggles, Escape closes, Tab out closes. */
(function () {
  document.documentElement.classList.remove("no-js");
  function init() {
    var tog = document.querySelector(".nav-toggle"), nav = document.getElementById("site-nav");
    var subs = document.querySelectorAll(".sub-toggle");
    function setSub(btn, open) { if (!btn) return; btn.setAttribute("aria-expanded", open); btn.parentNode.classList.toggle("open", open); }
    function closeSubs(except) { subs.forEach(function (btn) { if (btn !== except) setSub(btn, false); }); }
    function setNav(open) { if (!tog) return; tog.setAttribute("aria-expanded", open); nav.classList.toggle("open", open); document.body.classList.toggle("nav-open", open); document.body.style.overflow = open ? "hidden" : ""; if (!open) closeSubs(); }
    if (tog) tog.addEventListener("click", function () { setNav(tog.getAttribute("aria-expanded") !== "true"); });
    subs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") !== "true";
        closeSubs(btn);
        setSub(btn, open);
      });
      btn.parentNode.addEventListener("focusout", function (e) {
        if (window.matchMedia("(min-width: 861px)").matches && !btn.parentNode.contains(e.relatedTarget)) setSub(btn, false);
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var openBtn = Array.prototype.find.call(subs, function (b) { return b.getAttribute("aria-expanded") === "true"; });
      if (openBtn) { setSub(openBtn, false); openBtn.focus(); }
      else if (tog && tog.getAttribute("aria-expanded") === "true") { setNav(false); tog.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (!window.matchMedia("(min-width: 861px)").matches) return;
      subs.forEach(function (btn) { if (!btn.parentNode.contains(e.target)) setSub(btn, false); });
    });
    nav && nav.addEventListener("click", function (e) { var a = e.target.closest("a"); if (a) { setNav(false); closeSubs(); } });
    /* accordions (<details class="acc">): a #link to a section or to anything inside one opens it */
    function reveal() {
      var id = location.hash.slice(1), el = id && document.getElementById(id); if (!el) return;
      var d = el.closest("details") || (el.querySelector && el.querySelector("details.acc"));
      if (!d) return;
      d.classList.add("no-anim"); d.open = true;   /* deep links open instantly, so the scroll lands right */
      function land() {   /* land below the sticky header */
        var h = document.querySelector(".site-header"), off = (h ? h.getBoundingClientRect().bottom : 0) + 16;
        window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - off);
      }
      requestAnimationFrame(function () { land(); setTimeout(function () { d.classList.remove("no-anim"); }, 50); });
      /* the browser's own #fragment jump and late fonts can move things after load: settle once more */
      if (document.readyState !== "complete") window.addEventListener("load", function () { setTimeout(land, 60); }, { once: true });
    }
    window.addEventListener("hashchange", reveal); reveal();
    /* a click on a same-page #link whose hash is already in the URL does not fire hashchange */
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href*="#"]'); if (!a) return;
      if (a.pathname === location.pathname && a.hash && a.hash === location.hash) setTimeout(reveal, 0);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
