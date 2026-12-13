BIN := ./node_modules/.bin
SRC := $(shell find src -name '*.ts')
DIST := dist

.DEFAULT_GOAL := help
.PHONY: help install dev build typecheck clean

help: ## List available commands
	@grep -E '^[a-zA-Z_-]+:[^#]*##?[[:space:]]*' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":[^#]*##?[[:space:]]*"}; {printf "  %-12s %s\n", $$1, $$2}'

install: node_modules ## Install dependencies when package-lock.json updates
node_modules: package-lock.json
	npm ci
	@touch node_modules

dev: ## Start the app in Docker at http://localhost:5173
	docker compose up -d

build: ## Build the app's Docker image
	docker build -t trail-water-app .

typecheck: node_modules ## Type-check the TypeScript sources
	$(BIN)/tsc --noEmit

clean: ## Remove build output
	rm -rf $(DIST)

## TODO: add a testing framework and a makefile command to run repo tests
