# RelayQuay Brand Assistant

The checklist and prepared sample are available without a code. Live reviews require a server-side demo access code and send the chosen image to OpenAI only after the visitor clicks **Run brand review**. AI observations do not establish exact colour, font or clear-space measurements.

## Render settings

Create a **Web Service** from this repository, branch `main`, using the Node runtime. Use build command `npm ci` and start command `npm start`. In Render's Environment settings set:

- `HOSTED_MODE` = `render`
- `NODE_VERSION` = `22`
- `OPENAI_API_KEY` = your OpenAI API key
- `DEMO_ACCESS_CODE` = a long, randomly generated code shared only with demo participants
- `OPENAI_MODEL` = `gpt-5-mini` (optional; change if needed)

Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Do not commit secrets. The review endpoint accepts the configured same-origin HTTPS address and fails closed without an access code. Limits are shared per server instance: 5 failed attempts or 20 review attempts per 15 minutes. They reset on restart and do not coordinate across instances, so this is suitable for a small demo rather than production-grade access control.

## Local development

Install Node.js 20 or newer, copy `.env.example` to `.env`, and set both secrets there. Run `npm ci` then `npm start`, and open http://127.0.0.1:3000. The checklist and prepared sample also work by opening `index.html` directly. `npm test` runs mocked tests without calling OpenAI. GitHub Actions runs `npm ci` and `npm test` on pushes and pull requests.

