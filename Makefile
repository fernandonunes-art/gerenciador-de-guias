.PHONY: setup build up test audit clean

setup:
	@echo "Initializing environment..."
	npm install
	mkdir -p secrets
	@if [ ! -f secrets/jwt_secret.txt ]; then echo "super-secret-key" > secrets/jwt_secret.txt; fi
	@if [ ! -f secrets/gemini_api_key.txt ]; then echo "your-key-here" > secrets/gemini_api_key.txt; fi
	@echo "Setup complete. Please update secrets/gemini_api_key.txt"

build:
	docker compose build

up:
	docker compose up -d

test:
	@echo "Running E2E tests..."
	npm test

audit:
	@echo "Running Security Audit..."
	npm audit
	@echo "Check audit logs via SRE dashboard"

clean:
	docker compose down
	rm -rf dist node_modules temp_uploads
