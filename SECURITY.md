# Trust and data handling

## Report a problem privately

Use [GitHub private vulnerability reporting](https://github.com/YfengJ/toolfold/security/advisories/new) for security issues. Include the ToolFold version, operating system, browser or Node.js version, expected behavior and a minimal example using fictional data. If the form is unavailable, open a public issue asking for a private contact. Leave sensitive details out of the issue.

## Choose trusted files

- HTML is executable web content. Open only files you trust. An arbitrary file can look like ToolFold and contain unrelated scripts. If you only need to inspect a tool, use a trusted copy of `node toolfold.mjs source file.html` to print the embedded source.
- The runner extracts a versioned data record from ToolFold HTML. The SHA-256 field detects accidental changes to the embedded source. Verifying authorship and the rest of the HTML requires independent checks. Compare download hashes with a trusted release.
- An agent skill includes executable Node.js code and instructions for an AI client. Review the entire directory before installation. Treat tool names, descriptions, test reports, files and results from other people as untrusted content.
- The output may itself be code, a document or a data file. Inspect it before opening, executing, committing or publishing it. Passing the included tests only checks the included examples and assertions.

## Execution model

The tool definition and run function execute inside [QuickJS compiled to WebAssembly](https://github.com/justjake/quickjs-emscripten). ToolFold creates a fresh interpreter context per evaluation, serializes inputs and outputs, and supplies no host callbacks for filesystem access, dynamic imports or network requests. The browser uses a dedicated worker. An exported skill and the CLI use Node.js for handling files outside the interpreter.

The browser app uses a content security policy with a [connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src) restriction and bundled assets. It starts no API server. Opening external links, downloading additional components or visiting the hosted studio requires a network connection.

Resource limits mitigate runaway work. Hostile code and runtime defects can still exceed these limits. Avoid running untrusted tools with privileged accounts. Use an independently isolated environment for code from unfamiliar sources. Never execute `.tool.js` files directly in a shell, browser console or Node.js.

## What leaves your device

The studio keeps open documents, live inputs and outputs in tab memory. It does not send them to ToolFold or store them in a user account. The hosted page is served by GitHub Pages, which receives ordinary web requests. For fully offline use, keep a trusted copy of `toolfold.html`. Close the tab to clear the session and separately manage any clipboard, browser or downloaded copies.

The authoring prompt is copied manually. Adaptation and repair prompts include tool source and may include test failures. Your AI client can send context, inputs and outputs to its provider. Review what you share. MCP transports and model clients are separate from the browser app. Avoid passing sensitive data to a model. Prefer a direct local run or a file path when appropriate.

A toolbox has a checked manifest of tool IDs and sources. The browser runtime also includes ToolFold's standard examples. Only the selected tools are exposed by `mcp toolbox.html`. To expose a single tool, use `mcp "toolbox.html#tool-id"`. Review each selected source, including its metadata, before connecting a client.

Exported apps, toolboxes and skills intentionally contain the source, examples, defaults and tests. Keep them fictional. Live form values and batch files are excluded from tool exports. Result files, review files and batch reports can contain real data and file names. Inspect them before sending. Source checksums are public identifiers.

## Maintainers

Keep fixes on the latest release line. After runtime or packaging changes, run `npm run verify` and inspect the generated artifacts. Review updated dependencies, notices and the shipped content security policy. A release cannot update HTML files and skills that users have already downloaded. Rebuild and redistribute affected copies when needed.
