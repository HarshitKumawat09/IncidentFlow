import {test} from 'node:test'
import assert from 'node:assert/strict'
import {change} from '../src/incident.js'
import {deadline,overdue} from '../src/workflow.js'
import {createApp} from './app.js'
import {IncomingMessage,ServerResponse} from 'node:http'
import {Socket} from 'node:net'

const report={title:'Gateway unavailable',description:'All requests fail.',service:'API',status:'Open',priority:'High'}
const opened=change(report,null,'2026-01-01T00:00:00Z')

test('requires real input and rejects unknown priorities',()=>{
  for(const bad of [{title:'     '},{priority:'constructor'},{owner:{}},{service:'a'},{description:''},{status:'Resolved'}]){
    assert.throws(()=>change({...report,...bad}))
  }
})
test('SLA expires at the exact boundary and reprioritising keeps the original clock',()=>{
  const due=Date.parse('2026-01-01T04:00:00Z')
  assert.equal(deadline(opened),due)
  assert.equal(overdue(opened,due-1),false)
  assert.equal(overdue(opened,due),true)
  assert.equal(deadline(change({...opened,priority:'Critical'},opened)),due-3*3600000)
})
test('cannot skip stages, omit resolution notes or edit closed incidents',()=>{
  assert.throws(()=>change({...opened,status:'Monitoring'},opened))
  const investigating=change({...opened,status:'Investigating'},opened)
  const monitoring=change({...investigating,status:'Monitoring'},investigating)
  assert.throws(()=>change({...monitoring,status:'Resolved',note:' '},monitoring))
  const resolved=change({...monitoring,status:'Resolved',note:'Restored gateway'},monitoring)
  assert.equal(resolved.history.length,4)
  assert.equal(overdue(resolved,Infinity),false)
  assert.throws(()=>change({...resolved,note:'Oops'},resolved))
})
test('rejects stale edits and no-op saves',()=>{
  assert.throws(()=>change({...opened,version:0,note:'old'},opened),{status:409})
  assert.throws(()=>change(opened,opened))
  assert.equal(change({...opened,note:'Checking logs'},opened).history[0].note,'Checking logs')
})

// Drive Express in process without opening a TCP port.
function send(app,method,path='',body){
  const req=new IncomingMessage(new Socket())
  req.method=method
  req.url='/api/incidents'+path
  if(body){
    const json=JSON.stringify(body)
    req.headers={'content-type':'application/json','content-length':String(Buffer.byteLength(json))}
    req.push(Buffer.from(json))
  }
  req.push(null)
  const res=new ServerResponse(req)
  return new Promise((resolve,reject)=>{
    res.end=data=>{
      try{resolve([res.statusCode,data?JSON.parse(data.toString()):null])}
      catch(error){reject(error)}
    }
    app(req,res)
  })
}
test('Express handles CRUD, validation, conflicts and database errors',async()=>{
  let row
  const app=createApp({
    insertOne(item){row={...item,_id:'123456789123456789123456'};return {insertedId:row._id}},
    find(){return {sort:()=>({toArray:()=>row?[row]:[]})}},
    findOne(){return row},
    replaceOne(filter,item){row={...item,_id:row._id};return {matchedCount:1}},
    deleteOne({version}){
      if(row.version!==version) return {deletedCount:0}
      row=null
      return {deletedCount:1}
    }
  })
  assert.equal((await send(app,'POST','',{}))[0],400)
  const [code,item]=await send(app,'POST','',report)
  assert.equal(code,201)
  const path='/'+item._id
  assert.deepEqual(await send(app,'GET'),[200,[item]])
  assert.equal((await send(app,'PUT',path,{...item,owner:'Dev'}))[1].owner,'Dev')
  assert.equal((await send(app,'PUT',path,{...item,owner:'Sam'}))[0],409)
  assert.equal((await send(app,'DELETE',path+'?version=1'))[0],409)
  assert.equal((await send(app,'DELETE',path+'?version=2'))[0],204)
  assert.deepEqual(await send(app,'GET'),[200,[]])
  assert.equal((await send(app,'PUT',path,item))[0],404)
  assert.equal((await send(app,'DELETE','/bad'))[0],400)
  const broken=createApp({find(){throw new Error('private details')}})
  assert.deepEqual(await send(broken,'GET'),[500,{error:'Database unavailable. Please retry.'}])
})
