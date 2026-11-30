.PHONY: help build up down restart logs logs-backend logs-frontend ps clean dev dev-down dev-logs install db-reset db-shell db-clickhouse db-redis backup restore prune health prod-build prod-up prod-pull

# Run from the repository root as `make -C deploy <target>`, or from here.

# Colors
GREEN  := $(shell tput setaf 2)
YELLOW := $(shell tput setaf 3)
RESET  := $(shell tput sgr0)

# Default target
help: ## Show this help
	@echo ''
	@echo '${GREEN}Routly - Fleet Monitoring Platform${RESET}'
	@echo ''
	@echo 'Usage:'
	@echo '  make ${YELLOW}<target>${RESET}'
	@echo ''
	@echo 'Targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  ${YELLOW}%-15s${RESET} %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ===================
# Production (Full Stack in Docker)
# ===================

build: ## Build all Docker images
	docker compose build

up: ## Start all services (production mode)
	docker compose up -d

down: ## Stop all services
	docker compose down

restart: ## Restart all services
	docker compose restart

logs: ## View logs (all services)
	docker compose logs -f

logs-backend: ## View backend logs
	docker compose logs -f backend

logs-frontend: ## View frontend logs
	docker compose logs -f frontend

ps: ## Show running containers
	docker compose ps

# ===================
# Development
# ===================

dev: ## Start databases only (for local development)
	docker compose -f docker-compose.dev.yml up -d
	@echo ''
	@echo '${GREEN}Databases started!${RESET}'
	@echo 'PostgreSQL: localhost:5432'
	@echo 'Redis:      localhost:6379'
	@echo ''
	@echo 'ClickHouse is opt-in (telemetry defaults to postgres):'
	@echo '  docker compose -f docker-compose.dev.yml --profile clickhouse up -d'
	@echo ''
	@echo 'Run frontend: cd apps/frontend && pnpm dev'
	@echo 'Run backend:  cd apps/backend && pnpm dev'

dev-down: ## Stop development databases
	docker compose -f docker-compose.dev.yml down

dev-logs: ## View development logs
	docker compose -f docker-compose.dev.yml logs -f

install: ## Install dependencies (pnpm)
	pnpm install

# ===================
# Database
# ===================

db-reset: ## Reset databases (delete volumes)
	docker compose down -v
	@echo '${YELLOW}All database volumes deleted${RESET}'

db-shell: ## Open PostgreSQL shell
	docker compose exec postgres psql -U $${POSTGRES_USER:-routly} -d $${POSTGRES_DB:-routly}

db-clickhouse: ## Open ClickHouse client
	docker compose exec clickhouse clickhouse-client --user $${CLICKHOUSE_USER:-routly} --password $${CLICKHOUSE_PASSWORD:-routly_dev}

backup: ## Back up Postgres (CLICKHOUSE=1 to include telemetry)
	@../scripts/backup.sh $(if $(CLICKHOUSE),--with-clickhouse,)

restore: ## Restore from an archive: make restore FILE=../backups/routly-backup-<stamp>.tar
	@test -n "$(FILE)" || { echo 'Usage: make restore FILE=../backups/routly-backup-<stamp>.tar'; exit 1; }
	@../scripts/restore.sh $(FILE) $(if $(CLICKHOUSE),--with-clickhouse,)

db-redis: ## Open Redis CLI
	docker compose exec redis redis-cli -a $${REDIS_PASSWORD:-routly_dev}

# ===================
# Utilities
# ===================

clean: ## Remove all containers, images, and volumes
	docker compose down -v --rmi all --remove-orphans
	@echo '${GREEN}Cleanup complete${RESET}'

prune: ## Docker system prune (free disk space)
	docker system prune -af --volumes

# docker-compose.yml publishes only nginx (port 80), so probe through it:
# /api/health reaches the backend's /health, /health the frontend's.
health: ## Check services health
	@echo 'Checking services...'
	@curl -sf http://localhost/api/health >/dev/null && echo '${GREEN}Backend: OK${RESET}' || echo '${YELLOW}Backend: Not responding${RESET}'
	@curl -sf http://localhost/health >/dev/null && echo '${GREEN}Frontend: OK${RESET}' || echo '${YELLOW}Frontend: Not responding${RESET}'
	@docker compose ps

# ===================
# Production Deployment
# ===================

prod-build: ## Build for production
	docker compose build --no-cache

prod-up: ## Start production with rebuild
	docker compose up -d --build

prod-pull: ## Pull latest images
	docker compose pull
