import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
const repo=fileURLToPath(new URL('..',import.meta.url));
const here=fileURLToPath(new URL('.',import.meta.url));
export default defineConfig({
 root:here,
 publicDir:repo+'/public',
 plugins:[react()],
 resolve:{alias:{'@':repo,'next/dynamic':here+'/dynamic.tsx'}},
 build:{outDir:repo+'/dist/playtest',emptyOutDir:true,target:'es2022'},
});
