# RelayQuay Brand Assistant

## Start locally

Install Node.js 20 or newer. Copy `.env.example` to `.env` in this folder and replace `your_openai_api_key_here` with your OpenAI API key. The key stays on the server and must not be put in the HTML or JavaScript sent to the browser. Optionally change `OPENAI_MODEL` or `PORT` in `.env`.

From this folder in the VS Code terminal, run:

```powershell
npm install; if ($?) { npm start }
```

Open http://127.0.0.1:3000. The server listens on the local computer only. Selecting an image creates a local preview; it is sent to OpenAI only after **Run brand review** is clicked. The server handles the upload in memory. Reviews are AI-assisted and do not establish exact colour, font or clear-space measurements; check source artwork before production. The prepared sample and checklist also work by opening `index.html` directly, without the live review.

Run the automated, mocked API tests with `npm test`. They do not call OpenAI. The compact rules and their guide-page mappings are in `rules.js`.

