import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type pg from 'pg';
import { AuthController } from './auth/auth.controller.js';
import { authRoutes } from './auth/auth.routes.js';
import { AuthService } from './auth/auth.service.js';
import { BcryptPasswordHasher } from './auth/password-hasher.js';
import { JwtTokenService } from './auth/token-service.js';
import { PgUserRepository } from './auth/user.repository.js';
import { PgBookingRepository } from './bookings/booking.repository.js';
import { BookingsController } from './bookings/bookings.controller.js';
import { bookingsRoutes } from './bookings/bookings.routes.js';
import { BookingsService } from './bookings/bookings.service.js';
import { PgEventRepository } from './events/event.repository.js';
import { EventsController } from './events/events.controller.js';
import { eventsRoutes } from './events/events.routes.js';
import { EventsService } from './events/events.service.js';
import { errorHandler } from './shared/error-handler.js';
import type { Clock } from './shared/clock.js';
import { DomainError } from './shared/errors.js';

export interface AuthSettings {
  jwtSecret: string;
  tokenTtlSeconds: number;
  bcryptRounds: number;
}

/** Everything the app needs from outside, so tests can supply their own. */
export interface AppDependencies {
  pool: pg.Pool;
  auth: AuthSettings;
  clock: Clock;
  clientOrigin?: string | undefined;
}

export function createApp({ pool, auth, clock, clientOrigin }: AppDependencies): Express {
  // Composition root: the one place that picks concrete implementations.
  const tokens = new JwtTokenService(auth.jwtSecret, auth.tokenTtlSeconds);
  const authService = new AuthService(
    new PgUserRepository(pool),
    new BcryptPasswordHasher(auth.bcryptRounds),
    tokens,
  );
  const eventsService = new EventsService(new PgEventRepository(pool), clock);
  const bookingsService = new BookingsService(new PgBookingRepository(pool), clock);

  const app = express();
  // First, so every response (errors included) carries the security headers.
  // helmet also removes X-Powered-By.
  app.use(helmet());
  // Responses can be per-user, so no browser or CDN cache may keep them.
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // Only the configured frontend may call from a browser on another origin.
  // An array matches exactly; a plain string would be sent to every caller.
  app.use(cors({ origin: clientOrigin ? [clientOrigin] : false }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(new AuthController(authService)));
  // Before the events router, which authenticates every /api/events path itself.
  app.use('/api', bookingsRoutes(new BookingsController(bookingsService), tokens));
  app.use('/api/events', eventsRoutes(new EventsController(eventsService), tokens));

  // Registered after every route, so it only runs when nothing else matched.
  app.use((req, _res, next) => {
    next(new DomainError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} not found`));
  });

  app.use(errorHandler);

  return app;
}
