import { generateKalki } from "./kalki.js";

// Paste your deployed Cloudflare Worker URL here (e.g. "https://games-1819-ai-proxy.<subdomain>.workers.dev")
// so signed-in users unlock Workers AI, OpenRouter, Groq, Cohere, and Ollama Cloud with zero keys.
const DEFAULT_BACKEND_URL = "https://games-1819-ai-proxy.r8174212.workers.dev";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBkTqYCrqMPmStHgk9cuX_iHGU-2Y_rROg",
  authDomain: "games-1819.firebaseapp.com",
  projectId: "games-1819",
  storageBucket: "games-1819.firebasestorage.app",
  messagingSenderId: "372663728591",
  appId: "1:372663728591:web:fed0928e89964538f27aba",
};

const DEFAULT_MODEL_VALUE = "gemini::gemini-3.5-flash-lite";
const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const OLLAMA_LOCAL_URL = "http://localhost:11434";

const STORAGE_KEY = "gemini_chat_agent_v1";
const CATALOG_CACHE_KEY = "openrouter_free_catalog_v1";
const CATALOG_TTL_MS = 6 * 60 * 60 * 1000;

const MAX_SAVED_MESSAGES = 40;
const MAX_CONTEXT_TURNS = 12;
const MAX_STORAGE_BYTES = 180_000;

const MODES = {
  fast: {
    system: "You are a very fast, concise AI chat agent. Give direct, clear answers with minimal filler.",
    maxOutputTokens: 512,
    temperature: 0.5,
  },
  balanced: {
    system: "You are a concise, helpful AI chat agent. Use clean markdown when helpful.",
    maxOutputTokens: 1024,
    temperature: 0.7,
  },
  detailed: {
    system: "You are a thorough, helpful AI chat agent. Provide well-structured explanations with clear markdown.",
    maxOutputTokens: 2048,
    temperature: 0.7,
  },
};

const PERSONAS = {
  general: "",
  coder: "You are an expert senior software engineer. Prefer clean, complete, production-ready code with concise explanations.",
  debugger: "You are a methodical debugging specialist. Identify root causes first, list minimal fixes, and highlight edge cases.",
  writer: "You are a sharp, clear technical writer and editor. Keep prose vivid, concise, and well-structured.",
  teacher: "You are a patient teacher. Explain concepts with simple analogies, small concrete examples, and clear steps.",
};

const STATIC_GEMINI_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (fastest)", provider: "gemini" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite", provider: "gemini" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", provider: "gemini" },
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", provider: "gemini" },
  { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview", provider: "gemini" },
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen", provider: "gemini" },
  { id: "gemma-4", label: "Gemma 4 (open weights)", provider: "gemini" },
];

