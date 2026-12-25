// Bundle time.js and ui.js into the single client.js that DSH's Web module loader registers.
import { readFileSync, writeFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const time = readFileSync(new URL('./time.js', import.meta.url), 'utf8').replace(/^export /gm, '')
const ui = readFileSync(new URL('./ui.js', import.meta.url), 'utf8').replace(/^import .*\r?\n/, '').replace(/^export /m, '')
const client = `// Generated from time.js and ui.js by build.js — edit those files, then run "npm run build".
window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory(require){
${time}
${ui}
return plugin(require('react'))
}})
`
writeFileSync(new URL('./client.js', import.meta.url), client, 'utf8')
