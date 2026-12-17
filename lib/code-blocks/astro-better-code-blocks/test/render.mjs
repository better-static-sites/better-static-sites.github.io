// load .astro files through Astro's Vite config and render them with the container API
import { experimental_AstroContainer } from 'astro/container';
import { getViteConfig } from 'astro/config';
import { createServer } from 'vite';

export async function createRenderer(root) {
  const config = await getViteConfig({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' }, { root, logLevel: 'silent' })({ command: 'serve', mode: 'test' });
  const server = await createServer(config);
  const container = await experimental_AstroContainer.create();
  return {
    load: async (file) => (await server.ssrLoadModule(file)).default,
    render: (component, options) => container.renderToString(component, options),
    close: () => server.close(),
  };
}
