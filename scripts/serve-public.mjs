// HTTPS front door for a self-hosted build: PUBLIC_PATH opens the game and
// root-absolute assets and /api/room pass through to `npm start` on loopback.
import https from 'node:https'
import http from 'node:http'
import {readFileSync} from 'node:fs'
const {TLS_CERT,TLS_KEY,PUBLIC_PORT=4200,PUBLIC_PATH='/121c',ORIGIN_PORT=8790}=process.env
const agent=new http.Agent({keepAlive:true,maxSockets:128})
const reply=(res,status,headers={})=>{res.writeHead(status,headers);res.end()}
https.createServer({cert:readFileSync(TLS_CERT),key:readFileSync(TLS_KEY)},(req,res)=>{
 let url,path
 try{url=new URL(req.url,'https://game.invalid');path=decodeURIComponent(url.pathname)}catch{return reply(res,400)}
 // Wrangler's local debugging endpoints can read and write the database.
 if(/^[\\/]*cdn-cgi([\\/]|$)/i.test(path)||path.includes('..')||path.includes('%'))return reply(res,404)
 if(!['GET','HEAD'].includes(req.method)&&!(req.method==='POST'&&path==='/api/room'))return reply(res,405)
 if(path==='/')return reply(res,302,{location:PUBLIC_PATH+url.search})
 const target=path===PUBLIC_PATH||path===PUBLIC_PATH+'/'?'/':url.pathname
 const up=http.request({host:'127.0.0.1',port:ORIGIN_PORT,agent,method:req.method,path:target+url.search,headers:req.headers},r=>{
  res.writeHead(r.statusCode,r.headers);r.pipe(res)
 })
 up.on('error',()=>res.headersSent?res.destroy():reply(res,502))
 res.on('close',()=>up.destroy())
 req.pipe(up)
}).listen(Number(PUBLIC_PORT),'0.0.0.0',()=>console.log('Serving '+PUBLIC_PATH+' on port '+PUBLIC_PORT))
