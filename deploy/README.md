# Server deployment

Use a dedicated always-on host with Node 24, Caddy and a persistent disk. Point an owned DNS hostname directly at it. Do not use a temporary tunnel for permanent coin metadata. Permit inbound TCP 80 and 443 for the website. The lightweight relay needs outbound DNS, HTTPS and Bitcoin P2P TCP 8333. Only the proxy is published. Use a dedicated Solana RPC for production.

Run exactly one Node process under an unprivileged account. Only var should be writable. Copy .env.example to .env, restrict it to the operator and set PUBLIC_ORIGIN to the full HTTPS origin without a trailing slash. Set TRUST_PROXY=true only behind this direct proxy. Leave BIND=127.0.0.1, PORT=43991, ISOLATED_REGTEST=0 and LAUNCH_ENABLED=false. Set BITCOIN_MODE=light. Configure only authorized inference providers. Leave HOUSE_BTC empty for personal mode or verify your public Bitcoin payout address independently.

Run npm start under the host process supervisor. In deploy/Caddyfile replace {$SITE_HOST} with the bare hostname, validate with caddy validate and install the site in Caddy. Check TLS, /api/config, /api/tip and /api/swarms. Validate the payout address, wallet cancellation and provider selection. Test reboot recovery. Verify backups before enabling launch. For a cold backup stop the app, copy the entire var directory including any WAL files and restart. Do a restore drill with launch disabled. Never run two writers or delete var during updates.

When ready, set LAUNCH_ENABLED=true and restart the service. Verify open and relay separately. A real launch requires a user signature and fees. Test with a consenting operator before public promotion. To pause new launches reset the flag and restart. Keep the same domain and database for all future versions.

## Local Windows sessions

Use deploy\start-local.cmd with the runtime folder as its argument. It expects kabutoshi.env inside that folder. Use HTTP loopback and leave launch disabled. It runs in the foreground until stopped. To pair it with the optional Qwen installation, run this command from the runtime folder in a separate terminal before starting the app.

    inference\llama-server.exe -m qwen.gguf --host 127.0.0.1 --port 43996 -c 2048 -t 3 -np 1 --alias Qwen2.5-0.5B-Instruct --no-webui

No Bitcoin wallet, seed or signing key is needed by this service.

## Fresh Ubuntu 24.04 x86-64 with a public IP

As an alternative to the domain setup above, review deploy/ubuntu-ip.sh before running it on a new dedicated VPS. The script installs nginx, Node 24, a service restricted to the app data directory, a local CPU inference service and Certbot. It accepts the Let's Encrypt subscriber agreement for an IP certificate, without email registration. Inbound 80 and 443 are required, including for renewal. Do not use this path on a machine hosting other sites. Run as the administrator with the public IPv4 and a full reviewed Git commit ID as arguments.

    bash deploy/ubuntu-ip.sh PUBLIC_IPV4 COMMIT_SHA

Check systemctl status kabutoshi, kabutoshi-renew.timer and kabutoshi-qwen. Inspect the TLS expiry externally. The service is available independently of inference. A failed model download leaves the local predictor in place. Rerun the same script with a new reviewed revision to update. Preserve /opt/kabutoshi/var with all of its SQLite files. Do not move the IP or edit the public origin after issuing tokens unless permanent metadata routes have been preserved. By default creation remains disabled. Set up the final HTTPS domain before enabling paid launches. This installer never changes SSH credentials or signs transactions.

For a guest behind a provider address translation layer, pass the ED25519 public host key fingerprint as a third argument. Use only a fingerprint pinned to the service IP in the SSH client and enforce strict host key checking on the connection. The guest checks the host identity, and the ACME authority independently verifies routing to the public IP before the HTTPS proxy is installed.

## Attach a domain before the first launch

Set the DNS apex A record to the VPS IP and www CNAME to the apex. On the same dedicated Ubuntu server run the domain script with the hostname and previously pinned public ED25519 SHA256 fingerprint. The optional third argument is false by default. Use true to accept mainnet launch requests after confirming that you will maintain the metadata origin. The script refuses to migrate existing coin records, checks public HTTP reachability of both hosts and enables renewal for both certificates. It does not sign or send any transaction. Check the HTTPS API configuration from outside the VPS.

    bash deploy/ubuntu-domain.sh example.org SHA256:REPLACE_WITH_HOST_FINGERPRINT false
