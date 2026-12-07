import { Router } from 'express';
import { authenticateUser } from '../../middleware/authenticate.js';
import { csrfProtection, loginRateLimiter } from '../../middleware/security.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { getMe, login, logout, refresh } from './auth.controller.js';
import { loginSchema } from './auth.validation.js';

const router = Router();

router.post('/login', loginRateLimiter, validateRequest({ body: loginSchema }), login);
router.post('/refresh', csrfProtection, refresh);
router.post('/logout', csrfProtection, logout);
router.get('/me', authenticateUser, getMe);

export default router;