const STATIC_WORKERS_AI_MODELS = [
  { id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", label: "Meta Llama 3.3 70B FP8 (Workers AI)", provider: "workers_ai" },
  { id: "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b", label: "DeepSeek R1 Distill Qwen 32B (Workers AI)", provider: "workers_ai" },
];

const STATIC_GROQ_MODELS = [
  { id: "llama-3.3-70b-versatile", label: "Meta Llama 3.3 70B Versatile", provider: "groq" },
  { id: "llama-3.1-8b-instant", label: "Meta Llama 3.1 8B Instant", provider: "groq" },
  { id: "qwen/qwen3.8-27b", label: "Alibaba Qwen 3.8 27B (Chinese)", provider: "groq" },
  { id: "openai/gpt-oss-120b", label: "OpenAI GPT-OSS 120B", provider: "groq" },
  { id: "openai/gpt-oss-20b", label: "OpenAI GPT-OSS 20B (fastest)", provider: "groq" },
];

const STATIC_COHERE_MODELS = [
  { id: "command-a-plus-05-2026", label: "Cohere Command A+ (flagship)", provider: "cohere" },
  { id: "command-a-03-2025", label: "Cohere Command A", provider: "cohere" },
  { id: "command-a-reasoning-08-2025", label: "Cohere Command A Reasoning", provider: "cohere" },
  { id: "command-r-08-2024", label: "Cohere Command R", provider: "cohere" },
  { id: "command-r7b-12-2024", label: "Cohere Command R7B (fast)", provider: "cohere" },
];

const STATIC_OLLAMA_LOCAL_PRESETS = [
  { id: "deepseek-r1", label: "deepseek-r1 (local Ollama)", provider: "ollama_local" },
  { id: "llama3.3", label: "llama3.3 (local Ollama)", provider: "ollama_local" },
  { id: "qwen3", label: "qwen3 (local Ollama)", provider: "ollama_local" },
  { id: "gemma4", label: "gemma4 (local Ollama)", provider: "ollama_local" },
];

const STATIC_OLLAMA_CLOUD_MODELS = [
  { id: "deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash (Ollama Cloud)", provider: "ollama_cloud" },
  { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro (Ollama Cloud)", provider: "ollama_cloud" },
  { id: "glm-5.3", label: "Z.ai GLM 5.3 (Ollama Cloud)", provider: "ollama_cloud" },
  { id: "glm-5.3-flash", label: "Z.ai GLM 5.3 Flash (Ollama Cloud)", provider: "ollama_cloud" },
  { id: "kimi-k3", label: "Moonshot Kimi K3 (Ollama Cloud)", provider: "ollama_cloud" },
  { id: "qwen3-coder", label: "Alibaba Qwen3-Coder (Ollama Cloud)", provider: "ollama_cloud" },
];

const STATIC_KALKI_MODELS = [
  {
    id: "kalki-tiny",
    label: "Kalki Tiny (Research prototype · from-scratch 26.8k parameters)",
    provider: "kalki",
  },
];

const OPENROUTER_ROUTER_MODELS = [
  { id: "openrouter/free", label: "OpenRouter Free Auto-Router", provider: "openrouter" },
];

const FALLBACK_OPENROUTER_FREE = [
  { id: "z-ai/glm-5.3:free", label: "Z.ai: GLM 5.3 (free)", provider: "openrouter" },
  { id: "~z-ai/glm-latest:free", label: "Z.ai: GLM Latest (free)", provider: "openrouter" },
  { id: "google/gemma-4-31b-it:free", label: "Google: Gemma 4 31B (free)", provider: "openrouter" },
  { id: "google/gemma-4-26b-a4b-it:free", label: "Google: Gemma 4 26B A4B (free)", provider: "openrouter" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "NVIDIA: Nemotron 3.5 Lightning (free)", provider: "openrouter" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "NVIDIA: Nemotron 3 Ultra (free)", provider: "openrouter" },
  { id: "nvidia/nemotron-3.5-super-vl:free", label: "NVIDIA: Nemotron 3.5 Super VL (free)", provider: "openrouter" },
  { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", label: "NVIDIA: Nemotron 3 Nano Omni (free)", provider: "openrouter" },
  { id: "prime-intellect/intellect-4:free", label: "Prime Intellect: INTELLECT-4 (free)", provider: "openrouter" },
  { id: "particle-ai/particle-1:free", label: "Particle AI: Particle-1 (free)", provider: "openrouter" },
  { id: "liquid/lfm-3-1.7b:free", label: "LiquidAI: LFM3-1.7B (free)", provider: "openrouter" },
  { id: "recursive/flint-v1.1:free", label: "Recursive: Flint 1.1 (free)", provider: "openrouter" },
  { id: "~recursive/flint-latest:free", label: "Recursive: Flint Latest (free)", provider: "openrouter" },
  { id: "scaledown/toolcall:free", label: "ScaleDown: Toolcall (free)", provider: "openrouter" },
];

const PROVIDER_LABELS = {
  gemini: "Gemini",
  workers_ai: "Workers AI",
  openrouter: "OpenRouter",
  groq: "Groq",
  cohere: "Cohere",
  ollama_local: "Ollama Local",
  ollama_cloud: "Ollama Cloud",
  kalki: "Kalki",
};

const form = document.querySelector("#chat-form");
const promptInput = document.querySelector("#prompt");
const messagesEl = document.querySelector("#messages");
const welcomeEl = document.querySelector("#welcome");
const chipsEl = document.querySelector("#chips");
const sendBtn = document.querySelector("#send");
const stopBtn = document.querySelector("#stop");
const clearBtn = document.querySelector("#clear-btn");
const exportBtn = document.querySelector("#export-btn");
const customizeBtn = document.querySelector("#customize-btn");
const modelSelect = document.querySelector("#model");
const modeSelect = document.querySelector("#mode");
const statusEl = document.querySelector("#status");
const statusTextEl = document.querySelector("#status-text");
const metricsEl = document.querySelector("#metrics");
const contextInfoEl = document.querySelector("#context-info");
const modelHintEl = document.querySelector("#model-hint");
const charCountEl = document.querySelector("#char-count");

const gateSignInBtn = document.querySelector("#gate-signin-btn");
const gateSignInLabel = document.querySelector("#gate-signin-label");
const gateErrorEl = document.querySelector("#gate-error");
const welcomeGreetingEl = document.querySelector("#welcome-greeting");
const workspaceEl = document.querySelector("#workspace");
const userChip = document.querySelector("#user-chip");
const userAvatar = document.querySelector("#user-avatar");
const userName = document.querySelector("#user-name");

let authReady = false;
let signingIn = false;

let history = [];
let activeController = null;
let activeRequestId = 0;
let openRouterFreeModels = [...FALLBACK_OPENROUTER_FREE];
let ollamaLocalModels = [...STATIC_OLLAMA_LOCAL_PRESETS];
let selectedModelValue = DEFAULT_MODEL_VALUE;

let currentUser = null;
let firebaseAuthModule = null;
let firebaseAuthInstance = null;
let backendProviders = null;
let activePersona = "general";
let telemetrySamples = [];

function getEffectiveBackendUrl() {
  return (DEFAULT_BACKEND_URL || "").replace(/\/+$/, "");
}

function modelKey(provider, id) {
  return `${provider}::${id}`;
}

function parseSelectedModel(value = modelSelect.value || selectedModelValue) {
  const sep = value.indexOf("::");
  if (sep === -1) return { provider: "gemini", id: "gemini-3.5-flash-lite" };
  return {
    provider: value.slice(0, sep),
    id: value.slice(sep + 2),
  };
}

function getAllStudioModels() {
  const all = [
    ...STATIC_GEMINI_MODELS,
    ...STATIC_WORKERS_AI_MODELS,
    ...OPENROUTER_ROUTER_MODELS,
    ...openRouterFreeModels,
    ...STATIC_GROQ_MODELS,
    ...STATIC_COHERE_MODELS,
    ...ollamaLocalModels,
    ...STATIC_OLLAMA_CLOUD_MODELS,
    ...STATIC_KALKI_MODELS,
  ];
  return all.map((m) => ({
    ...m,
    providerLabel: PROVIDER_LABELS[m.provider] || m.provider,
  }));
}

function broadcastStudioState() {
  window.dispatchEvent(
    new CustomEvent("studio:v1:state", {
      detail: {
        models: getAllStudioModels(),
        selectedModel: selectedModelValue,
        persona: activePersona,
        telemetry: telemetrySamples,
        authSignedIn: Boolean(currentUser),
        authName: currentUser?.displayName?.split(" ")[0] || currentUser?.email || "",
        backendActive: Boolean(getEffectiveBackendUrl()),
        streaming: Boolean(activeController),
      },
    }),
  );
}

function getEffectiveSystemPrompt() {
  const mode = MODES[modeSelect.value] || MODES.balanced;
  const personaPrompt = PERSONAS[activePersona] || "";
  return personaPrompt ? `${personaPrompt}\n\n${mode.system}` : mode.system;
}

function isAudioOnlyOpenRouterModel(model) {
  const id = (model.id || "").toLowerCase();
  return id.includes("lyria") || id.includes("tts") || id.includes("whisper");
}

function formatContextTag(ctx) {
  if (!ctx || typeof ctx !== "number") return "";
  if (ctx >= 1_000_000) {
    const val = ctx / 1_048_576 >= 0.95 ? Math.round(ctx / 1_048_576) : (ctx / 1_000_000).toFixed(1);
    return ` · ${val}M ctx`;
  }
  if (ctx >= 1000) return ` · ${Math.round(ctx / 1000)}k ctx`;
  return "";
}

function populateModelSelect() {
  const previous = selectedModelValue || modelSelect.value || DEFAULT_MODEL_VALUE;
  const groups = [
    { label: "Google Gemini (Sign-in Required · Worker Proxy)", items: STATIC_GEMINI_MODELS },
    { label: "Cloudflare Workers AI (Free · Sign-in Backend)", items: STATIC_WORKERS_AI_MODELS },
    { label: "OpenRouter Auto-Router (Sign-in Backend)", items: OPENROUTER_ROUTER_MODELS },
    { label: `OpenRouter Free Catalog (${openRouterFreeModels.length} live · Sign-in Backend)`, items: openRouterFreeModels },
    { label: "Groq Ultra-Fast (Meta Llama · Qwen 3.8 · GPT-OSS)", items: STATIC_GROQ_MODELS },
    { label: "Cohere (Command A+ · Command R)", items: STATIC_COHERE_MODELS },
    { label: `Ollama Local (100% Free on Your PC · ${ollamaLocalModels.length} models)`, items: ollamaLocalModels },
    { label: "Ollama Cloud (DeepSeek V4.1 · GLM 5.3 · Kimi K3)", items: STATIC_OLLAMA_CLOUD_MODELS },
    { label: "Kalki (Research prototype · not yet website-connected)", items: STATIC_KALKI_MODELS },
  ];

  const fragment = document.createDocumentFragment();
  let matched = false;

  for (const group of groups) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = group.label;
    for (const item of group.items) {
      const option = document.createElement("option");
      const val = modelKey(item.provider, item.id);
      option.value = val;
      option.textContent = item.label;
      if (val === previous) matched = true;
      optgroup.append(option);
    }
    fragment.append(optgroup);
  }

  modelSelect.replaceChildren(fragment);
  selectedModelValue = matched ? previous : DEFAULT_MODEL_VALUE;
  modelSelect.value = selectedModelValue;
  updateModelHint();
  broadcastStudioState();
}

function canUseBackend(provider) {
  const url = getEffectiveBackendUrl();
  if (!url || !currentUser || provider === "kalki") return false;
  if (backendProviders && backendProviders[provider] === false) return false;
  return true;
}

function updateModelHint() {
  const { provider, id } = parseSelectedModel();
  if (provider === "ollama_local") {
    modelHintEl.textContent = `${id} · local PC (no sign-in needed)`;
  } else if (provider === "kalki") {
    modelHintEl.textContent = "research checkpoint · runs locally in this browser";
  } else if (canUseBackend(provider)) {
    modelHintEl.textContent = `${id} · zero-key backend`;
  } else if (provider === "gemini") {
    modelHintEl.textContent = currentUser ? `${id} · worker proxy required` : `${id} · sign in with Google`;
  } else if (!currentUser) {
    modelHintEl.textContent = `${id} · sign in with Google`;
  } else if (!getEffectiveBackendUrl()) {
    modelHintEl.textContent = `${id} · deploy worker/ backend to enable`;
  } else {
    modelHintEl.textContent = `${id} · unavailable on backend`;
  }
}

function setAuthScreen(state) {
  document.documentElement.dataset.authState = state;
  if (workspaceEl) {
    workspaceEl.setAttribute("aria-hidden", state === "signed-in" ? "false" : "true");
  }
  document.title =
    state === "signed-in" ? "Prism Deck · AI Command Deck" : "Prism Deck · Sign in";
}

function showAuthNote(message) {
  if (!gateErrorEl) return;
  if (!message) {
    gateErrorEl.textContent = "";
    gateErrorEl.classList.add("hidden");
    return;
  }
  gateErrorEl.textContent = message;
  gateErrorEl.classList.remove("hidden");
}

function setSignInBusy(busy) {
  signingIn = busy;
  if (gateSignInBtn) gateSignInBtn.disabled = busy;
  if (gateSignInLabel) gateSignInLabel.textContent = busy ? "Signing in…" : "Continue with Google";
}

async function initFirebaseAuth() {
  setAuthScreen("loading");
  try {
    const [appMod, authMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js"),
    ]);
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
    firebaseAuthModule = authMod;
    firebaseAuthInstance = authMod.getAuth(app);

    // Persist sign-in so users only sign in once per browser.
    await authMod.setPersistence(firebaseAuthInstance, authMod.browserLocalPersistence).catch(() => {});

    // Complete redirect sign-in if popup was blocked previously.
    authMod.getRedirectResult(firebaseAuthInstance).catch((err) => {
      if (err && err.code) handleAuthError(err);
    });

    authMod.onAuthStateChanged(firebaseAuthInstance, (user) => {
      authReady = true;
      currentUser = user || null;
      setSignInBusy(false);

      if (currentUser) {
        const firstName = currentUser.displayName?.split(" ")[0] || "";
        userName.textContent = firstName || currentUser.email || "Signed in";
        if (welcomeGreetingEl) {
          welcomeGreetingEl.textContent = firstName
            ? `Hello, ${firstName}. What would you like to build today?`
            : "What would you like to build today?";
        }
        if (currentUser.photoURL) {
          userAvatar.src = currentUser.photoURL;
          userAvatar.classList.remove("hidden");
        } else {
          userAvatar.classList.add("hidden");
        }
        showAuthNote("");
        loadState();
        populateModelSelect();
        renderAllMessages();
        setAuthScreen("signed-in");
        checkBackendHealth();
      } else {
        setAuthScreen("signed-out");
      }
      updateModelHint();
      broadcastStudioState();
    });
  } catch {
    authReady = true;
    setAuthScreen("signed-out");
    showAuthNote("Unable to load Google sign-in right now. Check your connection and refresh.");
  }
}

function handleAuthError(err) {
  setSignInBusy(false);
  if (err.code === "auth/configuration-not-found" || err.code === "auth/operation-not-allowed") {
    showAuthNote(
      "Google sign-in isn’t available yet. Enable the Google provider in Firebase Authentication, then try again.",
    );
  } else if (err.code === "auth/unauthorized-domain") {
    showAuthNote("This domain isn’t authorized for Google sign-in yet. Add it in Firebase Authentication settings.");
  } else if (err.code === "auth/network-request-failed") {
    showAuthNote("Network error while signing in. Please check your connection and try again.");
  } else if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
    showAuthNote("Sign-in didn’t complete. Please try again.");
  }
}

