/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" only on the Vercel production build; see vite.config.ts. */
  readonly VITE_SEO_INDEXABLE: "true" | "false";
  /** "true" when recharges are on sale (AETEA-AI#174). Set with the backend's AETEA_PAYG_ENABLED. */
  readonly VITE_PAYG_ENABLED?: string;
}
