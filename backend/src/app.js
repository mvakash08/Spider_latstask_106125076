// Builds the Express app (kept separate from server.js so tests can use it).
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { router } from './routes/index.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind the nginx / Vite proxy, for correct rate limiting
  app.use(helmet());
  app.use(express.json({ limit: '200kb' }));
  // Requests without a body still get an empty object.
  app.use((req, res, next) => {
    req.body ??= {};
    next();
  });
  app.use('/api', router);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