async function handleSignIn() {
  if (signingIn) return;
  if (!firebaseAuthModule || !firebaseAuthInstance) {
    showAuthNote("Google sign-in is still loading. Please wait a second and try again.");
    return;
  }
  showAuthNote("");
  setSignInBusy(true);
  const provider = new firebaseAuthModule.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    await firebaseAuthModule.signInWithPopup(firebaseAuthInstance, provider);
    setStatus("ready", "Signed in");
  } catch (err) {
    if (err.code === "auth/popup-blocked") {
      try {
        await firebaseAuthModule.signInWithRedirect(firebaseAuthInstance, provider);
      } catch (redirErr) {
        handleAuthError(redirErr);
      }
      return;
    }
    handleAuthError(err);
  }
}

async function handleSignOut() {
  stopStreaming();
  activeRequestId += 1;
  activeController = null;
  history = [];
  telemetrySamples = [];
  backendProviders = null;
  messagesEl.querySelectorAll(".message").forEach((node) => node.remove());
  updateMetrics(null, null);
  setBusy(false);
  setStatus("ready", "Ready");
  if (firebaseAuthModule && firebaseAuthInstance) {
    await firebaseAuthModule.signOut(firebaseAuthInstance);
  }
}

async function checkBackendHealth() {
  const backendUrl = getEffectiveBackendUrl();
  if (!backendUrl) {
    backendProviders = null;
    updateModelHint();
    return;
  }
  try {
    const resp = await fetch(`${backendUrl}/health`, { method: "GET" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    backendProviders = data.providers || null;
  } catch {
    backendProviders = null;
  }
  updateModelHint();
  broadcastStudioState();
}

async function scanLocalOllama() {
  setStatus("streaming", "Scanning local Ollama...");
  try {
    const resp = await fetch(`${OLLAMA_LOCAL_URL}/api/tags`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const models = (Array.isArray(data?.models) ? data.models : [])
      .filter((m) => m && typeof m.name === "string")
      .map((m) => ({
        id: m.name,
        label: `${m.name} (local Ollama)`,
        provider: "ollama_local",
      }));
    if (!models.length) {
      setStatus("error", "No local Ollama models found");
      return;
    }
    ollamaLocalModels = models;
    populateModelSelect();
    setStatus("ready", `Found ${models.length} local model(s)`);
  } catch {
    setStatus("error", "Start Ollama with OLLAMA_ORIGINS=*");
  }
}

async function syncOpenRouterFreeCatalog(force = false) {
  if (!force) {
    try {
      const cachedRaw = localStorage.getItem(CATALOG_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (
          cached &&
          Array.isArray(cached.models) &&
          cached.models.length > 0 &&
          Date.now() - (cached.updatedAt || 0) < CATALOG_TTL_MS
        ) {
          openRouterFreeModels = cached.models;
          populateModelSelect();
          return;
        }
      }
    } catch {
      // Fetch fresh on cache failure.
    }
  }

  try {
    const response = await fetch(OPENROUTER_MODELS_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const payload = await response.json();
    const list = Array.isArray(payload?.data) ? payload.data : [];

    const free = list
      .filter((m) => {
        if (!m || typeof m.id !== "string" || m.id === "openrouter/free") return false;
        if (isAudioOnlyOpenRouterModel(m)) return false;
        const p = Number(m.pricing?.prompt);
        const c = Number(m.pricing?.completion);
        return Number.isFinite(p) && Number.isFinite(c) && p === 0 && c === 0;
      })
      .map((m) => ({
        id: m.id,
        label: `${(m.name || m.id).replace(/\s*\(free\)\s*/i, "").trim()}${formatContextTag(m.context_length)}`,
        provider: "openrouter",
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    if (!free.length) return;
    openRouterFreeModels = free;
    populateModelSelect();
    try {
      localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ updatedAt: Date.now(), models: free }));
    } catch {
      // Ignore cache quota error.
    }
  } catch {
    // Keep fallback list silently.
  }
}

function setStatus(state, label) {
  statusEl.dataset.state = state;
  statusTextEl.textContent = label;
}

function formatMs(ms) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function updateMetrics(ttft, total) {
  if (ttft == null && total == null) {
    metricsEl.classList.add("hidden");
    metricsEl.textContent = "";
    return;
  }
  const parts = [];
  if (ttft != null) parts.push(`TTFT ${formatMs(ttft)}`);
  if (total != null) parts.push(`Total ${formatMs(total)}`);
  metricsEl.textContent = parts.join(" · ");
  metricsEl.classList.remove("hidden");
}

function updateUIState() {
  const hasMessages = history.length > 0;
  welcomeEl.classList.toggle("hidden", hasMessages);
  exportBtn.disabled = !hasMessages;
  const contextCount = Math.min(history.length, MAX_CONTEXT_TURNS);
  contextInfoEl.textContent = `${contextCount}/${MAX_CONTEXT_TURNS} context turns`;
  refreshRegenerateButtons();
}

function autoResize() {
  promptInput.style.height = "auto";
  promptInput.style.height = `${Math.min(promptInput.scrollHeight, 160)}px`;
  charCountEl.textContent = `${promptInput.value.length} chars`;
}

function isNearBottom() {
  return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 100;
}

function scrollToBottom(force = false) {
  if (force || isNearBottom()) {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }
}

function saveState() {
  try {
    let trimmed = history.slice(-MAX_SAVED_MESSAGES).map((m) => ({
      role: m.role,
      roleLabel: m.roleLabel || "",
      text: m.text,
      meta: m.meta || "",
      error: Boolean(m.error),
    }));
    let payload = JSON.stringify({
      version: 2,
      mode: modeSelect.value,
      model: selectedModelValue,
      messages: trimmed,
    });
    while (new Blob([payload]).size > MAX_STORAGE_BYTES && trimmed.length > 2) {
      trimmed = trimmed.slice(2);
      payload = JSON.stringify({
        version: 2,
        mode: modeSelect.value,
        model: selectedModelValue,
        messages: trimmed,
      });
    }
    localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    // Continue in memory if storage fails.
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.version !== 1 && parsed.version !== 2)) return;
    if (parsed.mode && MODES[parsed.mode]) modeSelect.value = parsed.mode;
    if (typeof parsed.model === "string" && parsed.model.includes("::")) {
      selectedModelValue = parsed.model;
    }
    if (Array.isArray(parsed.messages)) {
      history = parsed.messages
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")
        .slice(-MAX_SAVED_MESSAGES);
    }
  } catch {
    // Ignore corrupted storage entries.
  }
}

function sanitizeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.href;
  } catch {
    return null;
  }
  return null;
}

