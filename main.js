(() => {
  "use strict";
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector(".motion-toggle");
  const videos = all("video[data-preview]");
  const motionKey = "machixo-project-library-motion";
  let userPaused = null;
  try {
    const saved = localStorage.getItem(motionKey);
    if (saved === "paused" || saved === "playing") userPaused = saved === "paused";
  } catch {}
  let paused = userPaused === null ? reduced.matches : userPaused;
  const visible = new Set();
  function renderToggle() {
    if (!toggle) return;
    const label = paused ? "Play previews" : "Pause previews";
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    const text = toggle.querySelector("span");
    if (text) text.textContent = label;
    const svg = toggle.querySelector("svg");
    if (svg) svg.innerHTML = paused ? '<path d="M7 4l14 8-14 8z"/>' : '<path d="M9 5v14M15 5v14"/>';
  }
  function syncVideo(v) {
    if (paused || document.hidden || !visible.has(v) || v.closest("[hidden]") || v.classList.contains("failed")) {
      v.pause();
      return;
    }
    if (!v.getAttribute("src")) v.src = v.dataset.preview;
    v.muted = true;
    v.play().catch(() => {});
  }
  function syncAll() {
    renderToggle();
    videos.forEach(syncVideo);
  }
  videos.forEach(v => {
    v.addEventListener("playing", () => v.classList.add("ready"));
    v.addEventListener("error", () => {
      v.classList.remove("ready");
      v.classList.add("failed");
    });
  });
  all(".media img").forEach(i => i.addEventListener("error", () => i.classList.add("failed")));
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
        syncVideo(entry.target);
      });
    }, { threshold: 0.12 });
    videos.forEach(v => observer.observe(v));
  } else videos.forEach(v => visible.add(v));
  toggle?.addEventListener("click", () => {
    paused = !paused;
    userPaused = paused;
    try { localStorage.setItem(motionKey, paused ? "paused" : "playing"); } catch {}
    syncAll();
  });
  reduced.addEventListener("change", event => {
    if (userPaused === null) { paused = event.matches; syncAll(); }
  });
  document.addEventListener("visibilitychange", syncAll);
  syncAll();
  const navToggle = document.querySelector(".mobile-menu");
  const sidebar = document.querySelector("#sidebar");
  navToggle?.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });
  const search = document.querySelector("#project-search");
  const count = document.querySelector("#project-count");
  const empty = document.querySelector("#empty-results");
  if (search) {
    search.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      let found = 0;
      all("[data-search]").forEach(row => {
        row.hidden = !row.dataset.search.includes(q);
        if (!row.hidden) found++;
      });
      count.textContent = found + (found === 1 ? " project" : " projects");
      empty.hidden = found !== 0;
      syncAll();
    });
  }
  const toc = document.querySelector("#toc");
  if (toc) {
    const ids = new Set();
    all(".markdown h2").forEach((heading, index) => {
      let id = heading.id || heading.textContent.toLowerCase().replace(/[^a-z0-9 -]/g, "").trim().replace(/ +/g, "-") || "section-" + index;
      while (ids.has(id)) id += "-" + index;
      heading.id = id;
      ids.add(id);
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = "#" + id;
      a.textContent = heading.textContent;
      li.append(a);
      toc.append(li);
    });
  }
  const releasePanel = document.querySelector("[data-release-repos]");
  if (releasePanel) loadReleases(releasePanel);
  async function loadReleases(panel) {
    const feed = document.querySelector("#release-feed");
    const status = document.querySelector("#release-status");
    const cacheKey = "machixo-project-releases-v1";
    const repos = JSON.parse(panel.dataset.releaseRepos);
    const owner = "40469420";
    const allowed = new Map(repos.map(x => [x.repo, x.name]));
    function show(data, partial = false) {
      feed.replaceChildren();
      const formatter = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" });
      data.sort((a,b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 18).forEach(item => {
        if (!allowed.has(item.repo) || typeof item.tag !== "string" || !Number.isFinite(Date.parse(item.date))) return;
        const a = document.createElement("a");
        a.className = "release-entry";
        a.href = "https://github.com/" + owner + "/" + item.repo + "/releases/tag/" + encodeURIComponent(item.tag);
        const body = document.createElement("span");
        const title = document.createElement("strong");
        title.textContent = item.name || item.tag;
        const name = document.createElement("small");
        name.textContent = allowed.get(item.repo) + " · " + item.tag + (item.prerelease ? " · Pre-release" : "");
        body.append(title, name);
        const date = document.createElement("time");
        date.className = "release-date";
        date.dateTime = item.date;
        date.textContent = formatter.format(new Date(item.date));
        a.append(body, date);
        feed.append(a);
      });
      status.textContent = partial ? "Some projects unavailable" : feed.childElementCount ? "Latest public releases" : "No public releases found";
    }
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); } catch {}
    if (cached && Date.now() - cached.time < 15 * 60 * 1000 && Array.isArray(cached.data)) {
      show(cached.data, Boolean(cached.partial));
      return;
    }
    const results = await Promise.allSettled(repos.map(async p => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch("https://api.github.com/repos/" + owner + "/" + p.repo + "/releases?per_page=8", {
          headers: { Accept: "application/vnd.github+json" },
          signal: controller.signal,
          credentials: "omit"
        });
        if (!response.ok) throw new Error("Release API returned " + response.status);
        const releases = await response.json();
        return releases.filter(r => !r.draft && typeof r.tag_name === "string" && r.published_at).map(r => ({
          repo:p.repo, tag:r.tag_name, name:typeof r.name === "string" ? r.name : "", date:r.published_at, prerelease:Boolean(r.prerelease)
        }));
      } finally { clearTimeout(timer); }
    }));
    const data = results.flatMap(r => r.status === "fulfilled" ? r.value : []);
    const partial = results.some(r => r.status === "rejected");
    if (results.every(r => r.status === "rejected")) {
      if (cached && Array.isArray(cached.data)) {
        show(cached.data, true);
        status.textContent = "Showing saved releases";
      } else status.textContent = "Live releases unavailable — use GitHub links below";
      return;
    }
    show(data, partial);
    try { localStorage.setItem(cacheKey, JSON.stringify({ time:Date.now(), data, partial })); } catch {}
  }
})();