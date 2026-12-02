# Relay · Agentic Requirements Lab

Relay is a browser-only product prototype for moving from an incoming requirement to an approved specification and traceable delivery. **Orbit Product and all customer, repository, test, and delivery records in the demo are fictional.** The UI is in English; research and design notes are in Chinese.

## Try it

- **No server:** download `relay-offline.html`, then open the downloaded file in a current Chromium-based browser. Keep using the same file path and browser profile if you want to resume local work. Some browsers block storage on `file://`; if so, use the local server.
- **From source:** use Node.js 22+ and run `npm ci`, then `npm run dev`. Open `http://127.0.0.1:4173/`.
- **Build:** `npm run build` writes the static site and self-contained HTML to `dist/`. Run `npm run preview` to serve that output. There are no npm runtime or development dependencies.

## Suggested walkthrough

1. Open **Requirements → New requirement**. Enter a title, description, and an optional source. Try **Clarify with Demo Agent** and save your answers.
2. For a complex request, open its **Canvas**. Move nodes, edit a Business Process, connect two nodes, or ask Demo Agent to add a rule. The pinned **Team access canvas** contains a live invite form.
3. In **Prototype**, switch between Standalone, Design system, and the simulated Repo sandbox. Try valid and invalid input, save a version, then open **Showcase** and leave a review note.
4. Generate a **Living Spec**, edit the draft, send it to review, inspect the Diff, and explicitly approve and publish. A Quick requirement can start here without a canvas.
5. In **Delivery**, choose an approved revision and start a simulated trace. Inspect the linked tasks, PR, commit, test results, and fixtures. Open its interactive Showcase. Refresh in the same browser to see saved artifacts.
6. Open **Interaction modes** in the sidebar to compare List-first, Canvas-first, and Agent-first. They share the same data.

## Verification

- `npm test` checks domain rules including approval gates, spec drift, persistence, and source-link safety.
- For the real-browser regression, start `npm run preview`, then start a **dedicated disposable Chromium profile** with remote debugging enabled on port `9331`. Run `node scripts/browser-smoke.mjs`. It drives Chromium through its DevTools Protocol and resets only the demo origin in the dedicated test profile. Optional environment variables: `DEMO_URL`, `CDP_ORIGIN`, `SCREENSHOT_DIR`. No browser package is committed.
- [Test record](research/verification.md) · [Competitive research](research/competitive-analysis.md) · [Product decisions](research/product-design.md) · [Domain and architecture](research/architecture.md)

## GitHub Pages

`.github/workflows/ci.yml` runs tests and the static build. `.github/workflows/pages.yml` publishes only when manually dispatched. Once an owner and visibility are confirmed and the repository is pushed, set **Settings → Pages → Source → GitHub Actions** and run **Deploy Demo to GitHub Pages**. All built paths are relative and the router uses `#` fragments, so a project subpath and deep links work without a SPA redirect or Vite base configuration. The workflow is prepared; this checkout does not imply that a remote repository or public site exists.

## Boundaries

No backend, auth, multi-user sync, model API, Figma/Storybook connection, repository access, or real delivery jobs. The local component registry and tokens render actual controls. Prototype generation is template-based. A browser storage record is not a security audit or formal approval signature, and simulated evidence is not production verification.
