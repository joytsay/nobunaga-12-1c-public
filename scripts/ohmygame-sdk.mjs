// Rebuild the vendored browser-neutral pieces from a checkout at the locked revision.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import ts from 'typescript'
const lock=JSON.parse(fs.readFileSync('src/ohmygame/source.json','utf8'))
if(!process.argv[2])throw Error('Pass a directory containing the upstream packages/game-sdk/src and LICENSE.')
for(const [file,oid] of Object.entries(lock.blobs)){
 const raw=fs.readFileSync(path.resolve(process.argv[2],file))
 if(crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!==oid)throw Error('Wrong SDK revision for '+file)
 if(file==='LICENSE'){
  fs.copyFileSync(path.resolve(process.argv[2],file),'public/ohmygame-LICENSE.txt')
  continue
 }
 const output=ts.transpileModule(raw.toString('utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
 fs.writeFileSync('src/ohmygame/'+path.basename(file,'.ts')+'.js','// WhiteTowerAI/ohmygame • Apache-2.0 • converted from TypeScript to ES2022 by scripts/ohmygame-sdk.mjs. See source.json and public/ohmygame-LICENSE.txt.\n'+output)
}