function appendInline(parent, text) {
  const pattern = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\(([^)\s]+)\))/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parent.append(text.slice(lastIndex, match.index));
    if (match[1]) {
      const code = document.createElement("code");
      code.textContent = match[1].slice(1, -1);
      parent.append(code);
    } else if (match[2]) {
      const strong = document.createElement("strong");
      strong.textContent = match[2].slice(2, -2);
      parent.append(strong);
    } else if (match[3]) {
      const em = document.createElement("em");
      em.textContent = match[3].slice(1, -1);
      parent.append(em);
    } else if (match[4]) {
      const label = match[4].slice(1, match[4].indexOf("]("));
      const safeHref = sanitizeUrl(match[5]);
      if (safeHref) {
        const link = document.createElement("a");
        link.href = safeHref;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = label;
        parent.append(link);
      } else {
        parent.append(match[4]);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) parent.append(text.slice(lastIndex));
}

function createCodeBlock(lang, codeText) {
  const wrapper = document.createElement("div");
  wrapper.className = "code-block";

  const head = document.createElement("div");
  head.className = "code-head";
  const label = document.createElement("span");
  label.textContent = lang || "code";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "mini-btn";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", () => copyText(codeText, copyBtn));
  head.append(label, copyBtn);

  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = codeText;
  pre.append(code);

  wrapper.append(head, pre);
  return wrapper;
}

