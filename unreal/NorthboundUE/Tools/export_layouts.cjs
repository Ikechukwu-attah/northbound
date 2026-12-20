// Type-only imports from the source TS are erased by transpilation; no game state touched.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const [repo,out] = process.argv.slice(2);
const ts = require(path.join(repo,'node_modules/typescript'));
const file = path.join(repo,'lib/game/interior-layouts.ts');
const mod = new Module(file,module);
mod.filename=file;
mod.paths=module.paths;
mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const src=mod.exports, result={};
for(const tier of ['room','basement','apartment','two-bedroom'])result[tier]=src.homeLayout(tier);
for(const kind of ['office','bank','cafe'])result[kind]=src[kind+'Layout']();
fs.writeFileSync(out,JSON.stringify(result));
console.log('Exported',Object.keys(result).length,'existing source layouts');
