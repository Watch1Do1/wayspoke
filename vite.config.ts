import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function weatherApiDevPlugin(): Plugin {
  const attach = (server: {middlewares: {use: Function}; ssrLoadModule: (id: string) => Promise<Record<string, unknown>>}) => {
    server.middlewares.use(async (req: {url?: string; method?: string}, res: {
      statusCode: number;
      setHeader: (k: string, v: string) => void;
      end: (body?: string | Buffer) => void;
    }, next: () => void) => {
      const rawUrl = req.url ?? '';
      if (!rawUrl.startsWith('/api/weather')) {
        next();
        return;
      }
      try {
        const mod = await server.ssrLoadModule('/api/weather.ts');
        const handler = mod.GET as ((request: Request) => Promise<Response>) | undefined;
        if (!handler) {
          res.statusCode = 500;
          res.end(JSON.stringify({error: 'Weather handler missing'}));
          return;
        }
        const request = new Request(new URL(rawUrl, 'http://localhost'), {
          method: req.method ?? 'GET',
        });
        const response = await handler(request);
        res.statusCode = response.status;
        response.headers.forEach((value, key) => {
          res.setHeader(key, value);
        });
        const buf = Buffer.from(await response.arrayBuffer());
        res.end(buf);
      } catch (err) {
        console.error('Local weather API failed', err);
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({error: 'Weather is unavailable right now'}));
      }
    });
  };

  return {
    name: 'wayspoke-weather-api',
    configureServer: attach,
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), weatherApiDevPlugin()],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