function renderSafeMarkdown(container, source) {
  const fragment = document.createDocumentFragment();
  const normalized = source.replace(/\r\n?/g, "\n");
  const parts = normalized.split(/```/);

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 2 === 1) {
      const newlineIdx = part.indexOf("\n");
      const lang = newlineIdx >= 0 ? part.slice(0, newlineIdx).trim().slice(0, 24) : "";
      const code = newlineIdx >= 0 ? part.slice(newlineIdx + 1) : part;
      fragment.append(createCodeBlock(lang, code.replace(/\n$/, "")));
      continue;
    }

    const lines = part.split("\n");
    let listEl = null;
    let listType = "";

    const flushList = () => {
      if (listEl) {
        fragment.append(listEl);
        listEl = null;
        listType = "";
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim()) {
        flushList();
        continue;
      }
      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        flushList();
        const tag = headingMatch[1].length === 1 ? "h2" : headingMatch[1].length === 2 ? "h3" : "h4";
        const heading = document.createElement(tag);
        appendInline(heading, headingMatch[2]);
        fragment.append(heading);
        continue;
      }
      const quoteMatch = line.match(/^>\s?(.*)$/);
      if (quoteMatch) {
        flushList();
        const quote = document.createElement("blockquote");
        appendInline(quote, quoteMatch[1]);
        fragment.append(quote);
        continue;
      }
      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== "ul") {
          flushList();
          listEl = document.createElement("ul");
          listType = "ul";
        }
        const li = document.createElement("li");
        appendInline(li, ulMatch[1]);
        listEl.append(li);
        continue;
      }
      const olMatch = line.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listType !== "ol") {
          flushList();
          listEl = document.createElement("ol");
          listType = "ol";
        }
        const li = document.createElement("li");
        appendInline(li, olMatch[1]);
        listEl.append(li);
        continue;
      }
      flushList();
      const p = document.createElement("p");
      appendInline(p, line);
      fragment.append(p);
    }
    flushList();
  }

  container.replaceChildren(fragment);
}

async function copyText(text, button) {
  const original = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied!";
  } catch {
    button.textContent = "Failed";
  }
  setTimeout(() => {
    button.textContent = original;
  }, 1200);
}

function createMessageElement(entry) {
  const item = document.createElement("article");
  item.className = `message ${entry.role}${entry.error ? " error" : ""}`;

  const head = document.createElement("div");
  head.className = "message-head";
  const roleEl = document.createElement("span");
  roleEl.className = "message-role";
  roleEl.textContent = entry.role === "user" ? "You" : (entry.roleLabel || "Assistant");
  const metaEl = document.createElement("span");
  metaEl.className = "message-meta";
  metaEl.textContent = entry.meta || "";
  head.append(roleEl, metaEl);

  const body = document.createElement("div");
  body.className = entry.role === "user" ? "message-body plain" : "message-body";
  if (entry.role === "user") {
    body.textContent = entry.text;
  } else if (entry.text) {
    renderSafeMarkdown(body, entry.text);
  }

  const actions = document.createElement("div");
  actions.className = "message-actions";
  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "mini-btn copy-msg-btn";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", () => copyText(entry.text, copyBtn));
  actions.append(copyBtn);

  item.append(head, body, actions);
  return { item, body, metaEl, actions };
}

function refreshRegenerateButtons() {
  messagesEl.querySelectorAll(".regen-btn").forEach((btn) => btn.remove());
  if (activeController || history.length < 2) return;
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  if (last.role !== "assistant" || prev.role !== "user") return;
  const nodes = messagesEl.querySelectorAll(".message.assistant");
  const actions = nodes[nodes.length - 1]?.querySelector(".message-actions");
  if (!actions) return;

  const regenBtn = document.createElement("button");
  regenBtn.type = "button";
  regenBtn.className = "mini-btn regen-btn";
  regenBtn.textContent = "Regenerate";
  regenBtn.addEventListener("click", regenerateLast);
  actions.append(regenBtn);
}

function renderAllMessages() {
  messagesEl.querySelectorAll(".message").forEach((node) => node.remove());
  for (const entry of history) messagesEl.append(createMessageElement(entry).item);
  updateUIState();
  scrollToBottom(true);
}

function getContextSlice(targetHistory) {
  let slice = targetHistory.filter((m) => !m.error && m.text.trim()).slice(-MAX_CONTEXT_TURNS);
  while (slice.length && slice[0].role !== "user") slice = slice.slice(1);
  return slice;
}

function extractGeminiText(payload) {
  return (
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("") || ""
  );
}

async function readSSE(response, signal, onData) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processBlock = (block) => {
    const dataLines = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
    }
    if (!dataLines.length) return;
    const raw = dataLines.join("\n").trim();
    if (!raw || raw === "[DONE]") return;
    onData(raw);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        processBlock(block);
      }
    }
    buffer += decoder.decode().replace(/\r\n?/g, "\n");
    if (buffer.trim()) processBlock(buffer);
  } finally {
    if (signal.aborted) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function parseErrorMessage(response, fallback) {
  try {
    const data = await response.json();
    return data.error?.message || data.message || fallback;
  } catch {
    return fallback;
  }
}

async function consumeProviderStream(provider, response, signal, onChunk, onThinking) {
  const label = PROVIDER_LABELS[provider] || provider;
  const contentType = response.headers.get("content-type") || "";
  if (!response.body || !contentType.includes("text/event-stream")) {
    const data = await response.json();
    const text =
      provider === "gemini"
        ? extractGeminiText(data)
        : provider === "cohere"
          ? data.message?.content?.map((c) => c.text || "").join("") || ""
          : provider === "workers_ai"
            ? data.response || data.choices?.[0]?.message?.content || ""
            : data.choices?.[0]?.message?.content || "";
    if (!text) throw new Error(`${label} returned no text.`);
    onChunk(text);
    return;
  }

  let gotText = false;
  await readSSE(response, signal, (raw) => {
    const payload = JSON.parse(raw);
    if (payload.error?.message) throw new Error(payload.error.message);

    if (provider === "gemini") {
      const piece = extractGeminiText(payload);
      if (piece) {
        gotText = true;
        onChunk(piece);
      }
    } else if (provider === "cohere") {
      const piece =
        payload.type === "content-delta"
          ? payload.delta?.message?.content?.text || ""
          : "";
      if (piece) {
        gotText = true;
        onChunk(piece);
      }
    } else if (provider === "workers_ai") {
      const piece =
        typeof payload.response === "string"
          ? payload.response
          : payload.choices?.[0]?.delta?.content || "";
      if (piece) {
        gotText = true;
        onChunk(piece);
      }
    } else {
      const delta = payload.choices?.[0]?.delta;
      const piece = typeof delta?.content === "string" ? delta.content : "";
      if (piece) {
        gotText = true;
        onChunk(piece);
      } else if (delta?.reasoning && !gotText && onThinking) {
        onThinking();
      }
    }
  });

  if (!gotText) {
    throw new Error(`${label} returned no text (try another model or increase mode length).`);
  }
}

async function streamViaBackend(provider, modelId, targetHistory, signal, onChunk, onThinking) {
  const backendUrl = getEffectiveBackendUrl();
  const idToken = await currentUser.getIdToken();
  const mode = MODES[modeSelect.value] || MODES.balanced;

  const response = await fetch(`${backendUrl}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      provider,
      model: modelId,
      system: getEffectiveSystemPrompt(),
      messages: getContextSlice(targetHistory).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.text,
      })),
      maxOutputTokens: mode.maxOutputTokens,
      temperature: mode.temperature,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, `Backend request failed (${response.status}).`));
  }

  async function searchWebViaBackend(query) {
    const backendUrl = getEffectiveBackendUrl();
    if (!backendUrl || !currentUser) throw new Error("Sign in and connect the backend before web search.");
    const idToken = await currentUser.getIdToken();
    const response = await fetch(`${backendUrl}/api/web-search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ query }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || `Web search failed (${response.status}).`);
    if (!data.answer) throw new Error("Web search returned no answer.");
    const sources = (data.sources || [])
      .map((source) => `- ${source.source}`)
      .join("\n");
    return `${data.answer}${sources ? `\n\nSources:\n${sources}` : ""}`;
  }
  await consumeProviderStream(provider, response, signal, onChunk, onThinking);
}

async function streamOllamaLocal(modelId, targetHistory, signal, onChunk, onThinking) {
  const mode = MODES[modeSelect.value] || MODES.balanced;
  const response = await fetch(`${OLLAMA_LOCAL_URL}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: "system", content: getEffectiveSystemPrompt() },
        ...getContextSlice(targetHistory).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.text,
        })),
      ],
      stream: true,
      max_tokens: mode.maxOutputTokens,
      temperature: mode.temperature,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, `Ollama Local error (${response.status}).`));
  }
  await consumeProviderStream("ollama_local", response, signal, onChunk, onThinking);
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  stopBtn.classList.toggle("hidden", !busy);
  modeSelect.disabled = busy;
  modelSelect.disabled = busy;
  refreshRegenerateButtons();
  broadcastStudioState();
}

