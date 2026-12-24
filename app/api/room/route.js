import {env} from 'cloudflare:workers'
import {advance,action,view,migrateRoom,settle} from '../../../lib/arena.js'
import {applyMoves,command,driveTicks,movement,roomReply,rulesVersion} from '../../../lib/roomwire.js'
const send=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
// One atomic operation per movement or hero order, even when all ten players act at once.
// SQLite supplies the seated player ID. The input only contains steering data.
// An occasional checkpoint bounds journal size and handles expired users.
const append=`UPDATE arena SET rev=rev+1,
 data=json_insert(data,'$.moves[#]',json_set(json(?),'$.id',
 (SELECT json_extract(value,'$.id') FROM json_each(data,'$.players')
 WHERE json_extract(value,'$.key')=? LIMIT 1)))
 WHERE id=1 AND COALESCE(json_array_length(data,'$.moves'),0)<80
 AND json_extract(data,'$.game.winSide')=0
 AND json_extract(data,'$.game.paired')=1
 AND json_extract(data,'$.game.last')>?
 AND EXISTS (SELECT 1 FROM json_each(data,'$.players')
 WHERE json_extract(value,'$.key')=? AND json_extract(value,'$.slot') IS NOT NULL)
 AND NOT EXISTS (SELECT 1 FROM json_each(data,'$.players') WHERE json_extract(value,'$.seen')<?)
 RETURNING rev,data`
function replay(s,events,now,result){
 for(const e of events){
  const p=s.players.find(a=>a.id===e.id)
  if(p)p.seen=Math.max(p.seen,e.at)
 }
 applyMoves(s.game,events,now,result)
 delete s.moves
}
async function save(db,row,s,rev){
 const data=JSON.stringify(s)
 const update=row?db.prepare('UPDATE arena SET rev=?,data=? WHERE id=1 AND rev=?').bind(rev,data,row.rev):
   db.prepare('INSERT OR IGNORE INTO arena(id,rev,data) VALUES(1,?,?)').bind(rev,data)
 return (await update.run()).meta.changes
}
export async function POST(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return send({},415)
 const body=await req.text()
 if(body.length>1024)return send({},413)
 let c
 try{c=JSON.parse(body)}catch{return send({},400)}
 if(!c||typeof c.key!=='string'||!/^[-0-9a-f]{36}$/.test(c.key))return send({},400)
 const db=env.DB,start=Date.now(),input=c.wire===2&&(movement(c)||(c.rules===rulesVersion&&command(c)))
 const reply=(s,rev,now,events,error)=>send({...roomReply(s,c,rev,now,events,error),...(c.wire===2?{work:Date.now()-start}:{})})
 for(let tries=0;tries<12;tries++){
  let row
  if(input){
   const at=Date.now(),id=crypto.randomUUID()
   row=await db.prepare(append).bind(JSON.stringify({...input,at,n:id}),c.key,at-3800,c.key,at-45000).first()
   if(row){
    const s=JSON.parse(row.data),now=Date.now()
    const events=s.moves,checkpoint=s.game.last
    let error
    replay(s,events,now,(e,failed)=>{if(e.n===id)error=failed})
    // The command was already committed. Losing a race to checkpoint
    // it is harmless and must never trigger resubmission of the input.
    if(events.length>=32||now-checkpoint>=1800||s.game.winSide){
     if(await save(db,row,s,row.rev+1))return reply(s,row.rev+1,now,[],error)
    }
    return reply(s,row.rev,now,events,error)
   }
  }
  row=await db.prepare('SELECT * FROM arena WHERE id=1').first()
  const s=row?JSON.parse(row.data):{players:[],game:null}
  const upgrading=s.game&&!s.game.paired&&!s.game.winSide
  migrateRoom(s)
  const now=Date.now(),user=s.players.find(a=>a.key===c.key)
  if(!user&&c.type==='sync')return send({count:s.players.filter(a=>now-a.seen<45000).length,rev:row?.rev||0,now})
  const checkpoint=s.game?.last
  const events=s.moves||[]
  if(events.length)replay(s,events,events.at(-1).at)
  // Recent matches for the lobby list. Write a finished match first so it shows up right away.
  if(c.type==='history'){
   if(settle(s,now)&&!await save(db,row,s,(row?.rev||0)+1))continue
   return send({history:(s.history||[]).slice(-20).reverse(),now})
  }
  const expired=s.players.some(p=>now-p.seen>45000)
  const idle=!s.game||s.game.winSide
  if(c.type==='sync'&&!upgrading&&!expired&&now-user.seen<4000){
   if(c.wire===2&&(idle||now-checkpoint<1800)&&events.length<32){
    advance(s,now)
    return reply(s,row.rev,now,events)
   }
   if(c.wire!==2&&!events.length&&(idle||now-s.game.last<100))
    return send(c.knownRev===row.rev?{unchanged:true,rev:row.rev}:{...view(s,c.key),rev:row.rev})
  }
  advance(s,now)
  const error=action(s,c.key,c,now,input?driveTicks:6),rev=(row?.rev||0)+1
  if(await save(db,row,s,rev))return reply(s,rev,now,[],error)
 }
 return send({error:'連線忙碌，請重試'},503)
}
