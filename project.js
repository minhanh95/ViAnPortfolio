const pageI18n = {
  vi: {
    back: "Quay lại",
    nextProject: "Dự án tiếp theo",
    metaYear: "Năm",
    metaClient: "Khách hàng",
    metaAgency: "Đơn vị phối hợp",
    metaIndustry: "Ngành hàng",
    metaConcept: "Ý tưởng",
    metaService: "Dịch vụ",
    metaRole: "Vai trò",
    metaCredits: "Ê-kíp thực hiện",
    metaObjective: "Mục tiêu",
    metaScope: "Phạm vi công việc",
    metaDescription: "Mô tả",
    metaDeliverable: "Bàn giao",
    notFound: "Không tìm thấy dự án.",
    themeToggleLabel: "Đổi giao diện",
    themeDarkShort: "Tối",
    themeLightShort: "Sáng",
  },
  en: {
    back: "Back",
    nextProject: "Next project",
    metaYear: "Year",
    metaClient: "Client",
    metaAgency: "Agency",
    metaIndustry: "Industry",
    metaConcept: "Concept",
    metaService: "Service",
    metaRole: "Role",
    metaCredits: "Team Credits",
    metaObjective: "Objective",
    metaScope: "Scope of Work",
    metaDescription: "Description",
    metaDeliverable: "Deliverables",
    notFound: "Project not found.",
    themeToggleLabel: "Switch theme",
    themeDarkShort: "Dark",
    themeLightShort: "Light",
  },
};

const pageState = {
  language: "en",
  projects: Array.isArray(window.VANLAB_PROJECTS)
    ? [...window.VANLAB_PROJECTS].filter((project) => project.slug !== "ps-iris").sort((a, b) => b.year - a.year)
    : [],
  currentSlug: "",
  returnSelectedSlug: "",
  returnView: "feature",
  returnScroll: 0,
  sequence: [],
  imageCount: 0,
  slides: [],
  galleryScrollUnwire: null,
  projectVideoAutoplayUnwire: null,
  setStart: 0,
  setWidth: 0,
  velocity: 0,
  momentumRaf: null,
  lastWheelAt: Date.now(),
  hasUserInteracted: false,
  cachedMaxScale: 1.06,
  scaleAnimRaf: null,
};

/* Per-slide scale lerp parameters: 0.18 reaches ~99% of the target in ~25 frames (~0.4s @ 60Hz),
   which feels like a confident glide without lagging behind the user. SCALE_EPS controls when
   we snap to target and stop the rAF loop. Using a numeric .__currentScale / .__targetScale on
   the slide element avoids string parsing each frame. */
const SCALE_LERP = 0.18;
const SCALE_EPS = 0.0015;
const LANGUAGE_STORAGE_KEY = "vanlab-language";

const SCROLL_PHYSICS = {
  MIN_DELTA_TIME: 16,
  MAX_DELTA_TIME: 48,
  MAX_SCROLL_INPUT: 60,
  VELOCITY_MULTIPLIER: 0.1,
  MAX_VELOCITY: 1,
  MIN_VELOCITY: 0.001,
  MOMENTUM_DECAY: 0.97,
  VELOCITY_TO_PIXEL: 42,
};
const pageEls = {
  counter: document.getElementById("projectCounter"),
  gallery: document.getElementById("projectGallery"),
  backLink: document.getElementById("projectBackLink"),
  nextLink: document.getElementById("projectNextLink"),
  langToggleBtn: document.getElementById("langToggleBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
};

function getQueryLanguage() {
  const query = new URLSearchParams(window.location.search);
  const queryLang = query.get("lang");
  if (queryLang === "vi" || queryLang === "en") return queryLang;
  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored === "vi" || stored === "en") return stored;
  return "en";
}

function getReturnContext() {
  const query = new URLSearchParams(window.location.search);
  const returnSelectedSlug = query.get("selected") || "";
  const returnView = query.get("fromView") === "index" ? "index" : "feature";
  const rawScroll = query.has("fromScroll") ? Number(query.get("fromScroll")) : NaN;
  const returnScroll = Number.isFinite(rawScroll) && rawScroll >= 0 ? Math.round(rawScroll) : null;
  return { returnSelectedSlug, returnView, returnScroll };
}

function updateStaticText() {
  const vi = pageState.language === "vi";
  document.getElementById("previousFrame").ariaLabel = vi ? "Trang trước" : "Previous slide";
  document.getElementById("nextFrame").ariaLabel = vi ? "Trang sau" : "Next slide";
  pageEls.backLink.textContent = pageI18n[pageState.language].back;
  pageEls.nextLink.textContent = pageI18n[pageState.language].nextProject;
  if (pageEls.langToggleBtn) {
    pageEls.langToggleBtn.textContent = pageState.language.toUpperCase();
    pageEls.langToggleBtn.setAttribute("aria-label", "Switch language");
    pageEls.langToggleBtn.title = "Switch language";
  }
  updateThemeToggleUi();
  window.VANLAB_REFRESH_FOOTER_BAR?.();
}

function getNextProjectSlug() {
  if (!pageState.projects.length) return "";
  const currentIndex = pageState.projects.findIndex((item) => item.slug === pageState.currentSlug);
  if (currentIndex < 0) return pageState.projects[0]?.slug || "";
  return pageState.projects[(currentIndex + 1) % pageState.projects.length]?.slug || "";
}

function preserveGalleryState(url) {
  const keys = pageState.returnView === "index" ? ["filter", "q", "filtersOpen"] : ["layout", "turn", "still", "slide"];
  const query = new URLSearchParams(window.location.search);
  for (const [key, value] of query) {
    if (keys.includes(key)) url.searchParams.append(key, value);
  }
}

function buildProjectUrl(slug) {
  const detailUrl = new URL("./project.html", window.location.href);
  detailUrl.searchParams.set("slug", slug);
  detailUrl.searchParams.set("lang", pageState.language);
  detailUrl.searchParams.set("theme", getCurrentTheme());
  detailUrl.searchParams.set("fromView", pageState.returnView);
  detailUrl.searchParams.set("selected", slug);
  preserveGalleryState(detailUrl);
  return detailUrl.toString();
}