async function runAssistantTurn(contextHistory) {
  const { provider, id: modelId } = parseSelectedModel();
  const providerLabel = PROVIDER_LABELS[provider] || provider;
  const rawText = contextHistory.at(-1)?.text || "";

  const requestId = ++activeRequestId;
  const controller = new AbortController();
  activeController = controller;
  setBusy(true);
  setStatus("streaming", `Streaming (${providerLabel})...`);
  updateMetrics(null, null);

  const entry = {
    role: "assistant",
    roleLabel: providerLabel,
    text: "",
    meta: `${modelId} · Connecting...`,
    error: false,
  };
  history.push(entry);
  const view = createMessageElement(entry);
  view.body.classList.add("streaming-cursor");
  messagesEl.append(view.item);
  updateUIState();
  scrollToBottom(true);

  const start = performance.now();
  let ttft = null;
  let rafPending = false;

  const schedulePaint = () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (requestId !== activeRequestId) return;
      renderSafeMarkdown(view.body, entry.text);
      if (ttft != null) view.metaEl.textContent = `${modelId} · TTFT ${formatMs(ttft)}`;
      scrollToBottom(false);
    });
  };

  const onChunk = (chunk) => {
    if (requestId !== activeRequestId) return;
    if (ttft == null) {
      ttft = performance.now() - start;
      updateMetrics(ttft, null);
    }
    entry.text += chunk;
    schedulePaint();
  };

  const onThinking = () => {
    if (requestId !== activeRequestId) return;
    view.metaEl.textContent = `${modelId} · Thinking...`;
  };

  try {
    if (provider === "kalki" && /^(?:\/web\b|search online\b)/i.test(rawText)) {
      const query = rawText.replace(/^(?:\/web\s+|search online(?: for)?\s+)/i, "").trim();
      const answer = await searchWebViaBackend(query);
      onChunk(answer);
    } else if (provider === "kalki") {
      await generateKalki(rawText, 80, onChunk);
    } else if (provider === "ollama_local") {
      await streamOllamaLocal(modelId, contextHistory, controller.signal, onChunk, onThinking);
    } else if (canUseBackend(provider)) {
      await streamViaBackend(provider, modelId, contextHistory, controller.signal, onChunk, onThinking);
    } else if (!currentUser) {
      throw new Error(`Please click "Sign in with Google" first to use ${providerLabel} (${modelId}).`);
    } else if (!getEffectiveBackendUrl()) {
      throw new Error(
        `No backend proxy is connected yet for ${providerLabel}. Deploy worker/ once (see worker/README.md) and set DEFAULT_BACKEND_URL — no API keys needed in the browser.`,
      );
    } else {
      throw new Error(`${providerLabel} is not enabled on the backend proxy yet.`);
    }

    if (requestId !== activeRequestId) return;
    const total = performance.now() - start;
    const measuredTtft = ttft ?? total;
    telemetrySamples = [
      ...telemetrySamples.slice(-11),
      { ts: Date.now(), provider, model: modelId, ttft: measuredTtft, total },
    ];
    entry.meta = `${modelId} · ${modeSelect.value} · TTFT ${formatMs(measuredTtft)} · ${formatMs(total)}`;
    view.metaEl.textContent = entry.meta;
    renderSafeMarkdown(view.body, entry.text);
    updateMetrics(measuredTtft, total);
    setStatus("ready", "Ready");
    broadcastStudioState();
  } catch (error) {
    if (requestId !== activeRequestId) return;
    const total = performance.now() - start;
    if (error.name === "AbortError") {
      entry.meta = `${modelId} · Stopped · ${formatMs(total)}`;
      if (!entry.text) entry.text = "(Generation stopped)";
      view.metaEl.textContent = entry.meta;
      renderSafeMarkdown(view.body, entry.text);
      updateMetrics(ttft, total);
      setStatus("stopped", "Stopped");
    } else {
      entry.error = true;
      entry.text = `Error: ${error.message}`;
      entry.meta = `${modelId} · Failed · ${formatMs(total)}`;
      view.item.classList.add("error");
      view.metaEl.textContent = entry.meta;
      view.body.textContent = entry.text;
      updateMetrics(null, total);
      setStatus("error", "Error");
    }
  } finally {
    view.body.classList.remove("streaming-cursor");
    if (requestId === activeRequestId) {
      activeController = null;
      setBusy(false);
      saveState();
      scrollToBottom(false);
    }
  }
}

