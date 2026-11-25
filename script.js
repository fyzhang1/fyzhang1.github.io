const fullPublicationsPath = "./content/full-publications.md";
const profilePath = "./content/profile.md";
const aboutPath = "./content/about.md";
const groupPath = "./content/group.md";
const publicationsPath = "./content/publications.md";
const projectsPath = "./content/projects.md";
const honorsPath = "./content/honors.md";
const contentVersion = "20261126-publication-groups";

async function fetchText(path) {
  const separator = path.includes("?") ? "&" : "?";
  const response = await fetch(`${path}${separator}v=${contentVersion}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }

  return response.text();
}

function splitFrontmatter(markdown) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);

  if (!match) {
    return { data: {}, body: markdown.trim() };
  }

  return {
    data: parseYamlLike(match[1]),
    body: match[2].trim()
  };
}

function parseYamlLike(source) {
  const result = {};
  const lines = source.split("\n");
  let currentKey = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r/g, "");
    if (!line.trim()) {
      continue;
    }

    if (/^\s*-\s+/.test(line) && currentKey) {
      result[currentKey].push(line.replace(/^\s*-\s+/, "").trim());
      continue;
    }

    const keyValueMatch = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!keyValueMatch) {
      continue;
    }

    const [, key, value] = keyValueMatch;
    if (value === "") {
      currentKey = key;
      result[currentKey] = [];
    } else {
      currentKey = null;
      result[key] = value.trim();
    }
  }

  return result;
}

function parseProfile(markdown) {
  const { data, body } = splitFrontmatter(markdown);
  return {
    name: data.name || "Your Name",
    navLabel: data.navLabel || data.name || "Home",
    portrait: data.portrait || "./assets/profile-placeholder.svg",
    roles: data.roles || [],
    emails: data.emails || [],
    links: data.links || [],
    note: data.note || "",
    updated: data.updated || "",
    body
  };
}

function parseLinkLine(line) {
  const match = line.match(/\[([^\]]+)\]\(([^)]+)\)/);
  if (!match) {
    return null;
  }

  return { label: match[1], url: match[2] };
}

function firstAvailableLink(markdown) {
  const linkPattern = /\[\[([^\]]+)\]\]\(([^)]*)\)|\[([^\]]+)\]\(([^)]*)\)/g;
  let match = linkPattern.exec(markdown);
  while (match) {
    const url = (match[2] || match[4] || "").trim();
    if (url) {
      return url;
    }
    match = linkPattern.exec(markdown);
  }
  return "";
}

function parseInlineLinks(markdown) {
  const linkPattern = /\[\[([^\]]+)\]\]\(([^)]*)\)|\[([^\]]+)\]\(([^)]*)\)/g;
  const links = [];
  let match = linkPattern.exec(markdown);
  while (match) {
    const label = (match[1] || match[3] || "").trim();
    const url = (match[2] || match[4] || "").trim();
    if (label) {
      links.push({ label, url });
    }
    match = linkPattern.exec(markdown);
  }
  return links;
}

function publicationLinkIcon(kind) {
  if (kind === "code") {
    return '<i class="fab fa-github" aria-hidden="true"></i>';
  }

  if (kind === "paper") {
    return '<i class="fas fa-file-alt" aria-hidden="true"></i>';
  }

  if (kind === "website") {
    return '<i class="fas fa-globe" aria-hidden="true"></i>';
  }

  return '<i class="fas fa-link" aria-hidden="true"></i>';
}

function publicationIconLinks(entry) {
  if (entry.noLinks) {
    return [];
  }

  const links = [
    ...parseInlineLinks(entry.note),
    ...parseInlineLinks(entry.links)
  ];
  const findUrl = (pattern) => links.find((link) => pattern.test(link.label))?.url || "";
  const firstUrl = links.find((link) => link.url)?.url || "";
  const fallbackUrl = findUrl(/website|project|demo|page/i) || firstUrl || "https://fyzhang1.github.io/";

  const iconLinks = [
    {
      kind: "paper",
      label: "Paper",
      url: findUrl(/pdf|paper|arxiv/i) || (entry.paperPending ? "" : fallbackUrl)
    },
    {
      kind: "website",
      label: "Website",
      url: findUrl(/website|project|demo|page/i) || fallbackUrl
    },
    {
      kind: "code",
      label: "Code",
      url: findUrl(/code|github/i) || fallbackUrl
    }
  ];
  return entry.linksOnly?.length ? iconLinks.filter(link => entry.linksOnly.includes(link.kind)) : iconLinks;
}

function renderProfile(profile) {
  document.title = profile.name;
  document.querySelector("#nav-home-link").textContent = profile.navLabel;
  document.querySelector("#header-text-name").textContent = profile.name;
  document.querySelector("#portrait").src = profile.portrait;
  document.querySelector("#portrait").alt = `${profile.name} portrait`;

  const roles = document.querySelector("#header-roles");
  roles.innerHTML = profile.roles
    .map((role, index) => {
      const separator = index === 0 ? role.indexOf(", ") : -1;
      const label = separator < 0 ? (index === 0 ? "" : "School") : role.slice(0, separator);
      const affiliation = separator < 0 ? role : role.slice(separator + 2);
      return `<div class="header-text-desc">${label ? `<span class="profile-role-label">${label}</span>` : ""}${affiliation}</div>`;
    })
    .join("");

  const emails = document.querySelector("#header-emails");
  emails.innerHTML = profile.emails
    .map((email) => `<div><a href="mailto:${email}">${email}</a></div>`)
    .join("");

  const links = document.querySelector("#header-links");
  links.innerHTML = profile.links
    .map((line) => {
      const link = parseLinkLine(line);
      if (!link) {
        return "";
      }

      const icon = iconForLink(link.label);
      return `${icon}<a href="${link.url}"> ${link.label}</a>`;
    })
    .filter(Boolean)
    .join(" / ");

  document.querySelector("#about-note").innerHTML = profile.note
    ? marked.parseInline(profile.note)
    : "";
  document.querySelector("#last-updated").textContent = profile.updated
    ? `Last updated: ${profile.updated}`
    : "";
}

function iconForLink(label) {
  if (/scholar/i.test(label)) {
    return '<i class="fas fa-graduation-cap" aria-hidden="true"></i>';
  }

  if (/x|twitter/i.test(label)) {
    return '<i class="fab fa-twitter" aria-hidden="true"></i>';
  }

  if (/github/i.test(label)) {
    return '<i class="fab fa-github" aria-hidden="true"></i>';
  }

  return '<i class="fas fa-link" aria-hidden="true"></i>';
}

function renderMarkdown(selector, markdown, extraClass = "") {
  const element = document.querySelector(selector);
  element.classList.remove("loading-copy");
  if (extraClass) {
    element.classList.add(extraClass);
  }
  element.innerHTML = marked.parse(markdown);
}

function parsePublications(markdown) {
  const { data, body } = splitFrontmatter(markdown);
  const entries = body
    .split(/\n##\s+/)
    .map((chunk, index) => {
      const normalized = index === 0 ? chunk.replace(/^##\s+/, "") : chunk;
      const lines = normalized.trim().split("\n").filter(Boolean);
      if (!lines.length) {
        return null;
      }

      const title = lines.shift().trim();
      const meta = {};
      const descriptionLines = [];

      for (const line of lines) {
        const keyValueMatch = line.match(/^([A-Za-z]+):\s*(.*)$/);
        if (keyValueMatch) {
          meta[keyValueMatch[1].toLowerCase()] = keyValueMatch[2].trim();
        } else {
          descriptionLines.push(line);
        }
      }

      return {
        title,
        category: meta.category || "",
        type: meta.type || "",
        venue: meta.venue || "",
        authors: meta.authors || "",
        media: meta.media || "",
        metrics: meta.metrics || "",
        links: meta.links || "",
        note: meta.note || "",
        linksOnly: (meta.linksonly || "").toLowerCase().split(",").map(kind => kind.trim()).filter(Boolean),
        paperPending: /^(true|yes)$/i.test(meta.paperpending || ""),
        noLinks: /^(true|yes)$/i.test(meta.nolinks || ""),
        description: descriptionLines.join("\n")
      };
    })
    .filter(Boolean);

  return { intro: data.intro || "", subtitle: data.subtitle || "", entries };
}

function extractMarkdownImage(markdown) {
  const match = markdown.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
  if (!match) {
    return null;
  }

  return { alt: match[1], src: match[2] };
}

function renderPublicationIntro(intro, subtitle) {
  const parts = [];
  if (subtitle) {
    parts.push(`<div>${marked.parseInline(subtitle)}</div>`);
  }
  if (intro) {
    parts.push(`<div>${marked.parseInline(intro)}</div>`);
  }
  const element = document.querySelector("#publication-intro");
  element.classList.remove("loading-copy");
  element.innerHTML = parts.join("<br>");
}

const publicationCategories = [
  { id: "computer-use", title: "Computer-Use Agents", context: "Digital World" },
  { id: "safety-deployment", title: "AI Safety & Deployment" }
];

function renderPublications(entries) {
  const container = document.querySelector("#publications-list");
  const groups = publicationCategories.map(category => ({
    ...category,
    entries: entries.filter(entry => entry.category === category.id)
  })).filter(group => group.entries.length);
  const ungrouped = entries.filter(entry => !publicationCategories.some(category => category.id === entry.category));
  if (!groups.length) {
    container.innerHTML = entries.map(renderPublicationRow).join("");
    return;
  }
  if (ungrouped.length) {
    groups.push({ id: "other", title: "Other Papers", entries: ungrouped });
  }

  const navigation = groups.map(group => `<a href="#papers-${group.id}">${group.title}</a>`).join("");
  const sections = groups.map(group => `
    <section class="publication-group" id="papers-${group.id}" aria-labelledby="papers-${group.id}-title">
      <div class="publication-group-heading">
        <h2 id="papers-${group.id}-title">${group.title}</h2>
        ${group.context ? `<span class="publication-group-context">${group.context}</span>` : ""}
      </div>
      ${group.entries.map(renderPublicationRow).join("")}
    </section>
  `).join("");
  container.innerHTML = `<nav class="publication-group-nav" aria-label="Paper categories">${navigation}</nav>${sections}`;
}

function renderPublicationRow(entry) {
  const media = extractMarkdownImage(entry.media);
  const isVideo = media && /\.(mp4|webm)(?:[?#]|$)/i.test(media.src);
  const mediaHtml = isVideo
    ? `<video class="img-fluid paper-video" src="${media.src}" poster="${media.src.replace(/\.(mp4|webm)(?:[?#].*)?$/i, "-poster.jpg")}" aria-label="${media.alt}" autoplay muted loop playsinline controls preload="metadata"></video>`
    : media
      ? `<img src="${media.src}" alt="${media.alt}" class="img-fluid paper-image">`
      : '<img src="./assets/publication-placeholder.svg" alt="Publication preview" class="img-fluid paper-image">';

  const linkHtml = publicationIconLinks(entry)
    .map((link) => {
      if (!link.url) return `<span class="publication-link-icon" aria-disabled="true" aria-label="${link.label} coming soon" title="${link.label} coming soon">${publicationLinkIcon(link.kind)}</span>`;
      return `<a class="publication-link-icon" href="${link.url}" aria-label="${link.label}" title="${link.label}">${publicationLinkIcon(link.kind)}</a>`;
    })
    .join("");
  const noteHtml = linkHtml ? `<div class="publication-links">${linkHtml}</div>` : "";
  const summaryHtml = entry.description
    ? `<div class="paper-summary">${marked.parseInline(entry.description)}</div>`
    : "";

  return `
    <div class="row publication-row">
      <div class="col-sm-4 publication-media">
        ${mediaHtml}
      </div>
      <div class="col-sm-8 publication-copy">
        <div class="paper-title">${entry.title}</div>
        <div class="paper-author">${marked.parseInline(entry.authors)}</div>
        ${summaryHtml}
        <div class="publication-meta-row">
          <div class="paper-desc">${marked.parseInline(entry.venue)}</div>
          ${noteHtml}
        </div>
      </div>
    </div>
  `;
}

function projectIconForLabel(label) {
  if (/hugging\s*face/i.test(label)) {
    return '<span class="hf-mark" aria-hidden="true">HF</span>';
  }

  if (/download/i.test(label)) {
    return '<i class="fas fa-download" aria-hidden="true"></i>';
  }

  if (/github|code/i.test(label)) {
    return '<i class="fab fa-github" aria-hidden="true"></i>';
  }

  return '<i class="fas fa-link" aria-hidden="true"></i>';
}

function renderProjects(entries) {
  const container = document.querySelector("#projects-list");
  container.innerHTML = entries
    .map((entry) => {
      const media = extractMarkdownImage(entry.media);
      const mediaHtml = media
        ? `<img src="${media.src}" alt="${media.alt}" class="img-fluid paper-image">`
        : '<img src="./assets/publication-placeholder.svg" alt="Project preview" class="img-fluid paper-image">';
      const links = parseInlineLinks(entry.links);
      const linkHtml = links
        .map((link) => {
          const url = link.url || "https://fyzhang1.github.io/";
          return `<a class="project-link-pill" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${link.label}" title="${link.label}">${projectIconForLabel(link.label)}<span>${link.label}</span></a>`;
        })
        .join("");
      const metricsHtml = entry.metrics
        ? entry.metrics.split(",").map((metric) => `<span class="project-metric">${marked.parseInline(metric.trim())}</span>`).join("")
        : "";
      const typeHtml = entry.type ? `<span class="project-type">${marked.parseInline(entry.type)}</span>` : "";

      return `
        <div class="row publication-row project-row">
          <div class="col-sm-4 publication-media">
            ${mediaHtml}
          </div>
          <div class="col-sm-8 publication-copy">
            <div class="paper-title">${entry.title}</div>
            <div class="project-kicker">${typeHtml}${metricsHtml}</div>
            <div class="paper-summary">${marked.parseInline(entry.description)}</div>
            <div class="project-links">${linkHtml}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

function setupWorkTabs() {
  const tabs = Array.from(document.querySelectorAll("[data-work-tab]"));
  const panels = Array.from(document.querySelectorAll("[data-work-panel]"));

  const activateTab = (target) => {
    tabs.forEach((item) => {
      const active = item.dataset.workTab === target;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", active ? "true" : "false");
    });
    panels.forEach((panel) => {
      const active = panel.dataset.workPanel === target;
      panel.classList.toggle("active", active);
      panel.hidden = !active;
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activateTab(tab.dataset.workTab);
    });
  });

  activateTab("papers");
}

function renderNews(markdown) {
  const lines = markdown.split("\n");
  const entries = [];
  const trailing = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (/^-\s+/.test(line)) {
      if (current) {
        entries.push(current);
      }
      current = [line.replace(/^-\s+/, "").trim()];
      continue;
    }

    if (current && (rawLine.startsWith("  ") || rawLine.startsWith("\t") || line === "")) {
      if (line) {
        current.push(line.trim());
      }
      continue;
    }

    if (current) {
      entries.push(current);
      current = null;
    }

    if (line) {
      trailing.push(line);
    }
  }

  if (current) {
    entries.push(current);
  }

  const rows = entries.map(([title, ...meta]) => {
    const match = title.match(/^(.*?)\s*(\d{4})[.-](0[1-9]|1[0-2])\s*:\s*(.*)$/);
    const date = match ? `<time class="news-date" datetime="${match[2]}-${match[3]}">${match[3]}/${match[2]}</time>` : "";
    const message = match ? [match[1].trim(), match[4]].filter(Boolean).join(" ") : title;
    const details = meta.map(line => `<div class="news-meta">${marked.parseInline(line)}</div>`).join("");
    return `<li class="news-item">${date}<div class="news-content">${marked.parseInline(message)}${details}</div></li>`;
  });

  const recent = document.querySelector("#group-content");
  recent.classList.remove("loading-copy");
  const trailingHtml = trailing.length ? marked.parse(trailing.join("\n")) : "";
  recent.innerHTML = `<ul class="news-list">${rows.slice(0, 3).join("")}</ul>${trailingHtml}`;

  if (rows.length > 3) {
    const dialog = document.querySelector("#news-dialog");
    const button = document.querySelector("#news-more");
    document.querySelector("#news-dialog-body").innerHTML = `<ul class="news-list">${rows.join("")}</ul>`;
    button.addEventListener("click", () => dialog.showModal());
    button.hidden = false;
  }
}

async function init() {
  try {
    const [profileRaw, aboutRaw, groupRaw, publicationsRaw, projectsRaw, honorsRaw, fullPublicationsRaw] = await Promise.all([
      fetchText(profilePath),
      fetchText(aboutPath),
      fetchText(groupPath),
      fetchText(publicationsPath),
      fetchText(projectsPath),
      fetchText(honorsPath),
      fetchText(fullPublicationsPath)
    ]);

    const profile = parseProfile(profileRaw);
    renderProfile(profile);
    const aboutData = splitFrontmatter(aboutRaw);
    renderMarkdown("#about-content", aboutData.body);

    renderNews(groupRaw);

    const publicationData = parsePublications(publicationsRaw);
    const projectData = parsePublications(projectsRaw);
    renderPublicationIntro(publicationData.intro, publicationData.subtitle);
    renderPublications(publicationData.entries);
    renderProjects(projectData.entries);
    setupWorkTabs();
    renderMarkdown("#honors-content", honorsRaw);
    renderMarkdown("#full-publications-list", fullPublicationsRaw);
  } catch (error) {
    const message = `Failed to load site content: ${error.message}`;
    document.querySelector("#about-content").textContent = message;
    document.querySelector("#group-content").textContent = message;
    document.querySelector("#publication-intro").textContent = message;
    document.querySelector("#projects-list").textContent = message;
    document.querySelector("#honors-content").textContent = message;
    document.querySelector("#full-publications-list").textContent = message;
  }
}

init();
