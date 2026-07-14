'use client';

// Thin re-export: the globe implementation now lives in ./globe/* (split
// from this file for maintainability). page.tsx imports @/components/Globe3D,
// so this module keeps that path stable by forwarding the default export.
export { default } from './globe';
