import type { NextConfig } from "next";

const apiUrl = process.env.BACKEND_URL

const nextConfig: NextConfig = {
    async rewrites() {
        return [
            {
                source: "/api/auth/:path*",
                destination: `${apiUrl}/api/auth/:path*`,
            },
            {
                source: "/upload",
                destination: `${apiUrl}/upload`,
            }
        ];
    },
};

export default nextConfig;
