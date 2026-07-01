# Wogger — 一键部署
#
#   cp .env.deploy.example .env.deploy
#   make setup      # 首次：创建 D1 / R2 / KV
#   make deploy     # 构建 Web + 发布单一 Worker（API + Dashboard）

.DEFAULT_GOAL := help

SHELL := /bin/bash
.SHELLFLAGS := -eu -o pipefail -c

ROOT   := $(CURDIR)
SERVER := $(ROOT)/server
WEB    := $(ROOT)/web
PNPM   := pnpm
NODE   := node

-include .env.deploy

WRANGLER_CFG := .deploy/wrangler.jsonc
D1_NAME      ?= wogger

.PHONY: help
help: ## 显示命令列表
	@echo "一键发布:  cp .env.deploy.example .env.deploy  →  make setup  →  make deploy"
	@echo ""
	@grep -E '^[a-zA-Z0-9_-]+:.*##' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

# ---------------------------------------------------------------------------
# 一键发布
# ---------------------------------------------------------------------------

.PHONY: deploy
deploy: install ## 构建 Web + 发布单一 Worker（API + Dashboard）
	$(NODE) scripts/deploy.mjs

.PHONY: setup account-id
setup: install ## 首次：创建 Cloudflare 资源并写入 .env.deploy
	@test -f .env.deploy || cp .env.deploy.example .env.deploy
	$(NODE) scripts/setup-cloud.mjs

account-id: ## 显示 Cloudflare Account ID（写入 .env.deploy）
	@cd $(SERVER) && $(PNPM) exec wrangler whoami

# ---------------------------------------------------------------------------
# 分步（调试）
# ---------------------------------------------------------------------------

.PHONY: env-check render sync-secrets build-web db-migrate deploy-worker
env-check:
	@test -f .env.deploy || (cp .env.deploy.example .env.deploy && echo "已创建 .env.deploy，请填写后重试" && exit 1)
	$(NODE) scripts/check-env.mjs

render:
	$(NODE) scripts/render-wrangler.mjs

sync-secrets:
	$(NODE) scripts/sync-secrets.mjs

build-web:
	cd $(WEB) && $(PNPM) build

db-migrate: env-check render
	cd $(SERVER) && $(PNPM) exec wrangler d1 migrations apply $(D1_NAME) --remote -c $(WRANGLER_CFG)

deploy-worker: env-check build-web render sync-secrets
	cd $(SERVER) && $(PNPM) exec wrangler deploy -c $(WRANGLER_CFG)

# ---------------------------------------------------------------------------
# 安装 & 检查
# ---------------------------------------------------------------------------

.PHONY: install typecheck check
install: ## 安装依赖
	$(PNPM) install

typecheck: ## TypeScript 检查
	$(PNPM) typecheck

check: typecheck ## 检查 + wrangler 登录状态
	@cd $(SERVER) && $(PNPM) exec wrangler whoami

# ---------------------------------------------------------------------------
# 本地开发
# ---------------------------------------------------------------------------

.PHONY: dev dev-web db-migrate-local
dev: ## Worker :8787（需先 pnpm --filter @wogger/dashboard build）
	cd $(SERVER) && $(PNPM) exec wrangler dev -c wrangler.jsonc

dev-web: ## Vite :5173（API 代理到 Worker）
	$(PNPM) --filter @wogger/dashboard dev

db-migrate-local: ## 本地 D1 迁移
	cd $(SERVER) && $(PNPM) exec wrangler d1 migrations apply $(D1_NAME) --local -c wrangler.jsonc
