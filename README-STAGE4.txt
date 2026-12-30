STAGE 4 — GEMINI CHART ANALYSIS

1. Cloudflare Worker: replace all contents of worker.js in the Cloudflare editor with the supplied worker.js. Confirm the Worker secret GEMINI_API_KEY exists as a Secret, then click Deploy.
2. Test the Worker URL in a browser. A GET request should return JSON saying the Worker is online.
3. Upload the updated index.html, manifest.webmanifest, sw.js and icon.svg from this folder to the root of your existing GitHub Pages repository, replacing the existing files. Do not upload the ZIP itself.
4. Open the GitHub Pages app, hard-refresh, select Chart analysis, upload HTF/ITF/LTF screenshots and click Analyse charts with AI.

SECURITY / LIMITATIONS
- The Gemini key stays in the Cloudflare Worker Secret and is not placed in the app.
- The Worker allows browser calls from https://kkyuvaraj.github.io. CORS is not authentication; the endpoint can still be called by non-browser clients. Monitor usage and rotate the key if exposed.
- Gemini output is an interpretation, not a guaranteed signal. Verify levels and risk independently.
- Each chart is limited to 7 MB in the app; use readable compressed screenshots.
