# Kabutoshi

[Open the public field guide](https://cianmanrun.github.io/Kabutoshi/) | [Market](https://cianmanrun.github.io/Kabutoshi/market.html) | [X](https://x.com/kabutoshisat)

![Hand-drawn swarm](preview.png)

Tap a six-legged beetle on the homepage to make it flutter its wings. Scroll through the five diagrams to inspect header bytes, pause the round display, pick a nonce tile, count a share prefix and compare block hash bytes with the encoded target. The choreography and round lights are illustrations. Selecting a tile only reads the recorded result. The separate local replay button requests computation.

## What runs where

GitHub Pages is an interactive preview. It reads Bitcoin headers from public explorers and renders historical examples separately. Visitors can inspect the protocol, calculate odds, connect or disconnect a Solana wallet, select a model and preview its shell. Pages cannot persist launches, accept mining work or issue coins. Keep it separate from the transaction service.

The Node service serves the same frontend with same-origin APIs. SQLite stores launch metadata, artwork, final receipts, share proofs and candidate blocks. Only confirmed entries in the verified directory generate public cards. No test fixtures or archives populate that directory. DEX Screener statistics use the most liquid indexed Solana pair per mint. Missing data stays unavailable. The directory reads batches of 100 using the last confirmed ID as a cursor and paginates 12 cards per page. The homepage defaults to estimated work and Market defaults to market cap. Both can search by mint, symbol or name and filter by scheduler.

Each creator selects Claude, GPT, Gemini, Qwen or Llama. Marks identify the chosen family. They do not assert that a cloud provider has been enabled. Illustrations use Claude, OpenAI, Gemini, Qwen and Meta marks from [Lobe Icons](https://github.com/lobehub/lobe-icons) 1.107.0, [MIT license](img/models/LICENSE.txt). Trademarks belong to their owners. No endorsement is implied.

## Run and test

Use Node 24 with built-in SQLite. No npm dependencies are needed for the service. The browser launch client is vendored in live/launch.js. Run npm start from the repository root and visit http://127.0.0.1:43991. The default configuration is closed to launch and mining. Copy .env.example to .env for local configuration. Do not commit credentials, RPC cookies or databases.

Run npm test. Optional REGTEST_DIR and BTC_CLI select an existing isolated, wallet-free Bitcoin Core regtest on port 29481. The test requires a fresh chain below height 149 and a current tip. It submits one regtest candidate and checks duplicate rejection. Set REGTEST_PEER_PORT to the isolated loopback node listener to also test P2P delivery and active-chain inclusion. Never point this test at a production data directory. Tests of Solana receipts use synthetic transaction fixtures. There is no claim of a successful paid launch.

The static preview build is python .github/pages.py _site in a fresh output directory. Keep the original archived trees out of production. Code changes on main publish Pages. To update the CA, repository writers increment revision in contract.json and set mint to an independently verified Solana mint or an empty string. Commit only that file. The workflow skips the page build. Foreground tabs check every 1.8 seconds while unset and 12 seconds while set. Propagation depends on network and caches.

## Self-hosting checklist

1. Use a dedicated HTTPS origin with a single Node instance behind a reverse proxy. Set PUBLIC_ORIGIN to the exact canonical origin with no trailing slash. Set TRUST_PROXY only if the proxy overwrites X-Real-IP and Node cannot be reached directly. Keep var/ on durable local storage. Back up all launch metadata and artwork with SQLite online backup. A hostname change can invalidate old metadata links.
2. Use BITCOIN_MODE=light for outbound P2P or BITCOIN_MODE=core for a synchronized Bitcoin Core mainnet node with networking enabled, BITCOIN_RPC and a private BITCOIN_COOKIE file readable only by the service account. Restrict RPC to localhost or a trusted private TLS bridge. A mining session needs a valid payout script and a usable block template. Set HOUSE_BTC to your Bitcoin mainnet public address to receive front-page rewards. If HOUSE_BTC is empty, users can opt into separate personal mining jobs. Personal payout addresses are public. Individual launches always bind their own address. The service does not sign Bitcoin transactions or need a wallet. Coinbase-only blocks forgo transaction fees. Do not promise any returns.
3. Use a reliable mainnet Solana RPC for finalized receipt lookups. The browser uses the public Solana RPC endpoint in the launch client. Configure an appropriate endpoint before high-volume use. The issuer signs in their own wallet. The server never stores issuer keys. Verify the current Pump create_v2 layout, fees, simulate path and wallet compatibility against a funded account before turning LAUNCH_ENABLED on. For finalization, the server checks the Pump program, mint, owner, signatures, name, symbol, creator and exact metadata URI. Failed launches must never appear as confirmed. POST /api/coins/{id} with the signature as sig to recheck a pending receipt from the same origin.
4. A local llama.cpp instance can serve a Qwen model at QWEN_URL=http://127.0.0.1:43996/v1/chat/completions with QWEN_MODEL matching its alias, without a vendor key. Each optional external provider needs its own exact model ID, endpoint URL and server-only key. Use an Anthropic Messages endpoint for Claude. Use compatible chat completion endpoints for the other families. Keep inference budgets at the provider. Requests are opt-in, limited to coarse load, current pace and CPU/GPU class and cached per profile for five minutes. No free-form visitor prompt reaches a provider. The manual ceiling and local predictors take priority.
5. Protect uploads and external services with request limits, capacity alerts, abuse monitoring and backups. Inspect /api/config and /api/tip before opening. Test denied wallet requests and a controlled launch before promotion. Never expose RPC credentials to the browser. Keep LAUNCH_ENABLED=false until reviewed. Stopping issuance does not disable verification of outstanding receipts.

## Lightweight relay

The Node process checks agreement between the mempool.space and Blockstream Esplora APIs, validates ten linked recent block headers and updates the target at retarget boundaries. It trusts the sources for chain selection. If they disagree, new work stops until agreement returns. Allow outbound HTTPS, DNS and TCP 8333. DNS seeds supply peer addresses. Only public IPv4 endpoints qualify. The availability probe tests a peer handshake. It is not a promise of propagation. On a winning header the relay advertises to groups of 16 peers, up to 48, and sends the full candidate only to requesting peers. A socket write records sent. Only a matching block hash at the same height on both sources becomes accepted. Check the chain again before relying on an older result.

Deploy a stable origin with the [server guide](deploy/README.md). The launch flag requires a working Solana mainnet connection and an executable Pump program, independently of Bitcoin. A failure on either network must never be presented as a success. The market waits for finalization.

## Availability

Node outages stop mining. Pending Bitcoin block submissions retry on the service. Acceptance means the node saw an active chain block at submission time, not irreversible settlement. Check the active chain again before reporting a reward. The share ledger estimates work, not exact hash counts or participant identities. Monitor storage and provider quotas. Historical examples do not carry new rewards.
