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
                source: "/api/evidence/:path*",
                destination: `${apiUrl}/api/evidence/:path*`,
            },
            {
                source: "/api/invited-users/:path*",
                destination: `${apiUrl}/api/invited-users/:path*`,
            },
        ];
    },
};

export default nextConfig;
