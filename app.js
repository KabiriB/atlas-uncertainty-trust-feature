/* =========================================================
   Atlas of Uncertainty
   Feature Page Script
   ========================================================= */

/* -----------------------------
   Data file paths
----------------------------- */

const DATA_PATHS = {
  trust: "data/atlas_uncertainty_trust_marketing_summary.csv",
  profiles: "data/atlas_city_profile_summary.csv",
  demographics: "data/atlas_demographics_city_long.csv",
  neighbourhoods: "data/atlas_neighbourhood_summary.csv",
  stories: "data/atlas_city_story_cards.json",
};

/* -----------------------------
   Ordering, colours and fixed findings
----------------------------- */

const CITY_ORDER = ["Accra", "Johannesburg", "Nairobi"];

const DOMAIN_ORDER = [
  "Everyday / socially close actors",
  "Formal public authority",
  "Religious / traditional authority",
];

const DEMO_VARIABLE_ORDER = [
  "Gender",
  "Age band",
  "Place of birth",
  "Education",
  "Employment status",
  "Housing type",
  "Household size",
];

const CITY_ACCENTS = {
  Accra: "#787855",
  Johannesburg: "#62455b",
  Nairobi: "#b8ad9a",
};

const KEY_FINDINGS = [
  {
    label: "Weakest domain",
    number: "39.7%",
    title: "Formal public authority has the lowest trust",
    text: "Across valid formal-authority responses, trust is lower than distrust: 39.7% trust compared with 41.6% distrust.",
    accent: "#493342",
  },
  {
    label: "Everyday life",
    number: "57.8%",
    title: "Everyday actors carry more trust",
    text: "Trust is higher around socially close actors, but this domain also carries notable mixed confidence.",
    accent: "#787855",
  },
  {
    label: "Accra signal",
    number: "37.6%",
    title: "Accra’s uncertainty appears as ambivalence",
    text: "For everyday and socially close actors, more than a third of valid responses were mixed or ambivalent.",
    accent: "#b8ad9a",
  },
  {
    label: "Nairobi signal",
    number: "72.6%",
    title: "Nairobi reports higher everyday trust",
    text: "Nairobi shows comparatively higher trust across all three domains, though formal authority remains its weakest domain.",
    accent: "#787855",
  },
];

/* -----------------------------
   Small utilities
----------------------------- */

function byCityOrder(a, b) {
  return (
    CITY_ORDER.indexOf(a.City || a.city) - CITY_ORDER.indexOf(b.City || b.city)
  );
}

function toNumber(value) {
  if (value === null || value === undefined || value === "") return 0;
  return Number(String(value).replace(/,/g, ""));
}

function formatNumber(value) {
  return toNumber(value).toLocaleString("en-US");
}

function formatPercent(value) {
  const num = toNumber(value);
  return `${num.toFixed(1)}%`;
}

function safeText(value, fallback = "—") {
  if (value === null || value === undefined || value === "") return fallback;
  return value;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* -----------------------------
   CSV parser
   Handles quoted commas from pandas CSV exports.
----------------------------- */

function parseCSV(text) {
  const rows = [];
  let currentRow = [];
  let currentValue = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"' && insideQuotes && nextChar === '"') {
      currentValue += '"';
      i++;
      continue;
    }

    if (char === '"') {
      insideQuotes = !insideQuotes;
      continue;
    }

    if (char === "," && !insideQuotes) {
      currentRow.push(currentValue);
      currentValue = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") i++;

      currentRow.push(currentValue);

      const hasContent = currentRow.some((cell) => cell.trim() !== "");
      if (hasContent) rows.push(currentRow);

      currentRow = [];
      currentValue = "";
      continue;
    }

    currentValue += char;
  }

  if (currentValue.length > 0 || currentRow.length > 0) {
    currentRow.push(currentValue);
    const hasContent = currentRow.some((cell) => cell.trim() !== "");
    if (hasContent) rows.push(currentRow);
  }

  if (rows.length === 0) return [];

  const headers = rows[0].map((header) => header.trim());

  return rows.slice(1).map((row) => {
    const obj = {};

    headers.forEach((header, index) => {
      obj[header] = row[index] !== undefined ? row[index].trim() : "";
    });

    return obj;
  });
}

async function loadCSV(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Could not load CSV: ${path}`);
  }

  const text = await response.text();
  return parseCSV(text);
}

async function loadJSON(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Could not load JSON: ${path}`);
  }

  return response.json();
}

/* -----------------------------
   Render key findings
----------------------------- */

function renderKeyFindings() {
  const container = document.getElementById("key-findings-strip");
  if (!container) return;

  container.innerHTML = KEY_FINDINGS.map((finding) => {
    return `
      <article class="key-finding-card" style="--finding-accent: ${finding.accent}">
        <p class="key-finding-label">${escapeHTML(finding.label)}</p>
        <span class="key-finding-number">${escapeHTML(finding.number)}</span>
        <h3 class="key-finding-title">${escapeHTML(finding.title)}</h3>
        <p class="key-finding-text">${escapeHTML(finding.text)}</p>
      </article>
    `;
  }).join("");
}

