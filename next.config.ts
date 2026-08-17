import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  // /api/fitting/products 는 public/products 폴더를 직접 읽는다.
  // 배포 시 함수 번들에 그 폴더가 포함되지 않으면 목록이 항상 비어 보이므로 명시한다.
  outputFileTracingIncludes: {
    "/api/fitting/products": ["./public/products/**"],
  },
};

export default nextConfig;
