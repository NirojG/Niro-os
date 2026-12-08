# Niro_OS backend migration

The public PHP endpoints retain the original frontend contracts while moving all configured credentials outside the document root. This is a practical hardening pass, not an independent security audit.

## Endpoint contracts

| Endpoint | Request | Successful response |
| --- | --- | --- |
| `bridge.php` | JSON POST `{messages:[{role:"user" or "assistant",content:"text"}]}` | OpenAI-compatible `{choices:[{message:{role:"assistant",content:"text"}}]}` |
| `chat_api.php` | GET latest messages, or JSON POST `{message:"text"}` | GET array of `{sender,message,time,isMe}`; POST `{status:"..."}` |
| `heartbeat.php` | GET | Array of active pseudonymous guest names |

AI errors keep `error.message`; community/presence errors use a string `error`. The frontend must handle non-2xx responses and display messages as plain text with `textContent`. No endpoint returns provider or database diagnostics.

Community room messages are public and visible to other visitors. This is not encrypted peer-to-peer messaging. The existing last-50-message query does not delete older database messages. No retention deletion or moderation tool is added by this migration; public deployment should make this behaviour clear and use the site's existing moderation/operational process. Guest presence expires after 30 seconds. Session cookies are host-only, HttpOnly, SameSite Strict, and Secure over HTTPS.

## Private configuration

Copy `config/config.example.php` to `/home3/origamit/.niroos-private/config.php`, outside `/home3/origamit/niroos.nirojgautam.com.np/`. Populate it privately with the existing provider and database configuration and a random `rate_secret`. Ensure PHP can write the private `rate/` directory. Do not copy the original credential-bearing PHP files or logs into the new public source or commit them.

For local development set `NIRO_OS_CONFIG` to the absolute ignored `.local/niroos-config.php` path. Environment overrides are `NIRO_OS_GROQ_API_KEY`, `NIRO_OS_AI_MODEL`, and `NIRO_OS_DATABASE_HOST`, `NIRO_OS_DATABASE_USERNAME`, `NIRO_OS_DATABASE_PASSWORD`, `NIRO_OS_DATABASE_NAME`. The default provider is fixed to the existing Groq HTTPS API; no visitor-supplied endpoint or model is accepted. An optional private `ca_bundle` supports local runtimes without a system CA bundle. TLS verification remains enabled.

Set `community_enabled` to `false` in a local preview to stop before any database connection. The prepared ignored local configuration uses this setting; the separately prepared production configuration enables the existing public community service. Preparing configuration does not make an AI or database request.

### One-time migration on the hosting account

Before replacing the old public PHP files, run the new checkout's CLI-only migration with the explicit legacy document root:

```sh
php scripts/migrate-private-config.php /home3/origamit/niroos.nirojgautam.com.np
```

The script reads only `bridge.php`, `chat_api.php`, and `heartbeat.php` at that path. It extracts the existing simple literal assignments without `eval`, `include`, or `require`; checks that both database configurations agree; and writes `../.niroos-private/config.php` with a fresh rate secret, private directory mode 0700, and file mode 0600. It refuses to overwrite an existing target, rejects ambiguous/missing/expression-based configuration, makes no service requests, and prints no configured values. Run it from the separate new checkout before copying application files over the legacy deployment. If the private configuration already exists, preserve it and verify it through the separate operational checks rather than rerunning with an overwrite option.

PHP 7.4 syntax is retained for compatibility; deploy on a supported PHP release with cURL, mysqli and preferably mbstring. The database continues to use `global_chat(id,sender,message,timestamp)` and `live_visitors(username,last_seen)` with the existing username uniqueness constraint. No schema migration, account change or existing message deletion is performed. Database queries use bound parameters for visitor input and UTF-8/utf8mb4.

## AI capabilities and limits

The system instructions live on the server. Client-provided system/developer roles are rejected. Bounded user/assistant history is supported, with maximum request and message sizes, timeouts, output bounds, and private rate counters. Defaults allow 12 AI requests per minute and 60 per hour per hashed network address; public chat permits 12 messages per minute. Shared networks share these limits. Counters do not store prompts or raw addresses. They use file locks and fail closed if private storage is unavailable.

The assistant may propose only `OPEN_APP` or `CLOSE_APP` for a fixed list of workspace panels. The server removes unsupported action tags; the frontend must also validate the fixed list and report the actual result. Opening the video setup panel does not grant camera or microphone access. There are no server shell commands, hardware controls, arbitrary URLs, automatic data writes, external communications, reboot, notification, or browser-file access tools. Actual browser notes/tasks/files remain separate UI features.

Inspection of the old PHP found no server-side shell execution. The original frontend contained JavaScript `eval` for calculator input and fake machine statistics; those frontend behaviours are handled by the UI revamp. The new PHP code never executes submitted code or commands. Model output is still untrusted text, not executable application code.

## Verification

```powershell
$env:NIRO_OS_PHP = 'C:\absolute\path\to\php.exe'
node scripts/check.mjs
node scripts/check-migration.mjs
```

The isolated regression runner uses temporary fake configuration, starts a loopback PHP server, and checks method/origin/content-type validation, malformed and oversized input, role restrictions, missing-service errors, guest-cookie protections, pre-seeded rate limits, and allowed/blocked action tags. It never contacts a real AI provider or database. It scans public PHP for provider key patterns and dangerous server-execution calls. Actual AI replies and existing database tables still require a separately authorized deployment smoke check with real private configuration.

For deployment, privately back up the old public files; upload the new `niro-os/` application files and the private configuration to their separate destinations. Confirm the AI request, public chat read/post, presence expiry and browser action receipts on HTTPS. Keep existing application data and configuration recoverable. Restore the old public backup if the new endpoints do not pass the live smoke check; do not publish configured secrets while rolling back.
