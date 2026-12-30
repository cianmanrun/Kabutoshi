# Server deployment

Use a dedicated always-on host with Node 24, Caddy and a persistent disk. Point an owned DNS hostname directly at it. Do not use a temporary tunnel for permanent coin metadata. Permit inbound TCP 80 and 443 for the website. The lightweight relay needs outbound DNS, HTTPS and Bitcoin P2P TCP 8333. Only the proxy is published. Use a dedicated Solana RPC for production.

Run exactly one Node process under an unprivileged account. Only var should be writable. Copy .env.example to .env, restrict it to the operator and set PUBLIC_ORIGIN to the full HTTPS origin without a trailing slash. Set TRUST_PROXY=true only behind this direct proxy. Leave BIND=127.0.0.1, PORT=43991, ISOLATED_REGTEST=0 and LAUNCH_ENABLED=false. Set BITCOIN_MODE=light. Configure only authorized inference providers. Leave HOUSE_BTC empty for personal mode or verify your public Bitcoin payout address independently.

Run npm start under the host process supervisor. In deploy/Caddyfile replace {$SITE_HOST} with the bare hostname, validate with caddy validate and install the site in Caddy. Check TLS, /api/config, /api/tip and /api/swarms. Validate the payout address, wallet cancellation and provider selection. Test reboot recovery. Verify backups before enabling launch. For a cold backup stop the app, copy the entire var directory including any WAL files and restart. Do a restore drill with launch disabled. Never run two writers or delete var during updates.

When ready, set LAUNCH_ENABLED=true and restart the service. Verify open and relay separately. A real launch requires a user signature and fees. Test with a consenting operator before public promotion. To pause new launches reset the flag and restart. Keep the same domain and database for all future versions.

## Local Windows sessions

Use deploy\start-local.cmd with the runtime folder as its argument. It expects kabutoshi.env inside that folder. Use HTTP loopback and leave launch disabled. It runs in the foreground until stopped. To pair it with the optional Qwen installation, run this command from the runtime folder in a separate terminal before starting the app.

    inference\llama-server.exe -m qwen.gguf --host 127.0.0.1 --port 43996 -c 2048 -t 3 -np 1 --alias Qwen2.5-0.5B-Instruct --no-webui

No Bitcoin wallet, seed or signing key is needed by this service.
