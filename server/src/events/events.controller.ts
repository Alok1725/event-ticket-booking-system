import type { Request, Response } from 'express';
import { parse, parseIdParam } from '../shared/validate.js';
import { createEventSchema, updateEventSchema } from './events.schemas.js';
import type { EventsService } from './events.service.js';

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.service.create(parse(createEventSchema, req.body));
    res.status(201).json({ event });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = parseIdParam(req.params);
    const event = await this.service.update(id, parse(updateEventSchema, req.body));
    res.json({ event });
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    res.json({ events: await this.service.listUpcoming() });
  };
}
