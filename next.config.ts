import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Ro'yxatda to'liq rasm emas, ekranga mos kichik nusxa yuklanadi (nusxalar diskda keshlanadi, bazadagi asl rasm o'zgarmaydi)
  images: {
    localPatterns: [{ pathname: "/api/images/**", search: "" }],
    deviceSizes: [640, 828, 1080],
    imageSizes: [128, 256, 384],
    maximumDiskCacheSize: 1_000_000_000,
    // Namuna (seed) rasmlari SVG. Bot faqat JPEG yuklaydi; standart CSP va "attachment" sarlavhalari saqlanadi
    dangerouslyAllowSVG: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
