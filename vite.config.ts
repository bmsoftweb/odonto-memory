import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => ({
  // Versão do package.json no rodapé da tela de login
  define: {
    __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8')).version),
  },
  server: {
    // Porta de HMR distinta das dos outros projetos (24678, 24679 no crmweb, 24680 no bm-odonto)
    hmr: process.env.DISABLE_HMR === 'true' ? false : { port: 24681 },
  },
}));
