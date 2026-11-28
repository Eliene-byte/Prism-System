import { createSchoolApi } from './api.mjs';
export default function school() {
  const install = (server) => {
    const api = createSchoolApi();
    server.middlewares.use((req, res, next) => {
      void api.handle(req, res, next);
    });
    server.httpServer?.once('close', api.close);
  };
  return { name: 'prisma-school', configureServer: install, configurePreviewServer: install };
}
