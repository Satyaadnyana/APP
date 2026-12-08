import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Foto disajikan langsung dari Supabase Storage (sudah dikompres ke WebP
      // di browser). next/image tidak dipakai supaya tidak ada transformasi ganda.
      "@next/next/no-img-element": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".open-next/**", ".wrangler/**", "worker.ts", "cloudflare-env.d.ts"]),
]);

export default eslintConfig;
