import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // components/ui: componentes vendorizados (estilo shadcn), mantidos próximos
  // do original. O metro-map-gallery guarda o valor mais recente de callbacks
  // em refs durante a renderização, padrão que a regra do React Compiler
  // recusa; o compilador não está ligado neste projeto.
  {
    files: ["components/ui/**"],
    rules: {
      "react-hooks/refs": "off",
      "react-hooks/exhaustive-deps": "off",
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
