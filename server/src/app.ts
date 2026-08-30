import express from 'express'
import cors from 'cors'
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth";
import 'dotenv/config'
import type {Request,Response} from 'express'

const app = express();
const PORT = process.env.PORT

app.all('/api/auth/{*any}', toNodeHandler(auth));

// Mount body-parsing middleware after the Better Auth handler.
app.use(express.json());
app.use(express.urlencoded({extended:true}))
app.use(cors({
    credentials:true,
    origin:"*"
}))

app.get('/health',(req:Request,res:Response) => {
  res.status(200).json({health:"ok"})
})

app.listen(PORT, () => {
    console.log(`Better Auth app listening on PORT ${PORT}`);
});