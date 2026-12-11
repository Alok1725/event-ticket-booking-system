import type { Request, Response } from 'express';
import type { NewEvent } from './event.js';
import type { EventsService } from './events.service.js';

type EventBody = Omit<NewEvent, 'startsAt'> & { startsAt: string };

export class EventsController {
  constructor(private readonly service: EventsService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as EventBody;
    const event = await this.service.create({ ...body, startsAt: new Date(body.startsAt) });
    res.status(201).json({ event });
  };
}
