import express from 'express'
import cors from 'cors'
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth";
import 'dotenv/config'
import type {Request,Response} from 'express'
import { inngest } from "./inngest/client.js";
import { functions } from "./inngest/index.js";
import { serve } from 'inngest/express';
import * as inngestEventTypes from './inngest/types'
import {errorHandler} from './middleware/error-handler.middleware.js'
import {uploadSinglePdf} from './middleware/upload.middleware.js'

const app = express();
const PORT = process.env.PORT

app.all('/api/auth/{*any}', toNodeHandler(auth));

// Mount body-parsing middleware after the Better Auth handler.
app.use(express.json());
app.use("/api/inngest", serve({ client: inngest, functions }));
app.use(express.urlencoded({extended:true}))
app.use(cors({
    credentials:true,
    origin:"*"
}))

app.get('/health',async (req:Request,res:Response) => {
    const input = {
        sourceId:"source/created",
        workspaceId:"hello"
    }
      await inngest.send(inngestEventTypes.sourceCreated.create(input)); // demo
  return res.status(200).json({health:"ok"})
})

app.post('/upload',uploadSinglePdf,async(req: Request, res: Response) => {
 console.log(req.file)
 res.status(201).json({status:"file uploaded"})
})

app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Better Auth app listening on PORT ${PORT}`);
});