import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import  prisma  from "./db.js"; // your prisma client instance
import 'dotenv/config'

const clientURL = process.env.BETTER_AUTH_URL || 'http://localhost:3000'

export const auth = betterAuth({
      baseURL:process.env.BETTER_AUTH_URL,
      secret:process.env.BETTER_AUTH_SECRET,
      trustedOrigins:[clientURL],
    database: prismaAdapter(prisma, {
        provider: "postgresql", // or "mysql", "sqlite", ...etc
    }),
    socialProviders:{
        google:{
            clientId:process.env.GOOGLE_CLIENT_ID!,
            clientSecret:process.env.GOOGLE_CLIENT_SECRET!
        }
    }
});