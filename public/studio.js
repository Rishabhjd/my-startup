import React, { useEffect, useMemo, useState } from "https://esm.sh/react@18.3.1";
import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(React.createElement);
const PREFS_KEY = "prism_studio_prefs_v1";

const THEME_PRESETS = [
  {
    id: "orbital",
    name: "Orbital",
    accent: "#68a8ff",
    accent2: "#7c5cff",
    bg: "#060b16",
    panel: "#0d1628",
    elev: "#132138",
    border: "#223452",
  },
  {
    id: "emerald",
    name: "Matrix",
    accent: "#34d399",
    accent2: "#06b6d4",
    bg: "#04110f",
    panel: "#0a1c19",
    elev: "#102824",
    border: "#1d4039",
  },
  {
    id: "amber",
    name: "Synth",
    accent: "#fbbf24",
    accent2: "#fb7185",
    bg: "#120d08",
    panel: "#1c150f",
    elev: "#271d14",
    border: "#413022",
  },
  {
    id: "rose",
    name: "Pulse",
    accent: "#fb7185",
    accent2: "#a855f7",
    bg: "#110813",
    panel: "#1c1021",
    elev: "#28172e",
    border: "#43254b",
  },
  {
    id: "arctic",
    name: "Arctic",
    accent: "#38bdf8",
    accent2: "#2dd4bf",
    bg: "#071018",
    panel: "#0e1c28",
    elev: "#142737",
    border: "#233f56",
  },
];

const PERSONAS = [
  { id: "general", name: "General", badge: "All-round", desc: "Balanced & sharp" },
  { id: "coder", name: "Coder", badge: "Code", desc: "Clean code first" },
  { id: "debugger", name: "Debugger", badge: "Fix", desc: "Root-cause hunt" },
  { id: "writer", name: "Writer", badge: "Copy", desc: "Crisp & punchy" },
  { id: "teacher", name: "Teacher", badge: "Learn", desc: "Simple intuition" },
];

const FILTERS = ["All", "Fast", "Coding", "Reasoning", "Chinese", "Local"];

const PROVIDER_COLORS = {
  gemini: "#68a8ff",
  workers_ai: "#f59e0b",
  openrouter: "#a78bfa",
  groq: "#34d399",
  cohere: "#fb7185",
  ollama_local: "#2dd4bf",
  ollama_cloud: "#38bdf8",
};

const DEFAULT_PREFS = {
  theme: "orbital",
  accent: "#68a8ff",
  backdrop: "aurora",
  density: "cozy",
  font: "modern",
  motion: "auto",
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors.
  }
}

function applyThemePrefs(prefs) {
  const preset = THEME_PRESETS.find((t) => t.id === prefs.theme) || THEME_PRESETS[0];
  const root = document.documentElement;
  root.style.setProperty("--bg", preset.bg);
  root.style.setProperty("--panel", preset.panel);
  root.style.setProperty("--panel-elev", preset.elev);
  root.style.setProperty("--border", preset.border);
  root.style.setProperty("--accent", prefs.accent || preset.accent);
  root.style.setProperty("--accent-2", preset.accent2);
  root.dataset.backdrop = prefs.backdrop;
  root.dataset.density = prefs.density;
  root.dataset.font = prefs.font;
  root.dataset.motion = prefs.motion;
}

function deriveModelTags(model) {
  const id = (model.id || "").toLowerCase();
  const label = (model.label || "").toLowerCase();
  const tags = [];
  if (
    id.includes("flash-lite") ||
    id.includes("instant") ||
    id.includes("20b") ||
    id.includes("lightning") ||
    id.includes("r7b") ||
    id.includes("1.7b")
  ) {
    tags.push("Fast");
  }
  if (id.includes("coder") || id.includes("qwen") || id.includes("gpt-oss") || id.includes("glm")) {
    tags.push("Coding");
  }
  if (
    id.includes("r1") ||
    id.includes("reasoning") ||
    id.includes("intellect") ||
    id.includes("ultra") ||
    id.includes("pro") ||
    id.includes("70b")
  ) {
    tags.push("Reasoning");
  }
  if (
    id.includes("qwen") ||
    id.includes("glm") ||
    id.includes("deepseek") ||
    id.includes("kimi") ||
    label.includes("chinese")
  ) {
    tags.push("Chinese");
  }
  if (model.provider === "ollama_local") {
    tags.push("Local");
  }
  return tags;
}

