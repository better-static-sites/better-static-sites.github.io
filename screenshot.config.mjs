export default {
  baseUrl: 'http://localhost:4000',
  outputDir: 'public/img/screenshots',

  window: { width: 1200, height: 800 },
  // a pinned Linux browser in Docker renders the same on macOS and CI
  browser: 'webkit',
  browserContainer: true,

  // capture light and dark images; the site sets html.dark whenever it shows dark
  colorScheme: 'both',
  darkMode: 'class',
  lightbox: true,

  chrome: {
    style:    'macos',
    renderIn: 'css',
    showUrl:  true,
    theme:    'light',
    baseUrl:  'https://better-static-sites.github.io',
  },

  docker: {
    compose: 'screenshots/docker-compose.yml',
    service: 'bss-docs',
    healthcheck: {
      url:      'http://localhost:4000/',
      timeout:  60000,
      interval: 3000,
    },
  },
};
