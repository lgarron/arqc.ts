.PHONY: check
check: lint check-package.json

.PHONY: setup
setup:
	bun install --frozen-lockfile

.PHONY: lint
lint: setup
	bun x --no-install -- biome check
	# TODO: type bundling (https://github.com/microsoft/TypeScript/issues/4433#issuecomment-1575099575)
	bun x --no-install -- readme-cli-help -- check
	bun x tsc --noEmit --project .

.PHONY: format
format: setup
	bun x --no-install -- biome check --write
	# TODO: type bundling (https://github.com/microsoft/TypeScript/issues/4433#issuecomment-1575099575)
	bun x --no-install -- readme-cli-help -- update

.PHONY: check-package.json
check-package.json:
	bun x --no-install -- package.json -- check

.PHONY: publish
publish: setup
	npm whomami || npm login
	npm publish

.PHONY: prepublishOnly
prepublishOnly: clean check

RM_RF = bun -e 'process.argv.slice(1).map(p => process.getBuiltinModule("node:fs").rmSync(p, {recursive: true, force: true, maxRetries: 5}))' --

.PHONY: clean
clean:
	${RM_RF} ./dist/

.PHONY: reset
reset: clean
	${RM_RF} ./node_modules/
