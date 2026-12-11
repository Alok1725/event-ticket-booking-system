import type { Request, Response } from 'express';
import { currentUser } from '../auth/authenticate.js';
import { parse, parseIdParam } from '../shared/validate.js';
import { bookTicketsSchema } from './bookings.schemas.js';
import type { BookingsService } from './bookings.service.js';

export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const eventId = parseIdParam(req.params);
    const { tickets } = parse(bookTicketsSchema, req.body);
    const booking = await this.service.book({ userId: currentUser(req).id, eventId, tickets });
    res.status(201).json({ booking });
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    res.json({ bookings: await this.service.listForUser(currentUser(req).id) });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const bookingId = parseIdParam(req.params);
    const booking = await this.service.cancel({ bookingId, userId: currentUser(req).id });
    res.json({ booking });
  };
}
