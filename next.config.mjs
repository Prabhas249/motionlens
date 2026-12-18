/** @type {import('next').NextConfig} */
const nextConfig = {
  // Vercel's serverless runtime has no ffmpeg. Keep ffmpeg-static external (don't
  // bundle its JS) AND force its binary to be traced into the function bundle so
  // storyboard frames, motion-energy and clip compression run in production.
  // sharp ships platform-specific native binaries as optional dependencies
  // (@img/sharp-linux-x64). Left to the bundler they can be dropped from the
  // function, and a route that imports sharp then fails to evaluate at all.
  serverExternalPackages: ["ffmpeg-static", "@sparticuz/chromium", "puppeteer-core", "@puppeteer/browsers", "sharp"],
  outputFileTracingIncludes: {
    "/api/analyze": ["./node_modules/ffmpeg-static/**", "./node_modules/sharp/**", "./node_modules/@img/**"],
    // The health probe imports sharp itself to prove the binary is present, so
    // it needs the same packages traced into its own function.
    "/api/health": ["./node_modules/sharp/**", "./node_modules/@img/**"],
    // analyze_url records pages with headless chromium, then assembles the mp4
    // with ffmpeg — both binaries must ride along in the MCP function bundle.
    "/api/mcp": ["./node_modules/ffmpeg-static/**", "./node_modules/@sparticuz/chromium/**"],
    // The dashboard films pages the same way.
    "/api/record-url": ["./node_modules/ffmpeg-static/**", "./node_modules/@sparticuz/chromium/**"],
  },
  // Old placeholder pages point somewhere real.
  async redirects() {
    return [
      { source: "/careers", destination: "/about", permanent: true },
      { source: "/multi-agent-workflows", destination: "/integrations", permanent: true },
      { source: "/community", destination: "https://github.com/Prabhas249/motionlens", permanent: false },
    ];
  },
};
export default nextConfig;