async function sendMessage(rawText) {
  if (!currentUser) {
    setAuthScreen("signed-out");
    return;
  }
  const text = rawText.trim();
  if (!text || activeController) return;

  const userEntry = {
    role: "user",
    text,
    meta: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
  history.push(userEntry);
  messagesEl.append(createMessageElement(userEntry).item);
  updateUIState();
  saveState();
  scrollToBottom(true);

  promptInput.value = "";
  autoResize();
  await runAssistantTurn(history);
}

async function regenerateLast() {
  if (!currentUser || activeController || history.length < 2) return;
  if (history[history.length - 1].role !== "assistant") return;
  history.pop();
  const assistantNodes = messagesEl.querySelectorAll(".message.assistant");
  assistantNodes[assistantNodes.length - 1]?.remove();
  updateUIState();
  saveState();
  await runAssistantTurn(history);
}

function stopStreaming() {
  if (activeController) activeController.abort();
}

function clearChat() {
  stopStreaming();
  activeRequestId += 1;
  activeController = null;
  history = [];
  messagesEl.querySelectorAll(".message").forEach((node) => node.remove());
  updateMetrics(null, null);
  setBusy(false);
  setStatus("ready", "Ready");
  updateUIState();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
  promptInput.focus();
}

function exportChat() {
  if (!history.length) return;
  const md = history
    .map((m) => `### ${m.role === "user" ? "You" : (m.roleLabel || "Assistant")}${m.meta ? ` (${m.meta})` : ""}\n\n${m.text}`)
    .join("\n\n---\n\n");
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ai-chat-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(promptInput.value);
});

