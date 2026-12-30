import {DatabaseSync} from 'node:sqlite';
import {check} from './bitcoin.mjs';
export function store(path) {
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS coins(id TEXT PRIMARY KEY,digest TEXT UNIQUE,data TEXT NOT NULL,art BLOB,mime TEXT,created INTEGER,sig TEXT UNIQUE,at INTEGER,mint TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS shares(hash TEXT PRIMARY KEY,swarm TEXT,bug TEXT,k INTEGER,roll INTEGER,header TEXT,at INTEGER,work REAL,best INTEGER,height INTEGER,raw TEXT,state TEXT);
 CREATE INDEX IF NOT EXISTS ix_swarm ON shares(swarm,at);
 CREATE INDEX IF NOT EXISTS ix_pending ON shares(state) WHERE raw IS NOT NULL;`);
 const one=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
 function get(id,pending=false){
  const r=one('SELECT data,sig,at FROM coins WHERE id=?',id);
  check(r&&(pending||r.sig),'Swarm not finalized',404);
  return {...JSON.parse(r.data),sig:r.sig,at:r.at};
 }
 function stats(s,detail=true){
  const now=Date.now(),recent=now-180000;
  const total=one('SELECT COALESCE(sum(work),0) work,count(*) shares FROM shares WHERE swarm=?',s.id);
  const active=one('SELECT COALESCE(sum(work)/180,0) rate,count(DISTINCT bug) bugs FROM shares WHERE swarm=? AND at>=?',s.id,recent);
  const best=one('SELECT best,hash FROM shares WHERE swarm=? ORDER BY hash LIMIT 1',s.id);
  const summary={...s,...total,...active,...best};
  if(!detail)return summary;
  const top=all('SELECT bug,sum(work) work,count(*) shares,max(best) best,min(hash) hash,min(at) first,max(at) seen FROM shares WHERE swarm=? GROUP BY bug ORDER BY work DESC LIMIT 100',s.id);
  for(const b of top)b.height=one('SELECT height FROM shares WHERE hash=?',b.hash).height;
  const hours=all('SELECT (at/3600000)*3600000 t,sum(work) w FROM shares WHERE swarm=? AND at>? GROUP BY t',s.id,now-48*3600000).map(x=>[x.t,x.w]);
  return {...summary,top,hours,blocks:all("SELECT hash,height FROM shares WHERE swarm=? AND state='accepted' ORDER BY height DESC",s.id)};
 }
 return {get,stats,one,all,run,close:()=>db.close(),
  draft({data,digest,image,mime}){
   run('INSERT OR IGNORE INTO coins(id,digest,data,art,mime,created) VALUES(?,?,?,?,?,?)',data.id,digest,JSON.stringify(data),image,mime,Date.now());
   check(get(data.id,true).uri===data.uri,'Conflicting URI',409);
   return {id:data.id,uri:data.uri};
  },
  confirm(s,{sig,at}){
   check(!s.sig||s.sig===sig,'Receipt already bound',409);
   run('UPDATE coins SET sig=?,at=?,mint=? WHERE id=? AND sig IS NULL',sig,at,s.mint,s.id);
   return get(s.id);
  },
  record(a,v){
   run('INSERT OR IGNORE INTO shares VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',v.hash,a.swarm,a.bug,a.k,a.roll,a.header,Date.now(),v.work,v.best,v.height,v.block,v.block?'pending':'work');
   return one('SELECT state,hash FROM shares WHERE hash=?',v.hash);
  }};
}
