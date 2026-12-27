#!/usr/bin/env bash
set -euo pipefail

# One-command idempotent EC2 setup for Krikbuzz Live (no Docker, Nginx + systemd + optional Certbot).
# Usage:
#   bash scripts/setup-ec2.sh [domain] [email]
# Example:
#   bash scripts/setup-ec2.sh 1.2.3.4.sslip.io you@example.com

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_USER="${SUDO_USER:-$(id -un)}"
DOMAIN="${1:-}"
CERT_EMAIL="${2:-}"

if [[ "$(id -u)" -eq 0 ]]; then
  echo "Run this as ubuntu (not root): bash scripts/setup-ec2.sh [domain] [email]" >&2
  exit 1
fi

echo "==> Checking system packages"
sudo DEBIAN_FRONTEND=noninteractive apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  curl ca-certificates git openssl nginx certbot python3-certbot-nginx

NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  if node -e 'const [maj,min]=process.versions.node.split(".").map(Number); process.exit(maj>22||(maj===22&&min>=13)?0:1)'; then
    NEED_NODE=0
  fi
fi

if [[ "$NEED_NODE" -eq 1 ]]; then
  echo "==> Installing Node.js 22 LTS"
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

NODE_BIN="$(command -v node)"
echo "==> Using Node $(node -v) at ${NODE_BIN}"

cd "$APP_DIR"
mkdir -p "$APP_DIR/data"

if [[ ! -f "$APP_DIR/.env" ]]; then
  echo "==> Creating .env"
  {
    printf "PORT=3000\n"
    printf "DB_PATH=%s/data/krikbuzz.db\n" "$APP_DIR"
    printf "SIMULATOR=on\n"
    printf "TRUST_PROXY=1\n"
    printf "JWT_SECRET=%s\n" "$(openssl rand -hex 32)"
    printf "ADMIN_EMAIL=admin@krikbuzz.live\n"
    printf "ADMIN_PASSWORD=%s\n" "$(openssl rand -hex 10)"
  } > "$APP_DIR/.env"
else
  echo "==> Cleaning whitespace in existing .env"
  sed -i 's/\r$//; s/^[[:space:]]*//' "$APP_DIR/.env"
  if ! grep -q '^TRUST_PROXY=' "$APP_DIR/.env"; then
    printf "\nTRUST_PROXY=1\n" >> "$APP_DIR/.env"
  fi
fi
chmod 600 "$APP_DIR/.env"

for required_key in PORT DB_PATH JWT_SECRET; do
  if ! grep -q "^${required_key}=.\+" "$APP_DIR/.env"; then
    echo "Missing required key ${required_key} in ${APP_DIR}/.env" >&2
    exit 1
  fi
done

DB_FILE="$(grep '^DB_PATH=' "$APP_DIR/.env" | tail -n1 | cut -d= -f2-)"
mkdir -p "$(dirname "$DB_FILE")"
APP_PORT="$(grep '^PORT=' "$APP_DIR/.env" | tail -n1 | cut -d= -f2-)"

echo "==> Installing dependencies and building"
npm ci
npm run build

echo "==> Installing systemd unit (krikbuzz.service)"
sudo tee /etc/systemd/system/krikbuzz.service >/dev/null <<EOF
[Unit]
Description=Krikbuzz Live
After=network.target

[Service]
Type=simple
User=${RUN_USER}
WorkingDirectory=${APP_DIR}
ExecStart=${NODE_BIN} --env-file-if-exists=.env dist/src/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable krikbuzz
sudo systemctl restart krikbuzz

echo "==> Waiting for /api/health on 127.0.0.1:${APP_PORT}"
HEALTHY=0
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1; then
    HEALTHY=1
    break
  fi
  sleep 1
done
if [[ "$HEALTHY" -ne 1 ]]; then
  echo "Server failed health check. Recent logs:" >&2
  sudo journalctl -u krikbuzz -n 30 --no-pager >&2
  exit 1
fi
echo "==> Health OK: $(curl -fsS "http://127.0.0.1:${APP_PORT}/api/health")"

if [[ -z "$DOMAIN" ]]; then
  TOKEN="$(curl -fsS -m 2 -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' 2>/dev/null || true)"
  if [[ -n "$TOKEN" ]]; then
    PUBLIC_IP="$(curl -fsS -m 2 -H "X-aws-ec2-metadata-token: ${TOKEN}" http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || true)"
    if [[ -n "$PUBLIC_IP" ]]; then
      DOMAIN="${PUBLIC_IP}.sslip.io"
    fi
  fi
fi

if [[ -z "$DOMAIN" ]]; then
  echo "No domain passed and EC2 public IP not detected; skipping Nginx/TLS."
  exit 0
fi

NGINX_SITE="/etc/nginx/sites-available/krikbuzz"
HAS_CERTBOT=0
if [[ -f "$NGINX_SITE" ]] && grep -q "managed by Certbot" "$NGINX_SITE"; then
  HAS_CERTBOT=1
fi

if [[ "$HAS_CERTBOT" -eq 1 ]]; then
  echo "==> Existing Certbot TLS config detected in ${NGINX_SITE}; preserving it"
else
  echo "==> Configuring Nginx for ${DOMAIN}"
  sudo tee "$NGINX_SITE" >/dev/null <<EOF
map \$http_upgrade \$connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    server_name ${DOMAIN};

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_buffering off;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \$connection_upgrade;
        proxy_read_timeout 86400;
    }
}
EOF
fi

sudo ln -sf "$NGINX_SITE" /etc/nginx/sites-enabled/krikbuzz
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload-or-restart nginx

if [[ "$HAS_CERTBOT" -eq 1 ]]; then
  echo "==> Live URL: https://${DOMAIN}"
elif [[ -n "$CERT_EMAIL" ]]; then
  echo "==> Enabling HTTPS with Certbot for ${DOMAIN}"
  sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$CERT_EMAIL" --redirect
  echo "==> Live URL: https://${DOMAIN}"
else
  echo "==> Nginx ready at http://${DOMAIN}"
  echo "    Enable HTTPS: sudo certbot --nginx -d ${DOMAIN} --agree-tos -m you@example.com --redirect"
fi

echo "==> Admin credentials (from .env):"
grep '^ADMIN_' "$APP_DIR/.env" || true
