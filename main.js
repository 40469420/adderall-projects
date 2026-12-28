(() => {
  const videos = [...document.querySelectorAll("video[data-preview]")];
  const toggle = document.querySelector("#motion-toggle");
  const prefersReduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = prefersReduced.matches;
  const sync = () => {
    if (toggle) {
      toggle.textContent = (paused ? "Play" : "Pause") + (videos.length === 1 ? " preview" : " previews");
      toggle.setAttribute("aria-pressed", String(paused));
    }
    videos.forEach(v => {
      if (paused || v.closest("[hidden]")) { v.pause(); return; }
      if (!v.src) v.src = v.dataset.preview;
      v.muted = true;
      v.play().catch(() => {});
    });
  };
  videos.forEach(v => v.addEventListener("error", () => {v.classList.add("failed"); const label=v.parentElement.querySelector(".preview-label"); if(label) label.textContent="Image preview";}));
  toggle?.addEventListener("click", () => {paused = !paused; sync();});
  prefersReduced.addEventListener("change", e => {paused=e.matches; sync();});
  document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
    const key=button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    let shown=0;
    document.querySelectorAll(".project-card").forEach(card => { card.hidden = key !== "all" && card.dataset.category !== key; if (!card.hidden) shown++; });
    document.querySelector(".sectionhead strong").textContent = key === "all" ? "All projects" : key;
    document.querySelector("#project-count").textContent = shown + (shown === 1 ? " project" : " projects");
    sync();
  }));
  document.querySelectorAll(".cover img").forEach(image => image.addEventListener("error", () => {image.hidden=true; const label=image.parentElement.querySelector(".preview-label"); if(label) label.textContent="Preview unavailable";}));
  const toc = document.querySelector("#toc");
  if (toc) {
    const ids=new Set();
    document.querySelectorAll(".markdown h2").forEach((h,i) => {
      let id=h.id || h.textContent.toLowerCase().replace(/[^a-z0-9 -]/g,"").trim().replace(/ +/g,"-") || "section-"+i;
      while(ids.has(id)) id += "-"+i;
      h.id=id; ids.add(id);
      const li=document.createElement("li"), a=document.createElement("a"); a.href="#"+id; a.textContent=h.textContent; li.append(a); toc.append(li);
    });
  }
  sync();
})();
