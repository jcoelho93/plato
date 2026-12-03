VERSION := $(shell node -p "require('./manifest.json').version")

.PHONY: test package

test:
	node --test tests/

package: test
	mkdir -p dist
	rm -f dist/plato-$(VERSION).zip
	zip -r dist/plato-$(VERSION).zip manifest.json src vendor