function getCurrentTheme() {
  return window.VANLAB_THEME?.get() || (document.documentElement.dataset.theme === "light" ? "light" : "dark");
}

function updateThemeToggleUi() {
  if (!pageEls.themeToggleBtn || !window.VANLAB_THEME) return;
  const dict = pageI18n[pageState.language] || pageI18n.en;
  pageEls.themeToggleBtn.textContent = "";
  pageEls.themeToggleBtn.title = dict.themeToggleLabel;
  pageEls.themeToggleBtn.setAttribute("aria-label", dict.themeToggleLabel);
}

function getFolderPath(path) {
  return path.slice(0, path.lastIndexOf("/"));
}

function checkImageExists(path) {
  return new Promise((resolve) => {
    const image = new Image();
    const timeout = setTimeout(() => resolve(false), 800);
    image.onload = () => {
      clearTimeout(timeout);
      resolve(true);
    };
    image.onerror = () => {
      clearTimeout(timeout);
      resolve(false);
    };
    image.src = path;
  });
}

async function resolveDetailImages(project) {
  if (!project) return [];
  if (project.detailImages?.length) {
    return project.detailImages;
  }
  const folder = getFolderPath(project.coverPath);
  const detailImages = [];
  let foundAny = false;

  for (let index = 1; index <= 20; index += 1) {
    const numbered = `${folder}/detail-${String(index).padStart(2, "0")}.jpg`;
    const exists = await checkImageExists(numbered);
    if (exists) {
      detailImages.push(numbered);
      foundAny = true;
      continue;
    }
    if (foundAny || index === 1) break;
  }

  return detailImages;
}

function updateCounter(activeIndex) {
  const safeCurrent = String(Math.max(0, activeIndex) + 1).padStart(2, "0");
  const safeTotal = String(pageState.imageCount || 1).padStart(2, "0");
  const text = `${safeCurrent}/${safeTotal}`;
  if (pageEls.counter.textContent !== text) pageEls.counter.textContent = text;
}

function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* Mark .media-skeleton wrappers as is-loaded / is-error so the shimmer
   placeholder fades out and broken media gets a visible fallback glyph
   instead of a black rectangle. Listeners stay attached so a src-swap
   fallback (e.g. YouTube maxres → hq) can clear an earlier error. */
function wireMediaSkeletons(root) {
  if (!root) return;
  const wrappers = root.classList?.contains("media-skeleton")
    ? [root]
    : Array.from(root.querySelectorAll(".media-skeleton"));
  wrappers.forEach((wrapper) => {
    if (wrapper.dataset.skeletonWired === "1") return;
    wrapper.dataset.skeletonWired = "1";

    const markLoaded = () => {
      wrapper.classList.add("is-loaded");
      wrapper.classList.remove("is-error");
    };
    const markError = () => {
      wrapper.classList.add("is-loaded", "is-error");
    };

    const img = wrapper.querySelector("img");
    if (img) {
      if (img.complete && img.naturalWidth > 0) {
        markLoaded();
      } else if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
        markError();
      }
      img.addEventListener("load", markLoaded);
      img.addEventListener("error", () => {
        // A missing optional format should never hide the original photo.
        if (!window.vanlabRetryImage(img)) markError();
      });
      return;
    }

    const video = wrapper.querySelector("video");
    if (video) {
      if (video.readyState >= 1) {
        markLoaded();
      } else {
        video.addEventListener("loadedmetadata", markLoaded, { once: true });
        video.addEventListener("error", markError, { once: true });
      }
      return;
    }

    const iframe = wrapper.querySelector("iframe");
    if (iframe) {
      iframe.addEventListener("load", markLoaded, { once: true });
      iframe.addEventListener("error", markError, { once: true });
      window.setTimeout(markLoaded, 4000);
    }
  });
}

function renderInlineRichText(input) {
  const source = String(input ?? "");
  const tokenRegex = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*)/g;
  let result = "";
  let cursor = 0;
  let match = tokenRegex.exec(source);

  while (match) {
    const [token] = match;
    const start = match.index;
    if (start > cursor) result += escapeHtml(source.slice(cursor, start));

    const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      result += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
    } else if (token.startsWith("**") && token.endsWith("**")) {
      result += `<strong>${escapeHtml(token.slice(2, -2))}</strong>`;
    } else {
      result += escapeHtml(token);
    }

    cursor = start + token.length;
    match = tokenRegex.exec(source);
  }

  if (cursor < source.length) result += escapeHtml(source.slice(cursor));
  return result;
}

function isVideoPath(path) {
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(path || "");
}

