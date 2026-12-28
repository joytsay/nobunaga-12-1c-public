// Compile just the visual movement replica. The Vinext server, the offline
// dojo and the room authority don't import a browser or run a second match.
import {build} from 'vite'
import purr from '@purrnet/vite'
import {resolve} from 'node:path'
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const root=resolve('motion')
// The managed preview may have a read-only home directory.
if(process.env.SITES_MANAGED_LINUX_CONTAINER==='1'){
 process.env.PURR_TOOLCHAINS ||= resolve('.sites-runtime/purr')
 primeCompiler(process.env)
}

// Managed builds route HTTPS through a proxy that the plugin's Node
// downloader may not reach. Seed its verified download cache with curl.
// Leave extraction, locking, version checks and other platforms to Purr.
function primeCompiler({PURR_TOOLCHAINS:dir,PURR_COMMAND,PURR,PURR_RELEASES}){
 if(PURR_COMMAND||PURR||PURR_RELEASES||process.platform!=='linux'||process.arch!=='x64')return
 const manifest=name=>JSON.parse(readFileSync(resolve('node_modules/@purrnet/vite',name),'utf8'))
 const {source,archives}=manifest('purr.json')
 const {version}=manifest('package.json')
 const {name,sha256}=archives.find(a=>a.host==='linux-x64')
 const folder=resolve(dir,version+'-'+sha256.slice(0,12))
 if(existsSync(resolve(folder,'bin/purr'))||existsSync(folder+'.part'))return
 mkdirSync(dir,{recursive:true})
 const tmp=folder+'.'+process.pid+'.tmp'
 const url=source.replace('{version}',version).replace('{name}',name)
 try{
  execFileSync('curl',['--proto','=https','--proto-redir','=https','-fsSL','--retry','2','--max-time','120','-o',tmp,url],{stdio:'inherit'})
  if(createHash('sha256').update(readFileSync(tmp)).digest('hex')!==sha256)throw Error('Unexpected Cheetah compiler digest')
  renameSync(tmp,folder+'.part')
 }finally{rmSync(tmp,{force:true})}
}
await build({
 root,base:'./',configFile:false,publicDir:false,
 plugins:[purr({title:'Sengoku movement',tickRate:60,maxPlayers:1})],
 build:{
  outDir:resolve('public/motion'),emptyOutDir:true,target:'es2022',
  assetsInlineLimit:0,
  rolldownOptions:{
   input:resolve(root,'src/client.ts'),preserveEntrySignatures:'strict',
   output:{format:'es',entryFileNames:'pilot.js'}
  }
 }
})
