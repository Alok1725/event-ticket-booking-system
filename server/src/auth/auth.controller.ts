import type { Request, Response } from 'express';
import { parse } from '../shared/validate.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  // Arrow properties keep `this` bound when Express calls them as plain functions.
  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.register(parse(registerSchema, req.body));
    res.status(201).json(result);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.login(parse(loginSchema, req.body));
    res.json(result);
  };
}