promptInput.addEventListener("input", autoResize);
promptInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if (event.key === "Escape" && activeController) {
    event.preventDefault();
    stopStreaming();
    return;
  }
  const active = document.activeElement;
  const isEditable =
    active &&
    (active.tagName === "SELECT" ||
      active.tagName === "TEXTAREA" ||
      active.tagName === "INPUT" ||
      active.isContentEditable);
  if (event.key === "/" && !isEditable && currentUser) {
    event.preventDefault();
    promptInput.focus();
  }
});

modelSelect.addEventListener("change", () => {
  selectedModelValue = modelSelect.value;
  updateModelHint();
  saveState();
  broadcastStudioState();
});

modeSelect.addEventListener("change", saveState);
stopBtn.addEventListener("click", stopStreaming);
clearBtn.addEventListener("click", clearChat);
exportBtn.addEventListener("click", exportChat);

gateSignInBtn?.addEventListener("click", handleSignIn);
userChip.addEventListener("click", handleSignOut);

customizeBtn?.addEventListener("click", () => {
  window.dispatchEvent(new CustomEvent("studio:v1:open-customizer"));
});

window.addEventListener("studio:v1:ready", broadcastStudioState);
window.addEventListener("studio:v1:scan-ollama", () => {
  if (currentUser) scanLocalOllama();
});
window.addEventListener("studio:v1:select-model", (event) => {
  const value = event.detail?.value;
  if (!currentUser || !value || activeController) return;
  selectedModelValue = value;
  modelSelect.value = value;
  updateModelHint();
  saveState();
  broadcastStudioState();
});
window.addEventListener("studio:v1:set-persona", (event) => {
  const p = event.detail?.persona;
  if (!currentUser || !p || !(p in PERSONAS)) return;
  activePersona = p;
  broadcastStudioState();
  setStatus("ready", `Persona: ${p}`);
  setTimeout(() => {
    if (!activeController) setStatus("ready", "Ready");
  }, 1200);
});

chipsEl.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip || activeController) return;
  sendMessage(chip.dataset.prompt || chip.textContent);
});

populateModelSelect();
autoResize();
initFirebaseAuth();
syncOpenRouterFreeCatalog(false);

// Lazy-load the React Prism Deck Studio UI so core chat stays fast even if CDN is slow.
import("./studio.js?v=12").catch(() => {});
