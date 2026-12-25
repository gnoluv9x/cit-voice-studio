# Repository Guidelines

## Project Structure

- `apps/web_stream.py` serves the FastAPI backend. `apps/desktop_app.py` launches the desktop window.
- `src/vieneu/` contains the speech engine and voice presets. `src/vieneu_utils/` handles text normalization, pronunciation, and subtitles.
- `app-desktop/cit-voice-app/` contains the React and TypeScript frontend. Most studio features live in `src/features/tts/` within that directory.
- `assets/` holds branding and icons. `scripts/` and `packaging/` contain build scripts and installer resources.

## Build, Test, and Development Commands

Use Python 3.12 with uv and Node.js 20 or newer.

1. From the repository root, run `uv sync --group desktop --group dev` to install desktop and test dependencies.
2. In `app-desktop/cit-voice-app/`, run `npm ci` to install locked dependencies, then `npm run build` to compile the UI into `dist/`.
3. From the root, run `uv run python -m apps.desktop_app` to launch the app. The first launch downloads models.
4. For live UI updates, run `npm run dev` in the frontend directory alongside the backend. Vite listens on port 1420.

## Coding Style and Naming

Write comments, logs, and user-facing text in Vietnamese. Use English identifiers and API names.

Use four spaces and `snake_case` functions in Python. Use two spaces in TypeScript, PascalCase for React components (`TtsStudio.tsx`), and kebab-case for utilities (`ref-audio.ts`). Run `npm run fix` to apply Biome fixes through Ultracite.

## Testing Guidelines

Add or update tests for changed logic. Mock models so tests run offline. CI sets no minimum coverage percentage.

- Run `uv run pytest` from the root for `tests/test_*.py`.
- In the frontend directory, run `npm run check`, `npm run typecheck`, `npm test`, and `npm run build`. Register each new `tests/*.test.mjs` or `tests/*.test.cjs` file explicitly in the `package.json` test script for Node’s test runner.

## Runtime and Packaging Requirements

Keep CPU inference working without PyTorch. Import GPU dependencies inside functions. Preserve AI-generated metadata on every audio export via `apps/ai_label.py`. Document new outbound connections in `PRIVACY.md`.

Keep GPL libraries out of installers. List new bundled dependencies in `THIRD-PARTY-NOTICES.md`.

## Commits and Pull Requests

Use short English or Vietnamese commit subjects such as `fix(voices): prevent repeated phrases` or `docs: update setup steps`.

Open an issue before major changes or new features. Keep each PR focused. Explain what changed, why, and how you tested it manually and automatically. Link relevant issues with `Closes #123` and include screenshots for UI changes.
