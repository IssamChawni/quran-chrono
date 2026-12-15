PYTHON ?= python3
NODE ?= node
BIOME ?= ./node_modules/.bin/biome
PLAYWRIGHT ?= ./node_modules/.bin/playwright

.PHONY: help build build-no-hadith lint test test-js test-e2e check

help:
	@echo "Cibles disponibles :"
	@echo "  make build            Génère le site public sans hadiths dans dist/"
	@echo "  make build-no-hadith  Alias de make build"
	@echo "  make lint             Exécute ruff (Python) et biome (JS/CSS)"
	@echo "  make test             Exécute la suite de tests Python (hermétique)"
	@echo "  make test-js          Exécute la suite de tests unitaires JS (node --test)"
	@echo "  make test-e2e         Exécute la suite E2E Playwright sur dist/"
	@echo "  make check            Exécute build + lint + tests Python + JS + E2E"

build:
	$(PYTHON) build.py

build-no-hadith: build

lint:
	$(PYTHON) -m ruff check .
	$(BIOME) lint src tests/e2e tests/js playwright.config.mjs

test:
	$(PYTHON) -m unittest discover -s tests -v

test-js:
	$(NODE) --test tests/js/*.test.mjs

test-e2e:
	$(PLAYWRIGHT) test

check: build lint test test-js test-e2e
