#!/usr/bin/env bash
# Configure a stable domain on a server already set up by ubuntu-ip.sh.
set -Eeuo pipefail
trap 'echo "Stopped at line $LINENO." >&2' ERR
base=/opt/kabutoshi
domain=$1
pin=$2
origin=https://$domain
env=/etc/kabutoshi.env
enable=${3:-false}
[[ $EUID == 0 && -f $base/initialized && -f $env ]]
[[ $enable == true || $enable == false ]]
[[ $domain =~ ^[a-z0-9]+([.-][a-z0-9]+)*\.[a-z]{2,63}$ ]]
[[ $pin == "$(ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256 | awk '{print $2}')" ]]
ip=$(cat "$base/initialized")
grep -Fxq -e "PUBLIC_ORIGIN=https://$ip" -e "PUBLIC_ORIGIN=$origin" "$env"
if ! grep -Fxq "PUBLIC_ORIGIN=$origin" "$env"; then
  python3 - <<'PY'
import sqlite3
db=sqlite3.connect('file:/opt/kabutoshi/var/main.sqlite?mode=ro',uri=True)
if db.execute('SELECT count(*) FROM coins').fetchone()[0]:
    raise RuntimeError('Keep the original metadata origin for existing uploads')
PY
fi
echo "Verified server and metadata state"
conf=/etc/nginx/sites-enabled/kabutoshi-domain
cert=/etc/letsencrypt/live/kabutoshi-domain
if [[ ! -e $cert/fullchain.pem ]]; then
 cat >"$conf" <<CONF
server {
 listen 80;
 server_name $domain www.$domain;
 location /.well-known/acme-challenge/ { root $base/acme; }
 location / { return 404; }
}
CONF
 nginx -t
 systemctl reload nginx
 challenge=$base/acme/.well-known/acme-challenge
 mkdir -p "$challenge"
 tag=$(cat /proc/sys/kernel/random/uuid)
 echo "$tag" > "$challenge/$tag"
 for name in "$domain" "www.$domain"; do
   echo "Checking public routing to $name"
   for n in {1..36}; do
     reply=$(curl -4 --max-time 5 --silent --fail "http://$name/.well-known/acme-challenge/$tag" || true)
     if [[ $reply == "$tag" ]]; then break; fi
     sleep 10
   done
   [[ $reply == "$tag" ]] || { echo "DNS not ready for $name";exit 1; }
 done
 unlink "$challenge/$tag"
 "$base/certbot/bin/certbot" certonly --non-interactive --webroot -w "$base/acme" -d "$domain" -d "www.$domain" --cert-name kabutoshi-domain --agree-tos --register-unsafely-without-email
fi
cat > "$conf" <<CONF
map \$request_method \$kabutoshi_method {
 default \$request_method;
 HEAD GET;
}
server {
 listen 80;
 server_name $domain www.$domain;
 location /.well-known/acme-challenge/ { root $base/acme; }
 location / { return 301 https://$domain\$request_uri; }
}
server {
 listen 443 ssl;
 server_name www.$domain;
 ssl_certificate $cert/fullchain.pem;
 ssl_certificate_key $cert/privkey.pem;
 return 301 https://$domain\$request_uri;
}
server {
 listen 443 ssl;
 server_name $domain;
 ssl_certificate $cert/fullchain.pem;
 ssl_certificate_key $cert/privkey.pem;
 server_tokens off;
 client_max_body_size 2m;
 add_header Referrer-Policy same-origin always;
 location / {
  limit_req zone=kb_api burst=120 nodelay;
  limit_req_status 429;
  proxy_method \$kabutoshi_method;
  proxy_set_header X-Real-IP \$remote_addr;
  proxy_set_header Host \$host;
  proxy_pass http://127.0.0.1:43991;
 }
}
CONF
nginx -t
systemctl reload nginx
curl -fsS --retry 8 --retry-all-errors --retry-delay 2 --max-time 12 --resolve "$domain:443:127.0.0.1" "$origin/" -o /dev/null
sed -i 's/ renew --cert-name kabutoshi-ip / renew /' /etc/systemd/system/kabutoshi-renew.service
systemctl daemon-reload
systemctl restart kabutoshi-renew.timer
systemctl is-active --quiet kabutoshi-renew.timer
cp -p "$env" "$env.before-domain"
sed -i "s|^PUBLIC_ORIGIN=.*|PUBLIC_ORIGIN=$origin|;s/^LAUNCH_ENABLED=.*/LAUNCH_ENABLED=$enable/" "$env"
systemctl restart kabutoshi
if ! curl -fsS --retry 6 --retry-all-errors --retry-delay 2 --max-time 18 --resolve "$domain:443:127.0.0.1" "$origin/api/config";then
 cp -p "$env.before-domain" "$env"
 systemctl restart kabutoshi
 exit 1
fi
echo
echo "Domain ready: $origin"
