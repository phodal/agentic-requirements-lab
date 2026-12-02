import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
const fromRoot = path => new URL(`../${path}`, import.meta.url);
const modules = ['ui','model','studio','canvas','spec','app'];
const styles = ['base','canvas','studio','spec'];
const imports = {};
let css = '';
await mkdir(fromRoot('dist/src/'), {recursive:true});
for (const name of modules) {
  const path = `src/${name}.js`;
  const source = await readFile(fromRoot(path),'utf8');
  const bundled = source.replace(/(\bfrom\s+['"])\.\/([a-z]+)\.js(['"])/g, '$1relay/$2$3');
  imports[`relay/${name}`] = `data:text/javascript;base64,${Buffer.from(bundled).toString('base64')}`;
  await copyFile(fromRoot(path),fromRoot(`dist/${path}`));
}
for (const name of styles) {
  const path = `src/${name}.css`;
  css += '\n' + await readFile(fromRoot(path),'utf8');
  await copyFile(fromRoot(path),fromRoot(`dist/${path}`));
}
const shell = await readFile(fromRoot('index.html'),'utf8');
const offline = shell.replace(/<!-- relay-styles:start -->[\s\S]*?<!-- relay-styles:end -->/, () => `<style>${css}</style>`)
  .replace('<script type="module" src="./src/app.js"></script>', () => `<script type="importmap">${JSON.stringify({imports})}</script>\n  <script type="module">import 'relay/app';</script>`);
await Promise.all([writeFile(fromRoot('dist/index.html'),shell),writeFile(fromRoot('dist/relay-offline.html'),offline)]);
console.log('Built dist/index.html (subpath-safe) and dist/relay-offline.html (self-contained).');
