# Security policy

Report security issues through the repository's [private vulnerability reporting form](https://github.com/ARN023/taranoxa/security/advisories/new) when enabled. Include affected versions, impact and a minimal example that uses synthetic data. Keep credentials, private media and machine paths out of reports and public issues.

## Runtime and agent interfaces

Use a separate local user or container, new private directories and reviewed JSON. Run with minimal library, pack and operation grants. Only the operator should write into the projects and outputs. Do not expose this service through a tunnel, proxy or shared browser. The runtime and browser are not an isolation boundary for hostile content.

HTTP binds 127.0.0.1 on a dynamic port. Set TARANOXA_LOCAL_TOKEN to a new high-entropy random value per launch. Send Bearer authorization over local POST /v1 with application/json. Origin headers and unexpected hosts are refused. Stdio MCP trusts its parent process and has no separate bearer challenge. Restrict who can spawn and instruct it. Keep consumer sessions and provider credentials out of requests.

Both transports bound messages to 160 KiB. One active render per session, ten-minute cancellation timer and 64 tickets per session. Artifact reads require a completed ticket, check file identity and return at most 48 KiB per page. PNG picture responses are capped at 4 MiB. Identity checks cannot protect against a malicious local writer. CPU-heavy validation is synchronous. Apply OS process, memory and disk limits separately. Review any custom host primitives as trusted code.

The refine grant permits reading a cut, rendering up to 18 internal frames and writing a child revision. Grant diagnose alone for graph-only access. Use an external worker deadline for synchronous requests. Configure allowed operations in createSession. The example CLI grants all supported operations to its trusted caller.

## Workbench

Use the launcher in a trusted, single-user desktop session. The local GUI server is separate from the agent HTTP interface above. It listens on a random IPv4 loopback port. A launch secret travels in the URL fragment, is cleared from the address bar and is retained by the browser tab in session storage. Private requests require the local origin, host and per-launch bearer. The browser profile, launcher, OS account and local filesystem are trusted. Do not share the URL, screen captures showing local paths or project configuration. Close tabs and stop the service at the end of a session.

Only the explicit UI files, locally bundled player and starter thumbnails are public GET resources. Projects live under the operator's user home. Use a clean directory without links or other writers. The service accepts bounded pack/PNG uploads, validated JSON and a restricted set of operations. Download handles refer to registered files and expire on restart. HTML export contains executable code. Review it before opening or sharing. Treat packs, media, imported responses and browser files as untrusted. Validation is a data contract, not a security sandbox. Isolate unknown material at OS level and apply disk, memory and CPU limits. Do not run this app on a shared host.

The GUI runs one render at a time and allows up to four active or queued jobs, 64 jobs and 128 registered exports per session. It requests cancellation at ten minutes. Cancellation is cooperative. Synchronous work, browser teardown or child processes can take longer. Review disk usage regularly. The project cache target is 768 MiB. The UI may send a prompt to a configured chat endpoint only on explicit submission. Trust the endpoint, check costs and keep credentials outside the application. The Workbench MCP command uses a restricted read/analysis profile. Its launcher writes a temporary heartbeat alongside the project directory. Use dedicated trusted clients and limit other configured tools.
