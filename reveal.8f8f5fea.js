(function(){
  if(!("IntersectionObserver" in window)||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  var vh=window.innerHeight,io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});},{rootMargin:"0px 0px -6% 0px"});
  document.querySelectorAll(".reveal").forEach(function(el){if(el.getBoundingClientRect().top<vh)return;el.classList.add("pre");io.observe(el);});
})();
