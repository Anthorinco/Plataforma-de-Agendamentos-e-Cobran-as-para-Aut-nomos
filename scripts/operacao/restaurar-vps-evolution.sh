#!/usr/bin/env bash
# ==============================================================================
# Script de Restauração Automatizada e Otimização para VPS 1GB (E2.1.Micro)
# Projeto: AgendaJá
# ==============================================================================

set -euo pipefail

DEST_SSH="${1:-}"
KEY_PATH="${2:-.keys/ssh-key-2026-08-16.key}"


if [ -z "$DEST_SSH" ]; then
  echo "Uso: $0 <usuario@ip_da_nova_vps> [caminho_da_chave_ssh]"
  echo "Exemplo: $0 ubuntu@123.45.67.89 .keys/ssh-key-2026-08-16.key"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"
BACKUP_DIR="$ROOT_DIR/.keys/backups"
SECRETS_FILE="${EVOLUTION_RESTORE_SECRETS_FILE:-$ROOT_DIR/.keys/evolution-restore.env}"
KNOWN_HOSTS_FILE="${EVOLUTION_RESTORE_KNOWN_HOSTS:-$ROOT_DIR/.keys/known_hosts}"

if [ ! -f "$SECRETS_FILE" ] || [ ! -f "$KNOWN_HOSTS_FILE" ]; then
  echo "Informe um arquivo de segredos e known_hosts verificado fora de banda em .keys/" >&2
  exit 1
fi
if [ "$(stat -c %a "$SECRETS_FILE")" != 600 ]; then
  echo "O arquivo de segredos deve ter permissão 600." >&2
  exit 1
fi
# Arquivo local, não versionado: EVOLUTION_POSTGRES_PASSWORD,
# EVOLUTION_API_KEY, CLOUDFLARED_TUNNEL_TOKEN e EVOLUTION_SERVER_URL.
set -a
source "$SECRETS_FILE"
set +a
: "${EVOLUTION_POSTGRES_PASSWORD:?}"
: "${EVOLUTION_API_KEY:?}"
: "${CLOUDFLARED_TUNNEL_TOKEN:?}"
: "${EVOLUTION_SERVER_URL:?}"
SSH_OPTIONS=(-o StrictHostKeyChecking=yes -o UserKnownHostsFile="$KNOWN_HOSTS_FILE" -i "$KEY_PATH")


SQL_BACKUP="$(ls -t "$BACKUP_DIR"/evolution_backup_*.sql.gz 2>/dev/null | head -n 1 || true)"
INSTANCES_BACKUP="$(ls -t "$BACKUP_DIR"/evolution_instances_backup_*.tar.gz 2>/dev/null | head -n 1 || true)"

if [ -z "$SQL_BACKUP" ] || [ -z "$INSTANCES_BACKUP" ]; then
  echo "❌ Erro: Arquivos de backup não encontrados em $BACKUP_DIR"
  exit 1
fi

echo "🚀 Iniciando restauração e tuning de baixa memória para $DEST_SSH..."
echo "📦 Backup SQL: $SQL_BACKUP"
echo "📦 Backup Instâncias: $INSTANCES_BACKUP"

# 1. Enviar arquivos de backup para a nova máquina
echo "📤 Enviando backups para a nova VPS..."
scp "${SSH_OPTIONS[@]}" "$SQL_BACKUP" "$INSTANCES_BACKUP" "$DEST_SSH:~/"
printf "%s\n%s\n%s\n%s\n" "$EVOLUTION_POSTGRES_PASSWORD" "$EVOLUTION_API_KEY" "$CLOUDFLARED_TUNNEL_TOKEN" "$EVOLUTION_SERVER_URL" | ssh "${SSH_OPTIONS[@]}" "$DEST_SSH" 'umask 077; cat > ~/evolution-restore-secrets.txt'

# 2. Executar provisionamento remoto com Low-Memory Tuning
ssh "${SSH_OPTIONS[@]}" "$DEST_SSH" 'bash -s' << 'ENDSSH'
set -euo pipefail

echo "⚙️ [1/6] Configurando Swapfile de 4 GB e otimizando Kernel para 1 GB RAM..."
if [ ! -f /swapfile ]; then
  sudo fallocate -l 4G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=4096
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

# Ajuste fino de memória virtual: prioriza RAM física e usa swap apenas em emergência
sudo sysctl vm.swappiness=10
sudo sysctl vm.vfs_cache_pressure=50
sudo sysctl vm.dirty_ratio=10
sudo sysctl vm.dirty_background_ratio=5
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf
echo 'vm.vfs_cache_pressure=50' | sudo tee -a /etc/sysctl.conf

echo "📦 [2/6] Instalando Docker Engine e ferramentas essenciais..."
if ! command -v docker &> /dev/null; then
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
  sudo apt-get update -y
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo usermod -aG docker "$USER"
fi

echo "📁 [3/6] Criando estrutura da Evolution API com Low-Memory Tuning..."
mkdir -p ~/evolution-api
cd ~/evolution-api

