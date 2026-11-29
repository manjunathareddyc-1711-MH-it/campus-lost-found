import { Router } from 'express';
import { body, param } from 'express-validator';
import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/helpers.js';

const router = Router();
router.use(requireAuth);

const mongoId = (name) => param(name).isMongoId().withMessage('Invalid id');

/* Submit a claim on an item */
router.post(
  '/',
  [
    body('itemId').isMongoId().withMessage('Invalid item id'),
    body('message').trim().isLength({ min: 10, max: 500 }).withMessage('Explain your claim in 10-500 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findById(req.body.itemId);
    if (!item) throw new AppError('Item not found', 404);
    if (item.status !== 'open') throw new AppError('This item is no longer open for claims', 409);
    if (item.reporter.equals(req.user._id)) throw new AppError('You cannot claim your own listing', 403);
    const claim = await Claim.create({ item: item._id, claimant: req.user._id, message: req.body.message });
    res.status(201).json({ message: 'Claim submitted', claim });
  })
);

/* My claims */
router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const claims = await Claim.find({ claimant: req.user._id })
      .sort({ createdAt: -1 })
      .populate('item', 'title type status image');
    res.json({ claims });
  })
);

/* Claims received on items I reported */
router.get(
  '/received',
  asyncHandler(async (req, res) => {
    const ids = await Item.find({ reporter: req.user._id }).distinct('_id');
    const claims = await Claim.find({ item: { $in: ids } })
      .sort({ status: 1, createdAt: -1 })
      .populate('item', 'title type status')
      .populate('claimant', 'name email');
    res.json({ claims });
  })
);

/* Claims for one item (item owner or admin) */
router.get(
  '/item/:itemId',
  mongoId('itemId'),
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.itemId);
    if (!item) throw new AppError('Item not found', 404);
    if (!item.reporter.equals(req.user._id) && req.user.role !== 'admin') {
      throw new AppError('Only the listing owner can view its claims', 403);
    }
    const claims = await Claim.find({ item: item._id }).sort({ createdAt: -1 }).populate('claimant', 'name email');
    res.json({ claims });
  })
);

/* Approve / reject */
router.patch(
  '/:id/status',
  [
    mongoId('id'),
    body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected'),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Note max 300 characters'),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new AppError('Claim not found', 404);
    const item = await Item.findById(claim.item);
    if (!item) throw new AppError('Related item no longer exists', 404);
    if (!item.reporter.equals(req.user._id) && req.user.role !== 'admin') {
      throw new AppError('Only the listing owner or an admin can review claims', 403);
    }
    if (claim.status !== 'pending') throw new AppError(`Claim is already ${claim.status}`, 409);

    const { status, note } = req.body;
    if (status === 'approved') {
      if (item.status !== 'open') throw new AppError('Item is not open any more', 409);
      item.status = 'claimed';
      await item.save();
      // every other pending claim on this item is auto-rejected
      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: 'pending' },
        { status: 'rejected', reviewNote: 'Another claim was approved', reviewedBy: req.user._id, reviewedAt: new Date() }
      );
    }
    Object.assign(claim, { status, reviewNote: note || '', reviewedBy: req.user._id, reviewedAt: new Date() });
    await claim.save();
    res.json({ message: `Claim ${status}`, claim });
  })
);

/* Withdraw my pending claim */
router.delete(
  '/:id',
  mongoId('id'),
  validate,
  asyncHandler(async (req, res) => {
    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new AppError('Claim not found', 404);
    if (!claim.claimant.equals(req.user._id)) throw new AppError('You can only withdraw your own claims', 403);
    if (claim.status !== 'pending') throw new AppError('Only pending claims can be withdrawn', 409);
    await claim.deleteOne();
    res.json({ message: 'Claim withdrawn' });
  })
);

export default router;
