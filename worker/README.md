# Zero-Key AI Backend Proxy (Cloudflare Worker — Free Tier)

This Worker lets signed-in users on `https://games-1819.web.app` chat with **Gemini, Cloudflare Workers AI (Meta Llama 3.3 70B & DeepSeek R1 Distill Qwen 32B), OpenRouter free models (GLM, Gemma 4, Nemotron), Groq (Llama, Qwen 3.8, GPT-OSS), Cohere, and Ollama Cloud** without entering any API keys in the browser.

## 1. Enable Google Sign-In in Firebase Console
1. Open https://console.firebase.google.com/project/games-1819/authentication/providers
2. Enable **Google** sign-in and save.
3. Under **Settings → Authorized domains**, confirm `games-1819.web.app` is listed (it is by default).

## 2. Deploy the Cloudflare Worker (Free, No Credit Card)
```powershell
cd worker
npx wrangler login
npx wrangler deploy
```
Copy the printed URL (e.g. `https://games-1819-ai-proxy.<your-subdomain>.workers.dev`).

Cloudflare Workers AI (`env.AI` — **10,000 Neurons/day free**) works immediately with **no extra API key**!

## 3. Add Your Free Provider Keys Once as Worker Secrets
Only add the providers you want enabled:
```powershell
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put COHERE_API_KEY
npx wrangler secret put OLLAMA_API_KEY
```
*(Rotate the old Gemini key that was previously in `public/chat.js` and remove it from the frontend once the Worker is live.)*

## 4. Connect the Website to Your Worker
Paste your Worker URL into `DEFAULT_BACKEND_URL` in `public/chat.js` (or into the **Backend URL** box in the website's **Keys** modal) and run:
```powershell
firebase deploy --only hosting
```

## Verify
Open `https://games-1819-ai-proxy.<your-subdomain>.workers.dev/health` — it returns which providers are active (no secrets exposed).
