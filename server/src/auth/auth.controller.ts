import type { Request, Response } from 'express';
import type { AuthService, RegisterInput } from './auth.service.js';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  // Arrow properties keep `this` bound when Express calls them as plain functions.
  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.register(req.body as RegisterInput);
    res.status(201).json(result);
  };
}
