# RelayQuay Brand Assistant

The checklist and prepared sample are available without a code. Live reviews require a server-side demo access code and send the chosen image to the configured AI provider only after the visitor clicks **Run brand review**. AI observations do not establish exact colour, font or clear-space measurements.

## Render settings

Create a **Web Service** from this repository, branch `main`, using the Node runtime. Use build command `npm ci` and start command `npm start`. In Render's Environment settings set:

- `HOSTED_MODE` = `render`
- `NODE_VERSION` = `22`
- `AI_PROVIDER` = `gemini`
- `GEMINI_API_KEY` = your Google AI Studio API key
- `GEMINI_MODEL` = `gemini-2.5-flash`
- `DEMO_ACCESS_CODE` = a long, randomly generated code shared only with demo participants

Gemini does not require an OpenAI key. To use OpenAI instead, set `AI_PROVIDER=openai` (the default), `OPENAI_API_KEY`, and optionally `OPENAI_MODEL`. Check your selected project's model limits and usage in [Google AI Studio](https://aistudio.google.com/rate-limit); quota is project-specific and free-tier availability can change. See [Google's pricing](https://ai.google.dev/gemini-api/docs/pricing).

Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Do not commit secrets. The review endpoint accepts the configured same-origin HTTPS address and fails closed without an access code. Limits are shared per server instance: 5 failed attempts or 20 review attempts per 15 minutes. They reset on restart and do not coordinate across instances, so this is suitable for a small demo rather than production-grade access control.

## Local development

Install Node.js 20 or newer, copy `.env.example` to `.env`, and configure the provider key and demo code. Run `npm ci` then `npm start`, and open http://127.0.0.1:3000. The checklist and prepared sample also work by opening `index.html` directly. `npm test` runs mocked tests without calling an AI provider. GitHub Actions runs `npm ci` and `npm test` on pushes and pull requests.

