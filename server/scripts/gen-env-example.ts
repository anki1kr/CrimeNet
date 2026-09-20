import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { envSchema } from '../src/env.js';

const examplePath = path.join(process.cwd(), '../.env.example');

let exampleContent = '';
const shape = (envSchema as any)._def.typeName === 'ZodEffects' ? (envSchema as any).innerType().shape : (envSchema as any).shape;

for (const key of Object.keys(shape)) {
    exampleContent += key + '=\n';
}

fs.writeFileSync(examplePath, exampleContent);
console.log('.env.example generated');

