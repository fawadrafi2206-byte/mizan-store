#!/bin/bash
# Mizan store: setup for an Ubuntu Lightsail server. Run: curl -fsSLo /tmp/m.sh https://raw.githubusercontent.com/fawadrafi2206-byte/mizan-store/main/scripts/lightsail-setup.sh && sudo bash /tmp/m.sh
# First-boot setup for an Ubuntu Lightsail server. Installs Node 22, the shop, Caddy (automatic HTTPS) and daily backups.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
DOMAIN=${DOMAIN:-mizanmovement.com}
WHATSAPP=${WHATSAPP:-97337201010}
# keep existing secrets on a re-run; otherwise make new ones
if [ -f /etc/mizan.env ]; then . /etc/mizan.env; fi
ADMIN_PASSWORD=${ADMIN_PASSWORD:-$(od -An -tx1 -N9 /dev/urandom | tr -d ' \n')}
SESSION_SECRET=${SESSION_SECRET:-$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')}

# small swap file so a 512 MB server never runs out of memory
if [ ! -f /swapfile ]; then fallocate -l 1G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile; echo '/swapfile none swap sw 0 0' >> /etc/fstab; fi

apt-get update -y
apt-get install -y curl git ca-certificates gpg ufw unattended-upgrades debian-keyring debian-archive-keyring apt-transport-https

# Node 22 (official NodeSource package)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

# Caddy (official package): serves the site over HTTPS and renews the certificate by itself
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt-get update -y
apt-get install -y caddy

# the shop
id mizan >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin mizan
rm -rf /opt/mizan
git clone --depth 1 https://github.com/fawadrafi2206-byte/mizan-store /opt/mizan
mkdir -p /var/lib/mizan /var/backups/mizan
chown -R mizan:mizan /var/lib/mizan /var/backups/mizan /opt/mizan

cat > /etc/mizan.env <<ENV
HOST=127.0.0.1
PORT=3100
DB_FILE=/var/lib/mizan/mizan.db
NODE_ENV=production
TRUST_PROXY=1
COOKIE_SECURE=1
WHATSAPP=$WHATSAPP
ADMIN_PASSWORD=$ADMIN_PASSWORD
SESSION_SECRET=$SESSION_SECRET
ENV
chmod 600 /etc/mizan.env; chown mizan:mizan /etc/mizan.env

cat > /etc/systemd/system/mizan.service <<'UNIT'
[Unit]
Description=Mizan store
After=network.target
[Service]
User=mizan
WorkingDirectory=/opt/mizan
EnvironmentFile=/etc/mizan.env
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning server/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now mizan

cat > /etc/caddy/Caddyfile <<CADDY
www.$DOMAIN {
  redir https://$DOMAIN{uri} permanent
}
$DOMAIN {
  encode gzip
  reverse_proxy 127.0.0.1:3100
}
CADDY
systemctl restart caddy

# daily database backup, keeps 14 copies
cat > /usr/local/bin/mizan-backup <<'BK'
#!/bin/bash
f=/var/backups/mizan/mizan-$(date +%F).db
rm -f "$f"
cd /opt/mizan && DB=/var/lib/mizan/mizan.db OUT="$f" node --disable-warning=ExperimentalWarning -e "const {DatabaseSync}=require('node:sqlite');new DatabaseSync(process.env.DB).exec(\"VACUUM INTO '\"+process.env.OUT+\"'\")"
ls -1t /var/backups/mizan/*.db | tail -n +15 | xargs -r rm -f
BK
chmod +x /usr/local/bin/mizan-backup
echo '30 3 * * * mizan /usr/local/bin/mizan-backup' > /etc/cron.d/mizan-backup

# update helper: sudo mizan-update
cat > /usr/local/bin/mizan-update <<'UP'
#!/bin/bash
sudo -u mizan git -C /opt/mizan pull --ff-only && systemctl restart mizan
UP
chmod +x /usr/local/bin/mizan-update

# firewall: only web + ssh
ufw allow 22/tcp; ufw allow 80/tcp; ufw allow 443/tcp; ufw --force enable
sleep 2
echo "Mizan setup finished" > /var/log/mizan-setup-done

echo
echo "=============================================="
echo " MIZAN SETUP FINISHED"
echo " Site status: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3100/api/products)"
echo " Admin password: $ADMIN_PASSWORD"
echo "=============================================="