/* -----------------------------
   City card metric helper
----------------------------- */

function getCityMetric(story) {
  if (story.city === "Accra") {
    return {
      number: `${Number(story.everyday_ambivalent_pct).toFixed(1)}%`,
      label: "Mixed responses for everyday / socially close actors",
    };
  }

  if (story.city === "Johannesburg") {
    return {
      number: `${Number(story.formal_distrust_pct).toFixed(1)}%`,
      label: "Distrust across formal public authority responses",
    };
  }

  if (story.city === "Nairobi") {
    return {
      number: `${Number(story.everyday_trust_pct).toFixed(1)}%`,
      label: "Trust in everyday / socially close actors",
    };
  }

  return {
    number: "",
    label: "",
  };
}

/* -----------------------------
   Render city story cards
----------------------------- */

function renderCityStoryCards(stories) {
  const container = document.getElementById("city-story-cards");
  if (!container) return;

  const sortedStories = [...stories].sort(
    (a, b) => CITY_ORDER.indexOf(a.city) - CITY_ORDER.indexOf(b.city),
  );

  container.innerHTML = sortedStories
    .map((story) => {
      const accent = CITY_ACCENTS[story.city] || "#787855";
      const metric = getCityMetric(story);

      return `
        <article class="city-card" style="--city-accent: ${accent}">
          <div class="city-card-header">
            <h3 class="city-name">${escapeHTML(story.city)}</h3>
            <span class="city-sample">n = ${formatNumber(story.sample_n)}</span>
          </div>

          <p class="city-headline">${escapeHTML(story.headline)}</p>
          <p class="city-short-read">${escapeHTML(story.short_read)}</p>

          <div class="city-metric">
            <span class="city-metric-number">${escapeHTML(metric.number)}</span>
            <span class="city-metric-label">${escapeHTML(metric.label)}</span>
          </div>

          <div class="city-signal">
            ${escapeHTML(story.key_signal)}
          </div>

          <p class="city-interpretation">
            ${escapeHTML(story.interpretation)}
          </p>
        </article>
      `;
    })
    .join("");
}

/* -----------------------------
   Render trust domain stacked bars
----------------------------- */

