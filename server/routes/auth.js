import { Router } from 'express';
import { body } from 'express-validator';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/helpers.js';

const router = Router();

const cookieOptions = () => ({
  httpOnly: true, // JS cannot read the token -> mitigates XSS token theft
  sameSite: 'lax', // blocks cross-site POSTs -> mitigates CSRF
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

function sendAuth(res, status, user, message) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  res.cookie('token', token, cookieOptions()).status(status).json({ message, token, user: user.toSafe() });
}

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false }),
    body('password')
      .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
      .custom((v) => /[A-Za-z]/.test(v) && /\d/.test(v)).withMessage('Password needs at least one letter and one number'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    if (await User.exists({ email })) throw new AppError('Email is already registered', 409);
    const user = await User.create({ name, email, password }); // role can never come from the client
    sendAuth(res, 201, user, 'Registration successful');
  })
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false }),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+password');
    // same message for unknown email and wrong password (prevents account enumeration)
    if (!user || !(await user.comparePassword(req.body.password))) {
      throw new AppError('Invalid email or password', 401);
    }
    sendAuth(res, 200, user, 'Login successful');
  })
);

router.post('/logout', (_req, res) => {
  res.clearCookie('token', { ...cookieOptions(), maxAge: undefined }).json({ message: 'Logged out' });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toSafe() }));

export default router;
