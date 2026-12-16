import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { resolveBackendUrl } from "./lib/config/backend-url";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const apiUrl = resolveBackendUrl(process.env.BACKEND_URL);

const nextConfig: NextConfig = {
    // Self-contained server bundle (.next/standalone) used by the Dockerfile.
    output: "standalone",
    async rewrites() {
        return [
            {
                source: "/api/:path*",
                destination: `${apiUrl}/api/:path*`,
            },
        ];
    },
};

export default withNextIntl(nextConfig);