mapfile -t RESTORE_SECRETS < ~/evolution-restore-secrets.txt
rm -f ~/evolution-restore-secrets.txt
POSTGRES_PASSWORD="${RESTORE_SECRETS[0]}"
EVOLUTION_API_KEY="${RESTORE_SECRETS[1]}"
TUNNEL_TOKEN="${RESTORE_SECRETS[2]}"
EVOLUTION_SERVER_URL="${RESTORE_SECRETS[3]}"
if [ -z "$POSTGRES_PASSWORD" ] || [ -z "$EVOLUTION_API_KEY" ] || [ -z "$TUNNEL_TOKEN" ] || [ -z "$EVOLUTION_SERVER_URL" ]; then
  echo "Segredos de restauração incompletos." >&2
  exit 1
fi
cat << 'EOF' > docker-compose.yml
services:
  postgres:
    image: postgres:15-alpine
    container_name: evolution_postgres
    restart: always
    command: >
      postgres
      -c shared_buffers=32MB
      -c work_mem=2MB
      -c maintenance_work_mem=16MB
      -c max_connections=20
      -c effective_cache_size=128MB
    environment:
      POSTGRES_DB: evolution
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${EVOLUTION_POSTGRES_PASSWORD}
    volumes:
      - evolution_pgdata:/var/lib/postgresql/data
    networks:
      - evolution_net

  redis:
    image: redis:alpine
    container_name: evolution_redis
    restart: always
    command: redis-server --maxmemory 32mb --maxmemory-policy allkeys-lru --save "" --appendonly no
    volumes:
      - redis_data:/data
    networks:
      - evolution_net

  evolution-api:
    image: evoapicloud/evolution-api:latest
    container_name: evolution_api
    restart: always
    ports:
      - "127.0.0.1:8080:8080"
    environment:
      - NODE_OPTIONS=--max-old-space-size=256
    env_file:
      - .env
    volumes:
      - evolution_instances:/evolution/instances
    depends_on:
      - postgres
      - redis
    networks:
      - evolution_net

volumes:
  evolution_pgdata:
  redis_data:
  evolution_instances:

networks:
  evolution_net:
    driver: bridge
EOF

if [[ ! "$POSTGRES_PASSWORD" =~ ^[A-Za-z0-9_-]+$ ]]; then
  echo "Use uma senha PostgreSQL com letras, números, _ ou - para a URI." >&2
  exit 1
fi
EVOLUTION_POSTGRES_PASSWORD="$POSTGRES_PASSWORD"
cat << EOF > .env
# Servidor
SERVER_URL=${EVOLUTION_SERVER_URL}
AUTHENTICATION_API_KEY=${EVOLUTION_API_KEY}

# Seguranca Producao
SWAGGER_ENABLED=false
MANAGER_ENABLED=false

# Banco de Dados LOCAL (PostgreSQL Interno da VPS)
DATABASE_ENABLED=true
DATABASE_PROVIDER=postgresql
DATABASE_CLIENT_NAME=postgresql
DATABASE_CONNECTION_URI=postgresql://postgres:${EVOLUTION_POSTGRES_PASSWORD}@postgres:5432/evolution?schema=public
DATABASE_SAVE_DATA_INSTANCE=true
DATABASE_SAVE_DATA_NEW_MESSAGE=true
DATABASE_SAVE_DATA_CONTACTS=true
DATABASE_SAVE_DATA_CHATS=true

# Cache Local em Memória
CACHE_REDIS_ENABLED=false
CACHE_LOCAL_ENABLED=true
EOF
chmod 600 .env docker-compose.yml
export EVOLUTION_POSTGRES_PASSWORD="$POSTGRES_PASSWORD"
export EVOLUTION_API_KEY
unset RESTORE_SECRETS POSTGRES_PASSWORD EVOLUTION_API_KEY

echo "🔑 [4/6] Restaurando chaves criptográficas da sessão do WhatsApp..."
sudo docker volume create evolution-api_evolution_instances || true
LATEST_INSTANCES=$(ls -t ~/evolution_instances_backup_*.tar.gz | head -n 1)
sudo tar -xzf "$LATEST_INSTANCES" -C /var/lib/docker/volumes/evolution-api_evolution_instances/_data

echo "🗄️ [5/6] Restaurando banco de dados PostgreSQL (43k mensagens)..."
sudo docker compose up -d postgres redis
echo "Aguardando Postgres inicializar..."
sleep 10

LATEST_SQL=$(ls -t ~/evolution_backup_*.sql.gz | head -n 1)
gunzip -c "$LATEST_SQL" | sudo docker exec -i evolution_postgres psql -U postgres -d evolution

echo "🚀 Iniciando Evolution API..."
sudo docker compose up -d evolution-api
sleep 12

echo "🌐 [6/6] Instalando e configurando Cloudflare Tunnel Permanente..."
if ! command -v cloudflared &> /dev/null; then
  curl -L --output /tmp/cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

# Instalação do túnel permanente via systemd com o token existente
sudo cloudflared service install "$TUNNEL_TOKEN"
sudo systemctl enable cloudflared || true
sudo systemctl restart cloudflared || true


echo "📊 Verificação final de recursos e containers:"
sudo docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
free -h
ENDSSH

echo "✅ PROVISIONAMENTO CONCLUÍDO COM SUCESSO!"
