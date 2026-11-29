import { Router } from 'express';
import { body, param } from 'express-validator';
import User from '../models/User.js';
import Item from '../models/Item.js';
import Claim from '../models/Claim.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
const group = (field) => [{ $group: { _id: `$${field}`, n: { $sum: 1 } } }];

/* Statistics for the dashboard charts */
router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const since = new Date();
    since.setDate(since.getDate() - 13);
    since.setHours(0, 0, 0, 0);

    const [users, items, byType, byStatus, byCategory, claimsByStatus, perDay] = await Promise.all([
      User.countDocuments(),
      Item.countDocuments(),
      Item.aggregate(group('type')),
      Item.aggregate(group('status')),
      Item.aggregate(group('category')),
      Claim.aggregate(group('status')),
      Item.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const status = toMap(byStatus);
    res.json({
      users,
      items,
      byType: toMap(byType),
      byStatus: status,
      byCategory: toMap(byCategory),
      claimsByStatus: toMap(claimsByStatus),
      perDay: toMap(perDay),
      recoveryRate: items ? Math.round((((status.resolved || 0) + (status.claimed || 0)) / items) * 100) : 0,
    });
  })
);

router.get(
  '/claims',
  asyncHandler(async (_req, res) => {
    const claims = await Claim.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('item', 'title type status')
      .populate('claimant', 'name email');
    res.json({ claims });
  })
);

router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    res.json({ users: await User.find().sort({ createdAt: -1 }).limit(200) });
  })
);

router.patch(
  '/users/:id/role',
  [param('id').isMongoId(), body('role').isIn(['user', 'admin']).withMessage('Invalid role')],
  validate,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user._id.toString()) throw new AppError('You cannot change your own role', 400);
    const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true });
    if (!user) throw new AppError('User not found', 404);
    res.json({ message: 'Role updated', user: user.toSafe() });
  })
);

export default router;
