#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist/server dist/.openai
cp .openai/hosting.json dist/.openai/
node --input-type=module <<'JS'
import {readFileSync, writeFileSync} from 'node:fs';
const files = {
  '/': ['text/html; charset=utf-8', 'index.html'],
  '/style.css': ['text/css; charset=utf-8', 'style.css'],
  '/app.js': ['text/javascript; charset=utf-8', 'app.js'],
  '/contract.js': ['text/javascript; charset=utf-8', 'contract.js']
};
const assets = Object.fromEntries(Object.entries(files).map(([url,[type,name]]) => [url,[type,readFileSync('ui/'+name,'utf8')]]));
writeFileSync('dist/server/index.js', readFileSync('worker/index.js','utf8').replace('__ASSETS__', () => JSON.stringify(assets)));
JS
