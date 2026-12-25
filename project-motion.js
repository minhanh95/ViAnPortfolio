// Share only the visible copy of a project between documents. Both galleries
// contain loop duplicates, and the other portfolio panels stay mounted.
(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let reset;

  function prepare(event, leaving) {
    reset?.();
    const transition = event.viewTransition;
    if (!transition || reduced.matches) return;
    const other = leaving ? event.activation?.entry : window.navigation?.activation?.from;
    if (!other?.url) return;
    const url = new URL(other.url);
    const detail = !!document.getElementById("projectGallery");
    if (detail === url.pathname.endsWith("/project.html")) return;
    const projectUrl = detail ? new URL(location.href) : url;
    const slug = projectUrl.searchParams.get("slug");
    const from = projectUrl.searchParams.get("fromView");
    if (!slug || (from !== "index" && from !== "feature")) return;
    const listing = detail ? url : new URL(location.href);
    if (listing.searchParams.get("selected") !== slug) return;

    const named = [];
    function share(node, name) {
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.left >= innerWidth || rect.right <= 0 ||
          rect.bottom <= 0 || rect.top >= innerHeight) return;
      node.style.viewTransitionName = name;
      named.push(node);
    }

    root.dataset.projectMotion = detail === leaving ? "back" : "open";
    let ruleHost;
    if (detail) {
      const intro = document.querySelector('.project-slide[data-clone-set="0"][data-real-index="0"]');
      const cover = intro?.nextElementSibling?.querySelector("img");
      if (from === "index") {
        ruleHost = intro?.querySelector("h1");
        share(ruleHost?.firstElementChild, "work-title");
      }
      share(cover, "work-cover");
    } else if (from === "index") {
      const row = document.querySelector(`.index-row[data-slug="${CSS.escape(slug)}"]`);
      share(row?.querySelector(".index-project-name"), "work-title");
      share(row?.querySelector(".index-preview img"), "work-cover");
      ruleHost = row;
    } else {
      const active = document.querySelector('.gallery-media[data-offset="0"]')?.parentElement;
      if (active?.dataset.slug === slug) {
        share(active.querySelector("img"), "work-cover");
        share(active.previousElementSibling?.querySelector(".gallery-media"), "work-left");
        share(active.nextElementSibling?.querySelector(".gallery-media"), "work-right");
      }
    }
    // Move the row's lower border to the rule beneath the project heading.
    const rule = document.createElement("span");
    if (ruleHost) {
      rule.className = "work-rule";
      ruleHost.append(rule);
      share(rule, "work-rule");
    }
    const clear = () => {
      if (reset !== clear) return;
      for (const node of named) node.style.removeProperty("view-transition-name");
      rule.remove();
      delete root.dataset.projectMotion;
      reset = null;
    };
    reset = clear;
    transition.finished.then(clear, clear);
  }

  window.addEventListener("pageswap", event => prepare(event, true));
  window.addEventListener("pagereveal", event => prepare(event, false));
})();
