import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

export default function config(phase) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    for (const name of ["NEXT_PUBLIC_API_BASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]) {
      if (!process.env[name]) throw new Error(`Missing required build environment variable: ${name}`);
    }
  }
  return {
    images: { deviceSizes: [640, 960, 1280, 1600, 1920], imageSizes: [160, 240, 320, 480] },
    experimental: { staleTimes: { dynamic: 0, static: 30 } },
  };
}
