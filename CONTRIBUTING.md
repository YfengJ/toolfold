# Contribute to ToolFold

A useful contribution starts with a repeatable task. Describe who needs it, a small fictional input, the desired output and a tricky case. [Propose a tool](https://github.com/YfengJ/toolfold/issues/new?template=recipe.yml) or submit a focused pull request.

## Work locally

Use Node.js 22.13 or later and npm.

```sh
npm ci
npm run build
npm test
npx playwright install chromium firefox webkit
npm run verify
```

Open `dist/index.html` directly or use `node dist/toolfold.mjs --help`. Rebuild after changes. The full verification also creates release packages, checks documentation examples, exercises two MCP client SDKs, runs an end-to-end synthetic translation demo, opens apps offline in three browser engines and audits English and Chinese layouts. On Linux, Playwright may require its OS dependencies.

After a build, `npm run starter` checks the translation round trip and creates the bilingual walkthrough, ZIP and independent checksums in `dist/start/`. Run `npm run test:starter` with the Playwright browsers installed to exercise the extracted kit offline. The kit is a companion to the versioned release files and has its own manifest.

## Add a portable tool

1. Read [the contract](docs/authoring.md) and start from `node dist/toolfold.mjs init`.
2. Save `examples/<id>.tool.js` and include English and Chinese labels for the studio. Keep the first input convenient for file and pipe use.
3. Add a fictional example and independent tests for normal, boundary and invalid inputs. Show the smallest useful case. Never commit customer data, private logs or credentials.
4. Add the library entry in `src/web/common.tsx` and cover it in `scripts/layout.mjs`. Rebuild and run the test suite.
5. Show the same result in the browser and CLI. If the tool has a review step, check a stale merge and a handoff to a second offline session.

Keep the runtime free of telemetry and avoid network or model dependencies for tool execution. Format with `npm run format`. Generated files under `dist/` and local checks under `output/` stay out of git.

## Where to look

| Path | Responsibility |
| --- | --- |
| `src/core/contract.ts` | Metadata, inputs, rendering and limits |
| `src/core/engine.ts` | QuickJS evaluation, assertions and example checks |
| `src/core/package.ts`, `src/core/skill.ts` | Single HTML and skill exports |
| `src/web/` | Studio, review editor and worker bridge |
| `src/cli/` | Shared file handling, runner, skill entry and MCP server |
| `scripts/` | Bundle, release packaging, reproducible demo and end-to-end checks |
| `skills/toolfold/` | Authoring skill source |

For security reports read [SECURITY.md](SECURITY.md).