function renderTrustDomainChart(trustRows) {
  const container = document.getElementById("trust-domain-chart");
  if (!container) return;

  const rowsByCity = CITY_ORDER.map((city) => {
    return {
      city,
      rows: trustRows
        .filter((row) => row.City === city)
        .sort(
          (a, b) =>
            DOMAIN_ORDER.indexOf(a["Trust domain"]) -
            DOMAIN_ORDER.indexOf(b["Trust domain"]),
        ),
    };
  });

  container.innerHTML = rowsByCity
    .map(({ city, rows }) => {
      const bars = rows
        .map((row) => {
          const trust = toNumber(row["Trust %"]);
          const distrust = toNumber(row["Distrust %"]);
          const ambivalent = toNumber(row["Ambivalent / mixed %"]);

          return `
            <div class="trust-row">
              <div class="trust-label">${escapeHTML(row["Trust domain"])}</div>

              <div class="trust-bar-wrap">
                <div class="stacked-bar" aria-label="${escapeHTML(
                  row["Trust domain"],
                )}: trust ${trust}%, distrust ${distrust}%, ambivalent ${ambivalent}%">
                  <div class="bar-segment trust" style="width: ${trust}%"></div>
                  <div class="bar-segment distrust" style="width: ${distrust}%"></div>
                  <div class="bar-segment ambivalent" style="width: ${ambivalent}%"></div>
                </div>

                <div class="trust-values">
                  T ${trust.toFixed(1)} · D ${distrust.toFixed(1)} · M ${ambivalent.toFixed(1)}
                </div>
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <article class="trust-city-panel">
          <div class="trust-city-title">
            <h3>${escapeHTML(city)}</h3>
            <span>T = trust · D = distrust · M = mixed</span>
          </div>

          ${bars}
        </article>
      `;
    })
    .join("");
}

/* -----------------------------
   Render city profile cards
----------------------------- */

function cleanNeighbourhoodComposition(text) {
  if (!text) return "Neighbourhood composition unavailable.";

  return text
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .join(" · ");
}

function renderCityProfileCards(profileRows) {
  const container = document.getElementById("city-profile-cards");
  if (!container) return;

  const sortedRows = [...profileRows].sort(byCityOrder);

  container.innerHTML = sortedRows
    .map((row) => {
      return `
        <article class="profile-card">
          <h3>${escapeHTML(row.City)}</h3>

          <div class="profile-stat-grid">
            <div class="profile-stat">
              <strong>${formatNumber(row["Sample N"])}</strong>
              <span>Respondents</span>
            </div>

            <div class="profile-stat">
              <strong>${formatPercent(row["Female %"])}</strong>
              <span>Female respondents</span>
            </div>

            <div class="profile-stat">
              <strong>${safeText(row["Median age"])}</strong>
              <span>Median age</span>
            </div>

            <div class="profile-stat">
              <strong>${formatPercent(row["Age 18–34 %"])}</strong>
              <span>Aged 18–34</span>
            </div>

            <div class="profile-stat">
              <strong>${formatPercent(row["Born in country: No %"])}</strong>
              <span>Born elsewhere</span>
            </div>

            <div class="profile-stat">
              <strong>${safeText(row["Median household size"])}</strong>
              <span>Median household size</span>
            </div>
          </div>

          <div class="profile-neighbourhoods">
            <strong>Neighbourhoods:</strong>
            ${escapeHTML(cleanNeighbourhoodComposition(row["Neighbourhood composition"]))}
          </div>
        </article>
      `;
    })
    .join("");
}

/* -----------------------------
   Render demographic panels
----------------------------- */

function renderDemographicPanels(demoRows) {
  const container = document.getElementById("demographic-panels");
  if (!container) return;

  const allCityRows = demoRows.filter((row) => row.City === "All cities");

  const variables = [...new Set(allCityRows.map((row) => row.Variable))].sort(
    (a, b) => DEMO_VARIABLE_ORDER.indexOf(a) - DEMO_VARIABLE_ORDER.indexOf(b),
  );

  container.innerHTML = variables
    .map((variable) => {
      const rows = allCityRows
        .filter((row) => row.Variable === variable)
        .sort(
          (a, b) =>
            toNumber(a["Category order"]) - toNumber(b["Category order"]),
        );

      const demoBars = rows
        .map((row) => {
          const percent = toNumber(row.Percent);

          return `
            <div class="demo-row">
              <div class="demo-label">${escapeHTML(row.Category)}</div>

              <div class="demo-bar">
                <div class="demo-bar-fill" style="width: ${percent}%"></div>
              </div>

              <div class="demo-value">${percent.toFixed(1)}%</div>
            </div>
          `;
        })
        .join("");

      return `
        <article class="demo-panel">
          <h3>${escapeHTML(variable)}</h3>
          ${demoBars}
        </article>
      `;
    })
    .join("");
}

/* -----------------------------
   Render neighbourhood panels
----------------------------- */

function renderNeighbourhoodPanels(neighbourhoodRows) {
  const container = document.getElementById("neighbourhood-panels");
  if (!container) return;

  const rowsByCity = CITY_ORDER.map((city) => {
    return {
      city,
      rows: neighbourhoodRows
        .filter((row) => row.City === city)
        .sort((a, b) => toNumber(b.N) - toNumber(a.N)),
    };
  });

  container.innerHTML = rowsByCity
    .map(({ city, rows }) => {
      const neighbourhoodItems = rows
        .map((row) => {
          const percent = toNumber(row.Percent);

          return `
            <div class="neighbourhood-row">
              <div class="neighbourhood-row-top">
                <span class="neighbourhood-name">${escapeHTML(row.Neighbourhood)}</span>
                <span class="neighbourhood-value">
                  ${formatNumber(row.N)} · ${percent.toFixed(1)}%
                </span>
              </div>

              <div class="neighbourhood-bar">
                <div class="neighbourhood-fill" style="width: ${percent}%"></div>
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <article class="neighbourhood-panel">
          <h3>${escapeHTML(city)}</h3>
          ${neighbourhoodItems}
        </article>
      `;
    })
    .join("");
}

/* -----------------------------
   Initialize page
----------------------------- */

async function initAtlasFeature() {
  try {
    const [trustRows, profileRows, demoRows, neighbourhoodRows, storyCards] =
      await Promise.all([
        loadCSV(DATA_PATHS.trust),
        loadCSV(DATA_PATHS.profiles),
        loadCSV(DATA_PATHS.demographics),
        loadCSV(DATA_PATHS.neighbourhoods),
        loadJSON(DATA_PATHS.stories),
      ]);

    renderKeyFindings();
    renderCityStoryCards(storyCards);
    renderTrustDomainChart(trustRows);
    renderCityProfileCards(profileRows);
    renderDemographicPanels(demoRows);
    renderNeighbourhoodPanels(neighbourhoodRows);

    console.log("Atlas feature loaded successfully.", {
      trustRows,
      profileRows,
      demoRows,
      neighbourhoodRows,
      storyCards,
    });
  } catch (error) {
    console.error(error);

    document.body.insertAdjacentHTML(
      "afterbegin",
      `
      <div style="
        margin: 20px auto;
        width: min(1100px, calc(100% - 40px));
        padding: 16px 18px;
        border-radius: 14px;
        background: #fff4f4;
        color: #6b1f1f;
        font-family: Arial, sans-serif;
        border: 1px solid rgba(107, 31, 31, 0.25);
      ">
        <strong>Data loading error.</strong>
        Check that all CSV and JSON files are inside the <code>data/</code> folder
        and that you are running the page through Live Server or <code>python -m http.server</code>.
      </div>
      `,
    );
  }
}

document.addEventListener("DOMContentLoaded", initAtlasFeature);