function getVideoPosterPath(path) {
  if (!isVideoPath(path) || /^https?:\/\//i.test(path || "")) return "";
  return String(path).replace(/\.(mp4|webm|ogg|mov)(\?.*)?$/i, ".jpg");
}

function buildSlideImage(slide, label, first) {
  const { path, frameRatio, mobileSource } = slide;
  const [width, height] = frameRatio.split("/").map(Number);
  const priority = first ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  const img = `<img src="${escapeHtml(path)}" alt="${label}" width="${width}" height="${height}" ${priority} decoding="async" />`;
  // Only local project JPEGs have matching AVIF and WebP files.
  if (!/^assets\/projects\/.+\.jpe?g$/i.test(path)) {
    return mobileSource ? `<picture class="project-slide-picture">${mobileSource}${img}</picture>` : img;
  }
  const base = escapeHtml(path.replace(/\.jpe?g$/i, "")).replace(/ /g, "%20");
  return `<picture class="project-slide-picture">
    ${mobileSource}
    <source type="image/avif" srcset="${base}.avif" />
    <source type="image/webp" srcset="${base}.webp" />
    ${img}
  </picture>`;
}

function isVimeoPath(path) {
  return /vimeo\.com/i.test(path || "");
}

function isYouTubePath(path) {
  return /(youtube\.com|youtu\.be)/i.test(path || "");
}

function isTikTokPath(path) {
  return /(tiktok\.com|vm\.tiktok\.com)/i.test(path || "");
}

function isFacebookPath(path) {
  return /(facebook\.com|fb\.watch)/i.test(path || "");
}

function normalizeExternalMediaUrl(path) {
  if (!path) return "";
  try {
    const source = new URL(path, window.location.href);
    return `${source.origin}${source.pathname}`.toLowerCase();
  } catch {
    return String(path || "").trim().toLowerCase();
  }
}

function getTikTokPosterUrl(path) {
  const normalized = normalizeExternalMediaUrl(path);
  const posterMap = {
    "https://www.tiktok.com/@chuyengiaps/video/7614063566223707412":
      "assets/projects/ps/tiktok-thumb-01.jpg",
    "https://www.tiktok.com/@chuyengiaps/video/7613670887778209045":
      "assets/projects/ps/tiktok-thumb-02.jpg",
    "https://www.tiktok.com/@chuyengiaps/video/7613602035212029204":
      "assets/projects/ps/tiktok-thumb-03.jpg",
  };
  return posterMap[normalized] || "";
}

function buildVimeoEmbedUrl(path) {
  if (!path) return "";
  try {
    const source = new URL(path, window.location.href);
    const host = source.hostname.toLowerCase();
    let videoId = "";
    let hash = source.searchParams.get("h") || "";

    if (host.includes("player.vimeo.com")) {
      const parts = source.pathname.split("/").filter(Boolean);
      videoId = parts[parts.indexOf("video") + 1] || "";
    } else {
      const parts = source.pathname.split("/").filter(Boolean);
      videoId = parts[0] || "";
      if (!hash && parts[1]) hash = parts[1];
    }

    if (!videoId) return path;
    const embed = new URL(`https://player.vimeo.com/video/${videoId}`);
    if (hash) embed.searchParams.set("h", hash);
    embed.searchParams.set("api", "1");
    embed.searchParams.set("muted", "1");
    embed.searchParams.set("autopause", "0");
    embed.searchParams.set("playsinline", "1");
    return embed.toString();
  } catch {
    return path;
  }
}

function buildFacebookEmbedUrl(path) {
  if (!path) return "";
  try {
    const source = new URL(path, window.location.href).href;
    const embed = new URL("https://www.facebook.com/plugins/video.php");
    embed.searchParams.set("href", source);
    embed.searchParams.set("show_text", "false");
    embed.searchParams.set("autoplay", "false");
    embed.searchParams.set("mute", "0");
    return embed.toString();
  } catch {
    return "";
  }
}

function parseYouTubeVideoId(path) {
  if (!path) return "";
  try {
    const source = new URL(path, window.location.href);
    const host = source.hostname.toLowerCase();
    if (host.includes("youtu.be")) {
      return source.pathname.split("/").filter(Boolean)[0] || "";
    }
    if (host.includes("youtube.com")) {
      if (source.pathname.startsWith("/watch")) {
        return source.searchParams.get("v") || "";
      }
      if (source.pathname.startsWith("/embed/") || source.pathname.startsWith("/shorts/")) {
        return source.pathname.split("/").filter(Boolean)[1] || "";
      }
    }
    return "";
  } catch {
    return "";
  }
}

function buildYouTubeOpenUrl(path) {
  if (!path) return "";
  try {
    return new URL(path, window.location.href).href;
  } catch {
    return path;
  }
}

function buildYouTubePosterSlideHtml(path, altText, customPosterPath) {
  const href = escapeHtml(buildYouTubeOpenUrl(path));
  const labelEsc = escapeHtml(altText);
  const custom = String(customPosterPath || "").trim();
  if (custom) {
    const posterSrc = escapeHtml(custom);
    return `<a class="project-slide-media project-slide-media--youtube" href="${href}" target="_blank" rel="noopener noreferrer" title="${labelEsc}" aria-label="${labelEsc}, YouTube">
    <span class="project-slide-youtube-poster"><img src="${posterSrc}" alt="" width="1280" height="720" loading="lazy" decoding="async" referrerpolicy="no-referrer" /><span class="project-slide-youtube-play" aria-hidden="true"></span></span>
  </a>`;
  }
  const id = parseYouTubeVideoId(path);
  const maxUrl = id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : "";
  const hqUrl = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
  const onMaxFail = maxUrl && hqUrl ? escapeHtml(`this.onerror=null;this.src='${hqUrl}'`) : "";
  const onMaxLoadCheck =
    maxUrl && hqUrl
      ? escapeHtml(`this.onload=null;if(this.naturalWidth<400)this.src='${hqUrl}'`)
      : "";
  const thumb = maxUrl
    ? `<img src="${escapeHtml(maxUrl)}" width="1280" height="720" onload="${onMaxLoadCheck}" onerror="${onMaxFail}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
    : "";
  return `<a class="project-slide-media project-slide-media--youtube" href="${href}" target="_blank" rel="noopener noreferrer" title="${labelEsc}" aria-label="${labelEsc}, YouTube">
    <span class="project-slide-youtube-poster">${thumb}<span class="project-slide-youtube-play" aria-hidden="true"></span></span>
  </a>`;
}

function buildTikTokPosterSlideHtml(path, altText) {
  const href = escapeHtml(path);
  const labelEsc = escapeHtml(altText);
  const posterUrl = getTikTokPosterUrl(path);
  const poster = posterUrl
    ? `<img src="${escapeHtml(posterUrl)}" alt="" width="720" height="1280" loading="lazy" decoding="async" />`
    : "";
  return `<a class="project-slide-media project-slide-media--youtube" href="${href}" target="_blank" rel="noopener noreferrer" title="${labelEsc}" aria-label="${labelEsc}, TikTok">
    <span class="project-slide-youtube-poster">${poster}<span class="project-slide-youtube-play" aria-hidden="true"></span></span>
  </a>`;
}

function pickLocalizedField(value, lang) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  return value[lang] || value.en || "";
}

function getAssetFileName(path) {
  return String(path || "").split("/").pop() || "";
}

// Reserve the correct width in all loop copies before lazy media loads.
function getFrameRatio(project, path, customPoster) {
  const source = customPoster || (isTikTokPath(path) && getTikTokPosterUrl(path)) || path;
  const ratio = project.frameRatios?.[getAssetFileName(source)];
  if (ratio) return ratio;
  // Cross-origin players manage their own content inside the frame.
  return isFacebookPath(path) || isTikTokPath(path) || path.includes("/shorts/") ? "9 / 16" : "16 / 9";
}

function buildDescriptionParagraphs(text) {
  // Only standalone bold lines are headings. Inline emphasis and links stay in the copy.
  return text.split(/^(\*\*[^*\n]+\*\*)\s*$/gm)
    .map((part, index) => {
      if (index % 2) return `<h2 class="project-meta-section-title">${escapeHtml(part.slice(2, -2))}</h2>`;
      return part.split(/\n\n+/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block) => `<p class="project-meta-body">${renderInlineRichText(block).replace(/\n/g, "<br />")}</p>`)
        .join("");
    })
    .join("");
}

function buildMetaSection(label, content) {
  // The Figma introductions include section labels even where no body was supplied.
  if (!content) return `<div class="project-meta-label">${escapeHtml(label)}</div>`;
  return `<details class="project-meta-section">
    <summary>${escapeHtml(label)}</summary>
    <div class="project-meta-content">${content}</div>
  </details>`;
}

function buildWorkCopy(content) {
  if (!content) return "";
  // Consecutive bullet lines form a list beneath their original subheading.
  return content.split(/\n+/).reduce((blocks, line) => {
    if (line.startsWith("- ")) {
      if (!Array.isArray(blocks.at(-1))) blocks.push([]);
      blocks.at(-1).push(line.slice(2));
    } else {
      blocks.push(line);
    }
    return blocks;
  }, []).map((block) => Array.isArray(block)
    ? `<ul>${block.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : `<p>${escapeHtml(block)}</p>`
  ).join("");
}

function buildMetaMarkup(project) {
  const lang = pageState.language;
  const text = pageI18n[lang];
  const splitLines = (field) => pickLocalizedField(field, lang).split(/,\s*/).join("\n");
  const facts = [
    [text.metaYear, project.year],
    [text.metaClient, project.client],
    [text.metaIndustry, pickLocalizedField(project.industry, lang)],
    [text.metaObjective, pickLocalizedField(project.objective, lang)],
    [text.metaService, splitLines(project.service)],
    [text.metaRole, splitLines(project.role)],
  ].map(([label, value]) =>
    `<div class="project-meta-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "—")}</dd></div>`
  ).join("");

  const category = pickLocalizedField(project.category, lang);
  const scope = (category ? `<p>${escapeHtml(category)}</p>` : "")
    + buildWorkCopy(pickLocalizedField(project.scopeOfWork, lang));
  const deliverables = buildWorkCopy(pickLocalizedField(project.deliverable, lang));
  const credits = (project.agency ? `<p>${escapeHtml(text.metaAgency)}: ${escapeHtml(project.agency)}</p>` : "")
    + (project.credits ? `<p class="project-meta-credits">${escapeHtml(project.credits)}</p>` : "");
  const concept = pickLocalizedField(project.concept, lang);
  const description = pickLocalizedField(project.description, lang);
  return `
    <div class="project-meta-card">
      <h1>${escapeHtml(project.name)}</h1>
      <button class="project-peek" type="button">
        <picture>
          ${window.vanlabMobileSource(project, project.coverPath, "90vw")}
          <img loading="lazy" src="${escapeHtml(project.coverAvifPath || project.coverPath)}" alt="" />
        </picture>
        <span>${lang === "vi" ? "Xem hình ảnh" : "View gallery"} →</span>
      </button>
      <div class="project-meta-layout">
        <div>
          <dl class="project-meta-facts">${facts}</dl>
          ${buildMetaSection(text.metaScope, scope)}
          ${buildMetaSection(text.metaDeliverable, deliverables)}
          ${buildMetaSection(text.metaCredits, credits)}
        </div>
        <section class="project-meta-story" aria-label="${escapeHtml(text.metaDescription)}">
          ${concept ? `<h2 class="project-meta-section-title">${escapeHtml(text.metaConcept)}</h2>
            <p class="project-meta-concept">${escapeHtml(concept)}</p>` : ""}
          ${buildDescriptionParagraphs(description)}
        </section>
      </div>
    </div>
  `;
}

function createSlide(slide, realIndex, cloneSet) {
  const wrapper = document.createElement(slide.type === "meta" ? "article" : "figure");
  wrapper.className = `project-slide ${slide.type === "meta" ? "project-slide--meta" : "project-slide--image"}`;
  if (slide.type === "image") {
    wrapper.classList.add("media-skeleton");
    if (slide.frameRatio) wrapper.style.setProperty("--frame-ratio", slide.frameRatio);
  }
  wrapper.dataset.realIndex = String(realIndex);
  wrapper.dataset.cloneSet = String(cloneSet);
  wrapper.dataset.counterIndex = String(slide.counterIndex ?? -1);
  wrapper.dataset.countable = slide.counterIndex >= 0 ? "true" : "false";

  if (slide.type === "meta") {
    wrapper.tabIndex = 0;
    wrapper.innerHTML = slide.html;
  } else {
    const src = escapeHtml(slide.path);
    const label = escapeHtml(slide.alt);
    const captionText = String(slide.caption || "").trim();
    const captionHtml = `<figcaption class="project-slide-caption">${renderInlineRichText(captionText)}</figcaption>`;
    if (isVideoPath(slide.path)) {
      // Three sets share the same files. Wait for the gallery to settle on the middle set.
      wrapper.innerHTML = `<video class="project-slide-media" data-src="${src}" controls playsinline muted loop preload="none" disablepictureinpicture disableremoteplayback title="${label}"></video>${captionHtml}`;
    } else if (isVimeoPath(slide.path)) {
      const embedSrc = escapeHtml(buildVimeoEmbedUrl(slide.path));
      wrapper.innerHTML = `<iframe class="project-slide-media project-slide-media--embed" src="${embedSrc}" title="${label}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>${captionHtml}`;
    } else if (isFacebookPath(slide.path)) {
      const embedSrc = escapeHtml(buildFacebookEmbedUrl(slide.path));
      if (embedSrc) {
        wrapper.innerHTML = `<iframe class="project-slide-media project-slide-media--embed" src="${embedSrc}" title="${label}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>${captionHtml}`;
      } else {
        wrapper.innerHTML = `<a class="project-slide-media project-slide-media--youtube" href="${src}" target="_blank" rel="noopener noreferrer">${label}</a>${captionHtml}`;
      }
    } else if (isYouTubePath(slide.path)) {
      const ytPoster = String(slide.youtubePosterPath || "").trim();
      wrapper.innerHTML = `${buildYouTubePosterSlideHtml(slide.path, slide.alt, ytPoster)}${captionHtml}`;
    } else if (isTikTokPath(slide.path)) {
      wrapper.innerHTML = `${buildTikTokPosterSlideHtml(slide.path, slide.alt)}${captionHtml}`;
    } else {
      wrapper.innerHTML = buildSlideImage(slide, label, cloneSet === 0 && realIndex === 1) + captionHtml;
    }
  }
  return wrapper;
}

function updateLoopMetrics() {
  const firstMiddle = pageEls.gallery.querySelector('.project-slide[data-clone-set="0"]');
  const firstNext = pageEls.gallery.querySelector('.project-slide[data-clone-set="1"]');
  if (!firstMiddle || !firstNext) return false;
  pageState.setStart = firstMiddle.offsetLeft;
  pageState.setWidth = firstNext.offsetLeft - firstMiddle.offsetLeft;
  return pageState.setWidth > 0;
}

function recenterIfNeeded() {
  if (!pageState.setWidth && !updateLoopMetrics()) return;
  // Recenter only when we actually cross into side clone sets.
  // Earlier thresholds (like 75% width) can cause visible jumps mid-scroll.
  const leftEdge = pageState.setStart;
  const rightEdge = pageState.setStart + pageState.setWidth;
  let next = pageEls.gallery.scrollLeft;
  if (next < leftEdge) next += pageState.setWidth;
  else if (next >= rightEdge) next -= pageState.setWidth;
  if (next !== pageEls.gallery.scrollLeft) {
    pageEls.gallery.scrollLeft = next;
  }
}

function mediaRectVisibleInScrollerArea(rect, scrollerRect) {
  const x1 = Math.max(rect.left, scrollerRect.left, 0);
  const x2 = Math.min(rect.right, scrollerRect.right, window.innerWidth);
  const y1 = Math.max(rect.top, scrollerRect.top, 0);
  const y2 = Math.min(rect.bottom, scrollerRect.bottom, window.innerHeight);
  return Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
}

const FOCUS_MIN_SLIDE_AREA = 32;

function refreshProjectMaxScaleCache() {
  const g = pageEls.gallery;
  if (!g) {
    pageState.cachedMaxScale = 1.06;
    return;
  }
  const raw = getComputedStyle(g).getPropertyValue("--project-slide-active-scale").trim();
  const n = parseFloat(raw);
  pageState.cachedMaxScale = Number.isFinite(n) && n >= 1 ? n : 1.06;
}

/** 0..1 from 0..1 for a softer shoulder at the “edge” of the lerp. */
function smoothStep01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/**
 * Glide each slide's --project-scroll-scale from its current value toward __targetScale.
 * Runs on its own rAF loop so the visual scale animation is independent of wheel/scroll event
 * timing — uneven scroll input still yields a smooth scale-up when arriving at a project.
 */
function tickScaleAnim() {
  pageState.scaleAnimRaf = null;
  let needsMore = false;
  for (const slide of pageState.slides) {
    const target = slide.__targetScale != null ? slide.__targetScale : 1;
    const current = slide.__currentScale != null ? slide.__currentScale : 1;
    let next;
    if (Math.abs(target - current) <= SCALE_EPS) {
      if (current === target) continue;
      next = target;
      slide.__currentScale = target;
    } else {
      next = current + (target - current) * SCALE_LERP;
      slide.__currentScale = next;
      needsMore = true;
    }
    const valStr = next.toFixed(3);
    if (slide.dataset.scrollScale !== valStr) {
      slide.style.setProperty("--project-scroll-scale", valStr);
      slide.dataset.scrollScale = valStr;
    }
  }
  if (needsMore) {
    pageState.scaleAnimRaf = requestAnimationFrame(tickScaleAnim);
  }
}

function ensureScaleAnimRunning() {
  if (pageState.scaleAnimRaf == null) {
    pageState.scaleAnimRaf = requestAnimationFrame(tickScaleAnim);
  }
}

/**
 * Single-pass scroll sync.
 *
 * Read each slide's rect once and compute its target scale + front-z candidate. Writing scale
 * targets here (instead of the live CSS variable) lets tickScaleAnim() lerp the actual value on
 * a separate rAF loop, which keeps the scale-up animation smooth even with uneven wheel input.
 *
 * Scale photos and videos uniformly while keeping the project text stationary.
 */
function syncProjectGalleryScrollState(pickCounter = false) {
  const scroller = pageEls.gallery;
  if (!scroller || (!pageState.hasUserInteracted && !pickCounter)) return;
  const scrollerRect = scroller.getBoundingClientRect();
  if (scrollerRect.width < 2) return;

  const rootCx = (scrollerRect.left + scrollerRect.right) / 2;
  const maxExtra = pageState.cachedMaxScale - 1;
  let nearestSlide = null;
  let nearestDistance = Infinity;

  const candidates = [];
  let frontSlide = null;
  let frontT = -1;

  for (const slide of pageState.slides) {
    const rect = slide.getBoundingClientRect();
    // Reuse the transformed bounds for the counter. Keep DOM order for tied centers.
    if (pickCounter && rect.right >= scrollerRect.left && rect.left <= scrollerRect.right &&
        slide.dataset.countable === "true") {
      const distance = Math.abs(rect.left + rect.width / 2 - rootCx);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestSlide = slide;
      }
    }
    if (!pageState.hasUserInteracted) continue;
    if (rect.width < 2 || rect.height < 2) {
      // Off-screen / unmeasured: snap target+current to 1 so when it scrolls back into view the
      // glide starts from rest instead of jumping mid-animation.
      slide.__targetScale = 1;
      slide.__currentScale = 1;
      if (slide.dataset.scrollScale !== "") {
        slide.style.removeProperty("--project-scroll-scale");
        slide.style.removeProperty("z-index");
        slide.dataset.scrollScale = "";
      }
      continue;
    }

    const area = mediaRectVisibleInScrollerArea(rect, scrollerRect);
    const isMetaSlide = slide.classList.contains("project-slide--meta");
    let scale = 1;
    let t = 0;

    if (area >= FOCUS_MIN_SLIDE_AREA && !isMetaSlide) {
      const slideCx = (rect.left + rect.right) / 2;
      const dist = Math.abs(slideCx - rootCx);
      const falloff = scrollerRect.width * 0.45 + rect.width * 0.2;
      const raw = 1 - Math.min(1, dist / Math.max(1, falloff));
      t = smoothStep01(raw);
      scale = 1 + maxExtra * t;

      if (t > frontT) {
        frontT = t;
        frontSlide = slide;
      }
    }

    candidates.push({ slide, scale });
  }
  if (nearestSlide) updateCounter(Number(nearestSlide.dataset.counterIndex));

  // Write phase: only update the *target* scale here. The actual CSS variable is animated
  // toward this target by tickScaleAnim() on a separate rAF loop, which gives a smooth glide
  // that is decoupled from uneven wheel/scroll event timing.
  let needAnim = false;
  for (const c of candidates) {
    c.slide.__targetScale = c.scale;
    if (c.slide.__currentScale == null) c.slide.__currentScale = 1;
    if (Math.abs(c.slide.__currentScale - c.scale) > SCALE_EPS) needAnim = true;

    if (c.slide === frontSlide && frontT > 0.02) {
      if (c.slide.dataset.scrollFront !== "1") {
        c.slide.style.setProperty("z-index", "2");
        c.slide.dataset.scrollFront = "1";
      }
    } else if (c.slide.dataset.scrollFront === "1") {
      c.slide.style.removeProperty("z-index");
      c.slide.dataset.scrollFront = "";
    }
  }
  if (needAnim) ensureScaleAnimRunning();
}

