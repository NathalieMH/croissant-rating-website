// Copies pinned third-party files from node_modules into assets/vendor/.
// Run after changing a version in package.json: npm install && npm run vendor
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const files = [
  ['leaflet/dist/leaflet.js', 'leaflet/leaflet.js'],
  ['leaflet/dist/leaflet.css', 'leaflet/leaflet.css'],
  ['leaflet/LICENSE', 'leaflet/LICENSE'],
  ['leaflet.markercluster/dist/leaflet.markercluster.js', 'markercluster/leaflet.markercluster.js'],
  ['leaflet.markercluster/dist/MarkerCluster.css', 'markercluster/MarkerCluster.css'],
  ['leaflet.markercluster/MIT-LICENCE.txt', 'markercluster/LICENSE'],
  ['@simplewebauthn/browser/dist/bundle/index.umd.min.js', 'simplewebauthn/browser.umd.min.js'],
  ['@simplewebauthn/browser/LICENSE.md', 'simplewebauthn/LICENSE.md'],
  ['heic2any/dist/heic2any.min.js', 'heic2any/heic2any.min.js'],
  ['heic2any/LICENSE.md', 'heic2any/LICENSE.md'],
];
const versions = {};
for (const [from, to] of files) {
  const dest = `assets/vendor/${to}`;
  mkdirSync(dest.slice(0, dest.lastIndexOf('/')), { recursive: true });
  cpSync(`node_modules/${from}`, dest);
  const pkg = from.startsWith('@') ? from.split('/').slice(0, 2).join('/') : from.split('/')[0];
  versions[pkg] = JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')).version;
}
writeFileSync('assets/vendor/VERSIONS.json', JSON.stringify(versions, null, 2) + '\n');
console.log(versions);
