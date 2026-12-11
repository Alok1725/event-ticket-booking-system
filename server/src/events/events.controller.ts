import type { Request, Response } from 'express';
import { parse, parseIdParam } from '../shared/validate.js';
import {
  addSeatsSchema,
  createEventSchema,
  parseEventUpdate,
  searchEventsSchema,
} from './events.schemas.js';
import type { EventsService } from './events.service.js';

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.service.create(parse(createEventSchema, req.body));
    res.status(201).json({ event });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = parseIdParam(req.params);
    const event = await this.service.update(id, parseEventUpdate(req.body));
    res.json({ event });
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    await this.service.delete(parseIdParam(req.params));
    res.status(204).end();
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const id = parseIdParam(req.params);
    const { seats } = parse(addSeatsSchema, req.body);
    res.json({ event: await this.service.addSeats(id, seats) });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    res.json({ events: await this.service.search(parse(searchEventsSchema, req.query)) });
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    res.json({ events: await this.service.listUpcoming() });
  };
}