function wireGalleryScroll() {
  if (pageState.galleryScrollUnwire) {
    pageState.galleryScrollUnwire();
    pageState.galleryScrollUnwire = null;
  }
  const root = pageEls.gallery;
  if (!root) return;

  refreshProjectMaxScaleCache();

  let raf = null;
  let counterDirty = false;
  const schedule = () => {
    if (raf !== null) return;
    raf = requestAnimationFrame(() => {
      raf = null;
      syncProjectGalleryScrollState(counterDirty);
      counterDirty = false;
    });
  };
  const onScroll = () => {
    counterDirty = true;
    schedule();
  };
  const onResize = () => {
    refreshProjectMaxScaleCache();
    schedule();
  };

  root.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  pageState.galleryScrollUnwire = () => {
    if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
    root.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
  };

  syncProjectGalleryScrollState(true);
}

function wireProjectVideoAutoplay() {
  if (pageState.projectVideoAutoplayUnwire) {
    pageState.projectVideoAutoplayUnwire();
    pageState.projectVideoAutoplayUnwire = null;
  }
  const root = pageEls.gallery;
  if (!root) return;
  const videos = root.querySelectorAll("video.project-slide-media");
  if (!videos.length) return;

  // A poster can finish before metadata (or be the only thing loaded on a wide slide).
  const preparePoster = (video) => {
    const poster = getVideoPosterPath(video.dataset.src);
    if (!poster) return;
    const preview = new Image();
    preview.onload = () => {
      if (!root.contains(video)) return;
      video.poster = poster;
      video.parentElement.classList.add("is-loaded");
    };
    preview.src = poster;
  };
  if (typeof IntersectionObserver !== "function") {
    videos.forEach((video) => {
      preparePoster(video);
      video.src = video.dataset.src;
    });
    return;
  }

  const posters = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      posters.unobserve(entry.target);
      preparePoster(entry.target);
    }
  }, { root, rootMargin: "0px 100%" });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const v = entry.target;
        if (!root.contains(v)) return;
        // Enable native controls even if less than half of a landscape clip fits on mobile.
        if (entry.isIntersecting && !v.hasAttribute("src")) v.src = v.dataset.src;
        if (!document.hidden && entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!v.muted) v.muted = true;
          const p = v.play();
          if (p && typeof p.catch === "function") {
            p.catch((err) => {
              if (err?.name !== "AbortError") console.warn("[video-autoplay] play blocked:", err?.name || err);
            });
          }
        } else {
          v.pause();
        }
      });
    },
    { root: null, threshold: [0, 0.5, 1] }
  );

  videos.forEach((v) => {
    v.muted = true;
    posters.observe(v);
    io.observe(v);
  });

  const onVisibilityChange = () => {
    if (document.hidden) videos.forEach((v) => v.pause());
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  pageState.projectVideoAutoplayUnwire = () => {
    posters.disconnect();
    io.disconnect();
    videos.forEach((v) => v.pause());
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

function runMomentum() {
  if (Math.abs(pageState.velocity) <= SCROLL_PHYSICS.MIN_VELOCITY) {
    pageState.velocity = 0;
    if (pageState.momentumRaf) {
      cancelAnimationFrame(pageState.momentumRaf);
      pageState.momentumRaf = null;
    }
    syncProjectGalleryScrollState();
    return;
  }

  pageState.velocity *= SCROLL_PHYSICS.MOMENTUM_DECAY;
  pageEls.gallery.scrollLeft += pageState.velocity * SCROLL_PHYSICS.VELOCITY_TO_PIXEL;
  recenterIfNeeded();
  // The scroll-position change above triggers the gallery's scroll listener which already
  // schedules syncProjectGalleryScrollState via rAF; calling it here too would do the same
  // expensive layout work twice per frame.
  pageState.momentumRaf = requestAnimationFrame(runMomentum);
}

function queueMomentumFromWheel(event) {
  const now = Date.now();
  // A pause to read the introduction should not damp the first wheel step.
  const dt = Math.min(SCROLL_PHYSICS.MAX_DELTA_TIME, Math.max(SCROLL_PHYSICS.MIN_DELTA_TIME, now - pageState.lastWheelAt));
  pageState.lastWheelAt = now;

  const isMicroInput = Math.abs(event.deltaX) < 50 && Math.abs(event.deltaY) < 50;
  let delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (isMicroInput) delta *= 0.5;

  delta = Math.sign(delta) * Math.min(Math.abs(delta), SCROLL_PHYSICS.MAX_SCROLL_INPUT);
  const velocityMultiplier = isMicroInput ? SCROLL_PHYSICS.VELOCITY_MULTIPLIER * 0.5 : SCROLL_PHYSICS.VELOCITY_MULTIPLIER;
  pageState.velocity += (delta / dt) * velocityMultiplier;

  const maxVelocity = isMicroInput ? SCROLL_PHYSICS.MAX_VELOCITY * 0.5 : SCROLL_PHYSICS.MAX_VELOCITY;
  pageState.velocity = Math.max(-maxVelocity, Math.min(maxVelocity, pageState.velocity));

  if (!pageState.momentumRaf) {
    pageState.momentumRaf = requestAnimationFrame(runMomentum);
  }
}

function stepGallery(direction) {
  const gallery = pageEls.gallery;
  if (!pageState.slides.length || !pageState.setWidth) return;
  pageState.hasUserInteracted = true;
  pageState.velocity = 0;
  const center = gallery.scrollLeft + gallery.clientWidth / 2;
  const atIntro = Math.abs(gallery.scrollLeft - pageState.setStart) < 2;
  const slides = pageState.slides;
  let current = slides.findIndex(slide => slide.dataset.cloneSet === "0");
  if (!atIntro) {
    let closest = Infinity;
    slides.forEach((slide, index) => {
      const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center);
      if (distance < closest) {
        closest = distance;
        current = index;
      }
    });
  }
  const next = slides[current + direction];
  if (!next) return;
  const left = next.dataset.realIndex === "0"
    ? next.offsetLeft
    : next.offsetLeft + (next.offsetWidth - gallery.clientWidth) / 2;
  // Recentring on the middle copy interrupts native smooth scrolling at the seam.
  const instant = left < pageState.setStart || matchMedia("(prefers-reduced-motion: reduce)").matches;
  gallery.scrollTo({ left, behavior: instant ? "instant" : "smooth" });
}

function wireHorizontalWheel() {
  document.getElementById("previousFrame").onclick = () => stepGallery(-1);
  document.getElementById("nextFrame").onclick = () => stepGallery(1);
  pageEls.gallery.addEventListener("click", event => {
    if (event.target.closest(".project-peek")) stepGallery(1);
  });
  window.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.target.closest("video")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      stepGallery(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  pageEls.gallery.addEventListener("pointerdown", () => {
    pageState.hasUserInteracted = true;
  });
  pageEls.gallery.addEventListener(
    "wheel",
    (event) => {
      pageState.hasUserInteracted = true;
      // Finish scrolling the project description before advancing.
      const slide = event.target.closest(".project-slide--meta");
      if (slide && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        const remaining = slide.scrollHeight - slide.clientHeight - slide.scrollTop;
        if (event.deltaY > 0 ? remaining > 1 : slide.scrollTop > 0) return;
      }
      event.preventDefault();
      queueMomentumFromWheel(event);
    },
    { passive: false },
  );

  pageEls.gallery.addEventListener("scroll", recenterIfNeeded, { passive: true });
}

function renderNotFound() {
  if (pageState.galleryScrollUnwire) {
    pageState.galleryScrollUnwire();
    pageState.galleryScrollUnwire = null;
  }
  if (pageState.projectVideoAutoplayUnwire) {
    pageState.projectVideoAutoplayUnwire();
    pageState.projectVideoAutoplayUnwire = null;
  }
  if (pageState.scaleAnimRaf != null) {
    cancelAnimationFrame(pageState.scaleAnimRaf);
    pageState.scaleAnimRaf = null;
  }
  pageEls.gallery.classList.remove("is-initializing");
  pageState.slides = [];
  pageEls.gallery.innerHTML = `<article class="project-empty">${pageI18n[pageState.language].notFound}</article>`;
  updateCounter(0);
}

function renderSequence() {
  if (pageState.galleryScrollUnwire) {
    pageState.galleryScrollUnwire();
    pageState.galleryScrollUnwire = null;
  }
  if (pageState.projectVideoAutoplayUnwire) {
    pageState.projectVideoAutoplayUnwire();
    pageState.projectVideoAutoplayUnwire = null;
  }
  if (pageState.scaleAnimRaf != null) {
    cancelAnimationFrame(pageState.scaleAnimRaf);
    pageState.scaleAnimRaf = null;
  }
  pageEls.gallery.classList.add("is-initializing");
  pageState.slides = [];
  pageEls.gallery.innerHTML = "";
  [-1, 0, 1].forEach((cloneSet) => {
    pageState.sequence.forEach((slide, realIndex) => {
      const node = createSlide(slide, realIndex, cloneSet);
      node.__currentScale = node.__targetScale = 1;
      node.style.setProperty("--project-scroll-scale", "1");
      node.dataset.scrollScale = "1.000";
      pageState.slides.push(node);
      pageEls.gallery.appendChild(node);
    });
  });
  wireMediaSkeletons(pageEls.gallery);

  requestAnimationFrame(() => {
    const middleSlides = Array.from(pageEls.gallery.querySelectorAll('.project-slide[data-clone-set="0"]'));
    if (!middleSlides.length) return;
    pageState.hasUserInteracted = false;
    updateLoopMetrics();
    // Open on intro frame: metadata + first image visible
    pageEls.gallery.scrollLeft = pageState.setStart;
    updateCounter(0);
    wireGalleryScroll();
    wireProjectVideoAutoplay();
    requestAnimationFrame(() => {
      pageEls.gallery.classList.remove("is-initializing");
    });
  });
}

function updateOutboundNavLinks() {
  if (!window.VANLAB_THEME) return;
  const project = pageState.projects.find((item) => item.slug === pageState.currentSlug);
  if (!project) return;
  const backPage = pageState.returnView === "index" ? "./projects.html" : "./index.html";
  const backUrl = new URL(backPage, window.location.href);
  backUrl.searchParams.set("lang", pageState.language);
  backUrl.searchParams.set("theme", getCurrentTheme());
  if (pageState.returnScroll !== null) backUrl.searchParams.set("scroll", String(pageState.returnScroll));
  backUrl.searchParams.set("selected", pageState.currentSlug);
  preserveGalleryState(backUrl);
  pageEls.backLink.href = backUrl.toString();
  const nextSlug = getNextProjectSlug();
  pageEls.nextLink.href = nextSlug ? buildProjectUrl(nextSlug) : pageEls.nextLink.href;
}

async function renderPage() {
  const project = pageState.projects.find((item) => item.slug === pageState.currentSlug);
  if (!project) {
    renderNotFound();
    return;
  }

  const details = await resolveDetailImages(project);
  const primaryCover = project.coverPath;
  const orderedImages = project.listingCoverOnly ? details : [primaryCover, ...details.filter((path) => path !== primaryCover)];
  const localizedDescriptions = Array.isArray(project.detailDescriptions?.[pageState.language])
    ? project.detailDescriptions[pageState.language]
    : Array.isArray(project.detailDescriptions?.en)
      ? project.detailDescriptions.en
      : [];
  pageState.imageCount = orderedImages.length;

  pageState.sequence = [
    { type: "meta", html: buildMetaMarkup(project), counterIndex: -1 },
    ...orderedImages.map((path, index) => {
      const detailNumber = project.listingCoverOnly ? index + 1 : index;
      const ytPosterRaw = String(project.youtubePosterPath || "").trim();
      const youtubePosterPath =
        isYouTubePath(path) && ytPosterRaw && !isYouTubePath(ytPosterRaw) ? ytPosterRaw : "";
      const frameRatio = getFrameRatio(project, path, youtubePosterPath);
      return {
        type: "image",
        path,
        frameRatio,
        mobileSource: window.vanlabMobileSource(project, path, `(max-width: 720px) 100vw, calc(80dvh * ${frameRatio})`),
        alt:
          String(localizedDescriptions[index] || "").trim() ||
          `${project.name} ${detailNumber === 0 ? "cover" : `detail ${detailNumber}`}`,
        caption: String(localizedDescriptions[index] || "").trim(),
        counterIndex: index,
        youtubePosterPath,
      };
    }),
  ];

  // The existing Vietnamese summaries already cover the idea in the introduction.
  if (project.idea && (pageState.language === "en" || !project.description?.vi)) {
    const { after, title, body } = project.idea;
    pageState.sequence.splice(after + 1, 0, {
      type: "meta",
      counterIndex: -1,
      html: `<section class="project-meta-story project-idea">
        <h2 class="project-meta-section-title">${escapeHtml(title)}</h2>
        ${buildDescriptionParagraphs(body)}
      </section>`,
    });
  }

  document.title = `${project.name} - VAN.LAB`;
  updateOutboundNavLinks();
  renderSequence();
}

function initializePage() {
  const query = new URLSearchParams(window.location.search);
  const { returnSelectedSlug, returnView, returnScroll } = getReturnContext();
  pageState.currentSlug = query.get("slug") || pageState.projects[0]?.slug || "";
  pageState.language = getQueryLanguage();
  localStorage.setItem(LANGUAGE_STORAGE_KEY, pageState.language);
  pageState.returnSelectedSlug = returnSelectedSlug || pageState.currentSlug;
  pageState.returnView = returnView;
  pageState.returnScroll = returnScroll;
  document.documentElement.lang = pageState.language;
  updateStaticText();
  function switchLanguage(language) {
    if (language !== "vi" && language !== "en") return;
    pageState.language = language;
    localStorage.setItem(LANGUAGE_STORAGE_KEY, pageState.language);
    document.documentElement.lang = pageState.language;
    updateStaticText();
    updateOutboundNavLinks();
    const url = new URL(window.location.href);
    url.searchParams.set("lang", pageState.language);
    url.searchParams.set("theme", getCurrentTheme());
    window.history.replaceState(window.history.state, "", url.toString());
    renderPage();
  }
  pageEls.langToggleBtn?.addEventListener("click", () => {
    const nextLanguage = pageState.language === "vi" ? "en" : "vi";
    switchLanguage(nextLanguage);
  });
  pageEls.themeToggleBtn?.addEventListener("click", () => {
    window.VANLAB_THEME?.toggle({ syncUrl: true });
  });
  window.addEventListener("vanlab-themechange", () => {
    updateThemeToggleUi();
    updateOutboundNavLinks();
    window.VANLAB_REFRESH_FOOTER_BAR?.();
  });
  window.addEventListener("resize", () => {
    const atIntro = !pageState.hasUserInteracted || Math.abs(pageEls.gallery.scrollLeft - pageState.setStart) < 2;
    if (!updateLoopMetrics()) return;
    if (atIntro) pageEls.gallery.scrollLeft = pageState.setStart;
    else recenterIfNeeded();
  });
  // Re-measure after late media decode to avoid stale loop width.
  pageEls.gallery.addEventListener(
    "load",
    () => {
      if (!updateLoopMetrics()) return;
      // Keep opening frame anchored while media is still resolving layout.
      if (!pageState.hasUserInteracted) {
        pageEls.gallery.scrollLeft = pageState.setStart;
      }
    },
    true,
  );
  wireHorizontalWheel();
  renderPage();
}

initializePage();