function formatMsShort(ms) {
  if (ms == null) return "—";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function Sparkline({ samples }) {
  const points = samples.slice(-12);
  if (!points.length) {
    return html`<div className="spark-empty">Send a message to see live TTFT speed telemetry.</div>`;
  }

  const width = 236;
  const height = 56;
  const pad = 6;
  const values = points.map((p) => p.ttft);
  const maxVal = Math.max(...values, 150);
  const minVal = Math.min(...values, 0);
  const span = Math.max(maxVal - minVal, 50);

  const coords = values.map((v, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : pad + (idx / (points.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - minVal) / span) * (height - pad * 2);
    return { x, y, v };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - pad} L ${coords[0].x.toFixed(1)} ${height - pad} Z`;

  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const fastest = Math.min(...values);

  return html`
    <div className="spark-wrap">
      <svg className="spark-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="TTFT latency sparkline">
        <defs>
          <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d=${areaPath} fill="url(#sparkGrad)" />
        <path d=${linePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        ${coords.map(
          (c, i) => html`<circle key=${i} cx=${c.x} cy=${c.y} r=${i === coords.length - 1 ? 3.5 : 2.2} fill="var(--accent)" />`,
        )}
      </svg>
      <div className="spark-stats">
        <span><strong>${formatMsShort(avg)}</strong> avg</span>
        <span><strong>${formatMsShort(fastest)}</strong> best</span>
        <span><strong>${samples.length}</strong> turns</span>
      </div>
    </div>
  `;
}

function CustomizerDrawer({ open, onClose, prefs, onUpdate, onReset }) {
  if (!open) return null;

  return html`
    <div className="modal studio-modal" role="dialog" aria-modal="true" aria-labelledby="customizer-title">
      <div className="modal-backdrop" onClick=${onClose}></div>
      <div className="modal-panel customizer-panel">
        <div className="modal-head">
          <div>
            <p className="eyebrow">Prism Deck Studio · React</p>
            <h2 id="customizer-title">Customize Workspace</h2>
          </div>
          <button className="ghost-btn" type="button" onClick=${onClose}>Done</button>
        </div>

        <div className="cust-section">
          <div className="cust-label">Theme Preset</div>
          <div className="preset-grid">
            ${THEME_PRESETS.map(
              (preset) => html`
                <button
                  key=${preset.id}
                  type="button"
                  className=${`preset-card ${prefs.theme === preset.id ? "active" : ""}`}
                  onClick=${() => onUpdate({ theme: preset.id, accent: preset.accent })}
                >
                  <span
                    className="preset-swatch"
                    style=${{ background: `linear-gradient(135deg, ${preset.accent}, ${preset.accent2})` }}
                  ></span>
                  <span>${preset.name}</span>
                </button>
              `,
            )}
          </div>
        </div>

        <div className="cust-section">
          <div className="cust-label">Custom Accent Color</div>
          <div className="accent-row">
            <input
              type="color"
              value=${prefs.accent}
              aria-label="Pick accent color"
              onChange=${(e) => onUpdate({ accent: e.target.value })}
            />
            <span className="accent-hex">${prefs.accent}</span>
            ${["#68a8ff", "#34d399", "#fbbf24", "#fb7185", "#c084fc", "#2dd4bf"].map(
              (hex) => html`
                <button
                  key=${hex}
                  type="button"
                  className="color-dot"
                  style=${{ background: hex }}
                  aria-label=${`Accent ${hex}`}
                  onClick=${() => onUpdate({ accent: hex })}
                ></button>
              `,
            )}
          </div>
        </div>

        <div className="cust-grid-2">
          <div className="cust-section">
            <div className="cust-label">Backdrop</div>
            <div className="seg-group">
              ${["aurora", "grid", "minimal"].map(
                (opt) => html`
                  <button
                    key=${opt}
                    type="button"
                    className=${`seg-btn ${prefs.backdrop === opt ? "active" : ""}`}
                    onClick=${() => onUpdate({ backdrop: opt })}
                  >
                    ${opt}
                  </button>
                `,
              )}
            </div>
          </div>

          <div className="cust-section">
            <div className="cust-label">Density</div>
            <div className="seg-group">
              ${["cozy", "compact"].map(
                (opt) => html`
                  <button
                    key=${opt}
                    type="button"
                    className=${`seg-btn ${prefs.density === opt ? "active" : ""}`}
                    onClick=${() => onUpdate({ density: opt })}
                  >
                    ${opt}
                  </button>
                `,
              )}
            </div>
          </div>
        </div>

        <div className="cust-grid-2">
          <div className="cust-section">
            <div className="cust-label">Typography</div>
            <div className="seg-group">
              ${[
                { id: "modern", label: "Display" },
                { id: "clean", label: "System" },
                { id: "mono", label: "Mono" },
              ].map(
                (opt) => html`
                  <button
                    key=${opt.id}
                    type="button"
                    className=${`seg-btn ${prefs.font === opt.id ? "active" : ""}`}
                    onClick=${() => onUpdate({ font: opt.id })}
                  >
                    ${opt.label}
                  </button>
                `,
              )}
            </div>
          </div>

          <div className="cust-section">
            <div className="cust-label">Motion</div>
            <div className="seg-group">
              ${["auto", "calm"].map(
                (opt) => html`
                  <button
                    key=${opt}
                    type="button"
                    className=${`seg-btn ${prefs.motion === opt ? "active" : ""}`}
                    onClick=${() => onUpdate({ motion: opt })}
                  >
                    ${opt}
                  </button>
                `,
              )}
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="ghost-btn" type="button" onClick=${onReset}>Reset Default</button>
          <button className="send-btn modal-save" type="button" onClick=${onClose}>Apply &amp; Close</button>
        </div>
      </div>
    </div>
  `;
}

function StudioApp() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [filter, setFilter] = useState("All");
  const [state, setState] = useState({
    models: [],
    selectedModel: "gemini::gemini-3.5-flash-lite",
    persona: "general",
    telemetry: [],
    authSignedIn: false,
    authName: "",
    backendActive: false,
    streaming: false,
  });

  useEffect(() => {
    applyThemePrefs(prefs);
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const onState = (e) => {
      if (e.detail) setState((prev) => ({ ...prev, ...e.detail }));
    };
    const onOpenCustomizer = () => setCustomizerOpen(true);

    window.addEventListener("studio:v1:state", onState);
    window.addEventListener("studio:v1:open-customizer", onOpenCustomizer);
    window.dispatchEvent(new CustomEvent("studio:v1:ready"));

    return () => {
      window.removeEventListener("studio:v1:state", onState);
      window.removeEventListener("studio:v1:open-customizer", onOpenCustomizer);
    };
  }, []);

  const updatePrefs = (patch) => setPrefs((prev) => ({ ...prev, ...patch }));
  const resetPrefs = () => setPrefs(DEFAULT_PREFS);

  const enrichedModels = useMemo(
    () => state.models.map((m) => ({ ...m, tags: deriveModelTags(m) })),
    [state.models],
  );

  const filteredModels = useMemo(() => {
    if (filter === "All") return enrichedModels.slice(0, 12);
    return enrichedModels.filter((m) => m.tags.includes(filter)).slice(0, 14);
  }, [enrichedModels, filter]);

  const activeEntry = enrichedModels.find(
    (m) => `${m.provider}::${m.id}` === state.selectedModel,
  );

  const selectModel = (value) => {
    window.dispatchEvent(new CustomEvent("studio:v1:select-model", { detail: { value } }));
  };

  const selectPersona = (id) => {
    window.dispatchEvent(new CustomEvent("studio:v1:set-persona", { detail: { persona: id } }));
  };

  const openCustomizer = () => {
    setCustomizerOpen(true);
  };

  const scanOllama = () => {
    window.dispatchEvent(new CustomEvent("studio:v1:scan-ollama"));
  };

  const currentTheme = THEME_PRESETS.find((t) => t.id === prefs.theme) || THEME_PRESETS[0];

  return html`
    <div className="studio-rail">
      <div className="studio-card studio-brand-card">
        <div className="studio-brand-row">
          <div className="studio-orb" aria-hidden="true"></div>
          <div>
            <div className="studio-title">Prism Deck</div>
            <div className="studio-sub">
              ${state.backendActive && state.authSignedIn
                ? `Zero-key · ${state.authName || "Signed in"}`
                : state.streaming
                  ? "Streaming live..."
                  : `${currentTheme.name} theme · ${state.models.length} models`}
            </div>
          </div>
          <button
            type="button"
            className="ghost-btn studio-customize-btn"
            onClick=${() => setCustomizerOpen(true)}
            title="Customize theme, colors, font & backdrop"
          >
            Theme
          </button>
        </div>
      </div>

      <div className="studio-card">
        <div className="studio-card-head">
          <span>Speed Telemetry</span>
          <span className="pill-live">${state.streaming ? "LIVE" : "TTFT"}</span>
        </div>
        <${Sparkline} samples=${state.telemetry} />
      </div>

      <div className="studio-card">
        <div className="studio-card-head">
          <span>Persona Mode</span>
          <span className="studio-muted">${PERSONAS.find((p) => p.id === state.persona)?.badge || "All-round"}</span>
        </div>
        <div className="persona-grid">
          ${PERSONAS.map(
            (p) => html`
              <button
                key=${p.id}
                type="button"
                className=${`persona-pill ${state.persona === p.id ? "active" : ""}`}
                onClick=${() => selectPersona(p.id)}
                title=${p.desc}
              >
                <span className="persona-name">${p.name}</span>
                <span className="persona-desc">${p.desc}</span>
              </button>
            `,
          )}
        </div>
      </div>

      <div className="studio-card studio-models-card">
        <div className="studio-card-head">
          <span>Model Spotlight</span>
          <button type="button" className="link-mini" onClick=${filter === "Local" ? scanOllama : openCustomizer}>
            ${filter === "Local" ? "Scan PC" : "Customize"}
          </button>
        </div>

        <div className="filter-row">
          ${FILTERS.map(
            (f) => html`
              <button
                key=${f}
                type="button"
                className=${`filter-pill ${filter === f ? "active" : ""}`}
                onClick=${() => setFilter(f)}
              >
                ${f}
              </button>
            `,
          )}
        </div>

        <div className="spotlight-list">
          ${filteredModels.length
            ? filteredModels.map((m) => {
                const val = `${m.provider}::${m.id}`;
                const isActive = val === state.selectedModel;
                const dotColor = PROVIDER_COLORS[m.provider] || "var(--accent)";
                return html`
                  <button
                    key=${val}
                    type="button"
                    className=${`spot-card ${isActive ? "active" : ""}`}
                    onClick=${() => selectModel(val)}
                  >
                    <span className="spot-dot" style=${{ background: dotColor }}></span>
                    <span className="spot-copy">
                      <span className="spot-name">${m.label}</span>
                      <span className="spot-meta">
                        ${m.providerLabel || m.provider}${m.tags.length ? ` · ${m.tags.slice(0, 2).join(" / ")}` : ""}
                      </span>
                    </span>
                  </button>
                `;
              })
            : html`<div className="spark-empty">No models match "${filter}".</div>`}
        </div>
      </div>

      ${activeEntry
        ? html`
            <div className="studio-foot">
              Active: <strong>${activeEntry.id}</strong>
            </div>
          `
        : null}
    </div>

    <${CustomizerDrawer}
      open=${customizerOpen}
      onClose=${() => setCustomizerOpen(false)}
      prefs=${prefs}
      onUpdate=${updatePrefs}
      onReset=${resetPrefs}
    />
  `;
}

const mountEl = document.querySelector("#studio-root");
if (mountEl) {
  createRoot(mountEl).render(html`<${StudioApp} />`);
}
