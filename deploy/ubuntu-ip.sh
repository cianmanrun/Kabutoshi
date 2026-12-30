#!/usr/bin/env bash
# Run manually on the new Ubuntu 24.04 host. Requires a public IPv4 and pinned commit.
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO. Inspect the error before retrying." >&2' ERR
[[ $EUID == 0 && $(uname -m) == x86_64 ]] || { echo "Requires Ubuntu x86_64 administrator"; exit 1; }
source /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 ]]
host=$1
rev=$2
[[ $rev =~ ^[0-9a-f]{40}$ && $host =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]
# A NAT-backed guest may see only its provider-assigned private address.
# Bind the session to the public host key pinned for this IP by the SSH client.
pin=${3:-}
if [[ -n $pin ]]; then
  [[ $pin =~ ^SHA256:[A-Za-z0-9+/]{43}$ && -n ${SSH_CONNECTION:-} ]]
  key=$(ssh-keygen -l -E sha256 -f /etc/ssh/ssh_host_ed25519_key.pub | awk '{print $2}')
  [[ $key == "$pin" ]] || { echo "Server key mismatch"; exit 1; }
  echo "ED25519 host identity confirmed"
fi
if ! ip -4 -o addr show | awk '{print $4}' | cut -d/ -f1 | grep -Fx "$host" >/dev/null; then
  [[ -n $pin ]] || { echo "Guest IP differs. Require the independently pinned host fingerprint."; exit 1; }
  echo "Guest IP differs. Confirming public routing using ACME HTTP-01."
fi
base=/opt/kabutoshi
site=/etc/nginx/sites-enabled/kabutoshi
cert=/etc/letsencrypt/live/kabutoshi-ip
if [[ ! -f $base/initialized ]]; then
  [[ ! -e $base && ! -e $site && ! -e /etc/kabutoshi.env && ! -e /etc/systemd/system/kabutoshi.service ]] || { echo "Check existing installation"; exit 1; }
  if ss -Hln 'sport = :80 or sport = :443 or sport = :43991 or sport = :43996' | grep -q . ; then echo "Existing listener. No change."; exit 1; fi
  if id kabutoshi >/dev/null 2>&1; then echo "Account already in use"; exit 1; fi
  install -d -m 755 "$base"
  echo "$host" >"$base/initialized"
fi
[[ $(cat "$base/initialized") == "$host" ]]
exec 8>"$base/install.lock"
flock -n 8
export DEBIAN_FRONTEND=noninteractive
echo "Preparing Ubuntu packages"
apt-get -o DPkg::Lock::Timeout=120 -o Acquire::Retries=3 update -qq
apt-get -y -qq -o DPkg::Lock::Timeout=120 -o Acquire::Retries=3 install ca-certificates curl nginx python3-venv git xz-utils libgomp1 >/dev/null
id kabutoshi >/dev/null 2>&1 || useradd --system --user-group --home-dir /nonexistent --shell /usr/sbin/nologin kabutoshi
install -d -m 750 -o kabutoshi -g kabutoshi "$base/var"
install -d -m 755 "$base/releases" "$base/downloads" "$base/acme"
cd "$base/downloads"
checked(){
  local url=$1 name=$2 sha=$3
  if ! echo "$sha  $name" | sha256sum --check --status 2>/dev/null; then
    curl -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 12 --max-time 1500 --retry 2 "$url" -o "$name.part" || return 1
    echo "$sha  $name.part" | sha256sum -c - || return 1
    mv -f "$name.part" "$name"
  fi
}
echo "Installing verified Node runtime"
checked https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-x64.tar.xz node-v24.24.0.tar.xz e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
mkdir -p "$base/node24"
if [[ ! -x $base/node24/bin/node ]]; then tar -xJf node-v24.24.0.tar.xz -C "$base/node24" --strip-components=1; fi
release=$base/releases/$rev
if [[ ! -f "$release/.ready" ]]; then
  tmp=$(mktemp -d "$base/releases/build.XXXXXXXX")
  chmod 755 "$tmp"
  git -C "$tmp" init -q
  for attempt in 1 2 3; do
    git -c http.version=HTTP/1.1 -C "$tmp" fetch --quiet --no-tags --depth=1 https://github.com/cianmanrun/Kabutoshi.git "$rev" && break
    sleep 4
  done
  git -C "$tmp" checkout --quiet --detach FETCH_HEAD
  [[ $(git -C "$tmp" rev-parse HEAD) == "$rev" ]]
  ln -s "$base/var" "$tmp/var"
  (cd "$tmp";runuser -u kabutoshi -- "$base/node24/bin/node" --test tests/*.test.mjs)
  touch "$tmp/.ready"
  mv -T "$tmp" "$release"
fi
if [[ ! -f /etc/kabutoshi.env ]]; then
 install -m 600 /dev/null /etc/kabutoshi.env
 cat >/etc/kabutoshi.env <<ENV
PORT=43991
BIND=127.0.0.1
PUBLIC_ORIGIN=https://$host
LAUNCH_ENABLED=false
TRUST_PROXY=true
BITCOIN_MODE=light
HOUSE_MODEL=qwen
SOLANA_RPC=https://api.mainnet-beta.solana.com
ENV
fi
cat >/etc/systemd/system/kabutoshi.service <<UNIT
[Unit]
Description=Kabutoshi launch registry and Bitcoin relay
After=network-online.target
Wants=network-online.target
[Service]
User=kabutoshi
Group=kabutoshi
WorkingDirectory=$base/current
EnvironmentFile=/etc/kabutoshi.env
ExecStart=$base/node24/bin/node service/app.mjs
Restart=on-failure
RestartSec=6
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=$base/var
[Install]
WantedBy=multi-user.target
UNIT
old=$(readlink "$base/current" || true)
switch(){
  ln -sfn "$1" "$base/next"
  mv -Tf "$base/next" "$base/current"
  systemctl restart kabutoshi
}
systemctl daemon-reload
systemctl enable kabutoshi
switch "$release"
if ! curl --retry 5 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:43991/api/swarms -o /dev/null; then
  if [[ -n $old ]]; then switch "$old"; fi
  exit 1
fi
echo "Local service healthy. Configuring TLS."
if [[ ! -f $cert/fullchain.pem ]]; then
  cat >"$site" <<CONF
server {
 listen 80;
 server_name $host;
 location /.well-known/acme-challenge/ { root $base/acme; }
 location / { return 404; }
}
CONF
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx
  python3 -m venv "$base/certbot"
  "$base/certbot/bin/pip" install -q 'certbot==5.12.1'
  "$base/certbot/bin/certbot" certonly --non-interactive --webroot -w "$base/acme" --preferred-profile shortlived --ip-address "$host" --cert-name kabutoshi-ip --agree-tos --register-unsafely-without-email
fi
cat >"$site" <<CONF
limit_req_zone \$binary_remote_addr zone=kb_api:10m rate=12r/s;
server {
 listen 80;
 server_name $host;
 location /.well-known/acme-challenge/ { root $base/acme; }
 location / { return 301 https://$host\$request_uri; }
}
server {
 listen 443 ssl;
 server_name $host;
 ssl_certificate $cert/fullchain.pem;
 ssl_certificate_key $cert/privkey.pem;
 server_tokens off;
 client_max_body_size 2m;
 add_header Referrer-Policy same-origin always;
 location / {
  limit_req zone=kb_api burst=120 nodelay;
  limit_req_status 429;
  proxy_set_header X-Real-IP \$remote_addr;
  proxy_set_header Host \$host;
  proxy_pass http://127.0.0.1:43991;
 }
}
CONF
nginx -t
systemctl enable --now nginx
systemctl reload nginx
cat > /etc/systemd/system/kabutoshi-renew.service <<UNIT
[Unit]
Description=Renew the Kabutoshi IP certificate
[Service]
Type=oneshot
ExecStart=$base/certbot/bin/certbot renew --cert-name kabutoshi-ip --quiet --deploy-hook "systemctl reload nginx"
UNIT
cat >/etc/systemd/system/kabutoshi-renew.timer <<UNIT
[Unit]
Description=Check the short-lived certificate every six hours
[Timer]
OnCalendar=*-*-* 00,06,12,18:10:00
RandomizedDelaySec=300
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now kabutoshi-renew.timer
curl -fsS --retry 3 "https://$host/api/config"
echo
echo "HTTPS ready on https://$host/"
echo "Preparing optional local Qwen on loopback"
if [[ ! -x $base/inference/llama-server || ! -f $base/downloads/qwen.gguf ]]; then
 checked https://github.com/ggml-org/llama.cpp/releases/download/b13810/llama-b13810-bin-ubuntu-x64.tar.gz llama-b13810.tar.gz b706b790b13ab9320bcfe9e1c6ea9c7d0bd67b9f29d6859cb7fa708b3fa6438d
 mkdir -p "$base/inference"
 tar xzf llama-b13810.tar.gz --strip-components=1 -C "$base/inference"
 checked https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf qwen.gguf 74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db
fi
cat >/etc/systemd/system/kabutoshi-qwen.service <<UNIT
[Unit]
Description=Kabutoshi opt-in local Qwen scheduler
After=network.target
[Service]
DynamicUser=true
WorkingDirectory=$base/inference
Environment=LD_LIBRARY_PATH=$base/inference
ExecStart=$base/inference/llama-server -m $base/downloads/qwen.gguf --host 127.0.0.1 --port 43996 -c 2048 -t 1 -np 1 --alias Qwen2.5-0.5B-Instruct --no-webui
CPUQuota=75%
MemoryMax=1400M
Nice=10
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
Restart=on-failure
RestartSec=20
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now kabutoshi-qwen
curl --retry 12 --retry-all-errors --retry-delay 2 -fsS http://127.0.0.1:43996/health
if ! grep -q '^QWEN_URL=' /etc/kabutoshi.env; then
 printf '\nQWEN_URL=http://127.0.0.1:43996/v1/chat/completions\nQWEN_MODEL=Qwen2.5-0.5B-Instruct\n' >>/etc/kabutoshi.env
 systemctl restart kabutoshi
fi
curl -fsS --retry 4 --retry-delay 2 --retry-all-errors "https://$host/api/config"
echo
echo "Finished $rev"
