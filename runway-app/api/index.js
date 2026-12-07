// Vercel function: every /api/* request is rewritten here (see vercel.json).
export { handle as default } from '../server/api.js';
