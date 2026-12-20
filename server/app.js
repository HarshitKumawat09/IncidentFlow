import express from 'express'
import { ObjectId } from 'mongodb'
import { change, RequestError } from '../src/incident.js'

export function createApp(incidents) {
  const app=express()
  app.disable('x-powered-by')
  app.use(express.json({limit:'16kb'}))
  app.use(express.static('dist'))

  // Forward rejected promises to Express 4's error handler.
  const route=handler=>(req,res,next)=>Promise.resolve(handler(req,res)).catch(next)
  const api='/api/incidents'
  app.get(api,route(async(req,res)=>{
    res.json(await incidents.find({}).sort({createdAt:-1}).toArray())
  }))
  app.post(api,route(async(req,res)=>{
    const item=change(req.body)
    const result=await incidents.insertOne(item)
    res.status(201).json({...item,_id:result.insertedId})
  }))

  app.param('id',(req,res,next,id)=>{
    if(!ObjectId.isValid(id)) return next(new RequestError('Invalid incident ID.'))
    req.incidentId=new ObjectId(id)
    next()
  })
  app.put(api+'/:id',route(async(req,res)=>{
    const _id=req.incidentId
    const before=await incidents.findOne({_id})
    if(!before) throw new RequestError('Incident not found.',404)
    const item=change(req.body,before)
    // Compare and swap prevents two open tabs from overwriting each other's notes.
    const result=await incidents.replaceOne({_id,version:before.version},item)
    if(!result.matchedCount) throw new RequestError('Another update was saved. Refresh and retry.',409)
    res.json({...item,_id})
  }))
  app.delete(api+'/:id',route(async(req,res)=>{
    const version=Number(req.query.version)
    if(!Number.isSafeInteger(version)||version<1) throw new RequestError('Version is required.')
    const result=await incidents.deleteOne({_id:req.incidentId,version})
    if(!result.deletedCount) throw new RequestError('Incident changed or removed. Refresh and retry.',409)
    res.sendStatus(204)
  }))
  app.use((req,res)=>res.status(404).json({error:'Route not found.'}))
  app.use((error,req,res,next)=>{
    const status=error.status||500
    const message=error instanceof RequestError ? error.message :
      status===413?'Request too large.':status===400?'Invalid JSON.':'Database unavailable. Please retry.'
    res.status(status).json({error:message})
  })
  return app
}
