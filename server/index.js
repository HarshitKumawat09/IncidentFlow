import { MongoClient } from 'mongodb'
import { createApp } from './app.js'

const client=new MongoClient(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/incidentflow',{serverSelectionTimeoutMS:5000})
const port=Number(process.env.PORT||4173)
try {
  await client.connect()
  const incidents=client.db().collection('incidents')
  await incidents.createIndex({createdAt:-1})
  const server=createApp(incidents).listen(port,'127.0.0.1',()=>{
    console.log('IncidentFlow at http://127.0.0.1:'+port)
  })
  for(const signal of ['SIGINT','SIGTERM']){
    process.once(signal,()=>server.close(()=>client.close()))
  }
} catch {
  console.error('Cannot initialise MongoDB. Check MONGO_URI, database access and the MongoDB service.')
  await client.close()
  process.exitCode=1
}
