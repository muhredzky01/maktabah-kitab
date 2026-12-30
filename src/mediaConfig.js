const viteEnv = import.meta.env ?? {};

export const MEDIA_BASE_URL =
  viteEnv.VITE_MEDIA_BASE_URL ||
  (viteEnv.DEV ? "http://127.0.0.1:8787" : "https://maktabah-emsile-media.maktabahkitab.workers.dev");

export const COURSE_MEDIA_BASE_URL =
  viteEnv.VITE_COURSE_MEDIA_BASE_URL ||
  (viteEnv.DEV ? "http://127.0.0.1:8787" : "");

export const KITAP_MEDIA_BASE_URL =
  viteEnv.VITE_KITAP_MEDIA_BASE_URL ||
  (viteEnv.DEV ? "http://127.0.0.1:8788" : "");

export const KITAP_PRIMARY_MEDIA_BASE_URL =
  viteEnv.VITE_KITAP_PRIMARY_MEDIA_BASE_URL || "";

export const KITAP_THIRD_MEDIA_BASE_URL =
  viteEnv.VITE_KITAP_THIRD_MEDIA_BASE_URL ||
  "https://maktabah-kitab-media-third.maktabahkitab.workers.dev";
