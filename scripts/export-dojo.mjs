// Produce an editable static General project. Only libraries are bundled.
// The shared arena, SDK, caster rules, shaders and HUD remain separate modules.
import {build} from 'vite'
import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import ts from 'typescript'
const out=resolve('out/dojo')
const archive=resolve('public/Sengoku-Dojo.zip')
rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true})
rmSync(archive,{force:true})
const read=f=>readFileSync(f,'utf8')
const put=(f,s)=>writeFileSync(resolve(out,f),s)
for(const name of ['app','lib','vendor'])mkdirSync(resolve(out,name))
for(const name of ['canvas','server','src/ohmygame','ohmygame.json'])cpSync(name,resolve(out,name),{recursive:true})
for(const name of readdirSync('public'))if(/\.(json|txt|png|webp|mp3|svg|glb)$/.test(name)&&!/^(voice|cry|battle)-/.test(name))cpSync('public/'+name,resolve(out,name))
const icons=new Set()
for(const name of ['page','battle','field']){
 let text=read('app/'+name+'.jsx')
 if(name==='page')text=text.split('export default function Page()')[0].replace(/<p className="downloadProject">.*?<\/p>/,'')
 for(const m of text.matchAll(/import \{([^}]+)\} from 'lucide-react'/g))for(const id of m[1].split(','))icons.add(id)
 text="import {React} from '../vendor/engine.js'\n"+text.replace(/from '(react|lucide-react)'/g,"from '../vendor/engine.js'").replace(/'((?:\.\.\/lib\/|\.\/)[\w-]+)'/g,"'$1.js'")
 put('app/'+name+'.js',ts.transpileModule(text,{fileName:name+'.jsx',compilerOptions:{jsx:ts.JsxEmit.React,allowJs:true,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText)
}
for(const name of readdirSync('lib').filter(f=>f.endsWith('.js'))){
 const text=read('lib/'+name).replace("import * as T from 'three'","import {THREE as T} from '../vendor/engine.js'").replace("from 'three/examples/jsm/loaders/GLTFLoader.js'","from '../vendor/engine.js'").replace("from 'three/examples/jsm/utils/SkeletonUtils.js'","from '../vendor/engine.js'").replace("from 'three'","from '../vendor/engine.js'")
 put('lib/'+name,text)
}
const entry=resolve('out/common.js')
writeFileSync(entry,[
 "export {default as React,useState,useRef,useEffect,useSyncExternalStore} from 'react'",
 "export {createRoot} from 'react-dom/client'",
 "export * as THREE from 'three'",
 "export {Vector3} from 'three'",
 "export {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'",
 "export {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'",
 "export {"+[...icons].join(',')+"} from 'lucide-react'"
].join('\n'))
await build({configFile:false,publicDir:false,define:{'process.env.NODE_ENV':'"production"'},build:{
 outDir:out+'/vendor',target:'es2022',minify:true,lib:{entry,formats:['es'],fileName:()=> 'engine.js'}
}})
for(const name of ['three','react','react-dom','lucide-react','scheduler'])cpSync('node_modules/'+name+'/LICENSE',out+'/vendor/'+name+'-LICENSE.txt')
cpSync('app/globals.css',out+'/app/field.css')
put('index.html','<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>川中演武 · 信長之野望 12.1c</title><link rel="icon" href="./favicon.svg"><link rel="stylesheet" href="./app/field.css"><div id="stage"></div><script type="module" src="./boot.js"></script></html>')
put('boot.js',`import {React,createRoot} from './vendor/engine.js'
import {Dojo} from './app/page.js'
const root=createRoot(document.getElementById('stage'))
function play(){ root.render(React.createElement(Dojo,{exit:menu})) }
function menu(){
 const h=React.createElement
 root.render(h('main',{className:'login'},h('div',{className:'wallpaper'}),h('div',{className:'veil'},h('section',{className:'frame'},h('h2',null,'川中演武'),h('p',null,'單人演武 · 武將帳篷'),h('button',{className:'primary',onClick:play},'返回演武場')))))
}
play()
`)
put('README.md',`# 川中演武

在 OhMyGame 使用 Import ZIP，選擇 Web Preview 的 Static files 模式，從根目錄的 index.html 啟動。也能用一般靜態網站伺服器預覽。請勿直接雙擊 HTML，瀏覽器會限制載入模組和 3D 素材。

這是可編輯的單機試玩版，出戰時會配對一名同路的電腦武將。正式連線對戰請從公開遊戲大廳進入。演武不需要 API 金鑰。使用 Tune 改變視角與視聽提示。Canvas 收錄遊戲設計、素材用途與驗收流程。

app 是介面，lib 是戰場和遊戲規則，server 是 OhMyGame 規則轉接和測試，src/ohmygame 是官方 SDK 的測試及試玩模組，vendor 是預先打包的第三方執行程式。Node 24 可執行 node server/rules.test.ts。

OhMyGame 原始碼來自 WhiteTowerAI/ohmygame。授權載於 ohmygame-LICENSE.txt，版本與檔案雜湊見 src/ohmygame/source.json。其他套件授權見 vendor。圖像與遊戲素材不包含在上述軟體授權內。
`)
execFileSync('zip',['-q','-r',archive,'.'],{cwd:out})
execFileSync('unzip',['-tq',archive])
