import type { NextConfig } from "next";
const config: NextConfig = {
  // The register route reads data/register.csv at runtime; make sure the file ships with the serverless function.
  outputFileTracingIncludes: { "/api/register": ["./data/register.csv"] },
};
export default config;
