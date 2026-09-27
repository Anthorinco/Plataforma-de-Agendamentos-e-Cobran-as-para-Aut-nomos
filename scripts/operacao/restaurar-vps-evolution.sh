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
scp -o StrictHostKeyChecking=no -i "$KEY_PATH" "$SQL_BACKUP" "$INSTANCES_BACKUP" "$DEST_SSH:~/"

# 2. Executar provisionamento remoto com Low-Memory Tuning
ssh -o StrictHostKeyChecking=no -i "$KEY_PATH" "$DEST_SSH" 'bash -s' << 'ENDSSH'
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
      POSTGRES_PASSWORD: evolution_pg_local_secret_2026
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

cat << 'EOF' > .env
# Servidor
SERVER_URL=https://skill-uses-leads-label.trycloudflare.com
AUTHENTICATION_API_KEY=***EVOLUTION_API_KEY_REMOVIDA***

# Seguranca Producao
SWAGGER_ENABLED=false
MANAGER_ENABLED=false

# Banco de Dados LOCAL (PostgreSQL Interno da VPS)
DATABASE_ENABLED=true
DATABASE_PROVIDER=postgresql
DATABASE_CLIENT_NAME=postgresql
DATABASE_CONNECTION_URI=postgresql://postgres:evolution_pg_local_secret_2026@postgres:5432/evolution?schema=public
DATABASE_SAVE_DATA_INSTANCE=true
DATABASE_SAVE_DATA_NEW_MESSAGE=true
DATABASE_SAVE_DATA_CONTACTS=true
DATABASE_SAVE_DATA_CHATS=true

# Cache Local em Memória
CACHE_REDIS_ENABLED=false
CACHE_LOCAL_ENABLED=true
EOF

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
sudo cloudflared service install eyJhIjoiNzNiNmEwMWE1OGRkNjZmNDFjNWM0OTJmMWNiOGRmYWIiLCJ0IjoiZWVjMTI1NzktNmI3MS00ZDRkLWJmNGQtMGFkOTQ2ODRkYTJiIiwicyI6Ik5XSTRPREl5WW1VdFlUaGtNQzAwWWpBMUxXRXpNekV0WmpKaFkyVTROakppTURObSJ9 || true
sudo systemctl enable cloudflared || true
sudo systemctl restart cloudflared || true

# Subir túnel temporário idêntico ao antigo para manter compatibilidade imediata
cloudflared tunnel --url http://localhost:8080 > ~/cloudflared.log 2>&1 &
sleep 5

echo "📊 Verificação final de recursos e containers:"
sudo docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
free -h
ENDSSH

echo "✅ PROVISIONAMENTO CONCLUÍDO COM SUCESSO!"
