component=n-modal
./node_modules/sass/sass.js $component.scss > $component.css
./node_modules/sass/sass.js --style=compressed --no-source-map $component.scss $component.min.css
./node_modules/terser/bin/terser -o $component.min.js --compress --mangle -- $component.js
./node_modules/gzip-size-cli/cli.js --raw $component.min.css > $component.min.css.size
./node_modules/gzip-size-cli/cli.js --raw $component.min.js > $component.min.js.size
