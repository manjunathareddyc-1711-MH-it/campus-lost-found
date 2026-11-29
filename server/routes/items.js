import { Router } from 'express';
import { body, query, param } from 'express-validator';
import Item, { CATEGORIES, BUILDINGS } from '../models/Item.js';
import Claim from '../models/Claim.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler, escapeRegex, removeImage } from '../utils/helpers.js';

const router = Router();

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  date_desc: { date: -1 }, // custom feature: sort by the date the item was lost/found
  date_asc: { date: 1 },
};

const optional = { values: 'falsy' };

const listRules = [
  query('type').optional(optional).isIn(['lost', 'found']).withMessage('Invalid type'),
  query('category').optional(optional).isIn(CATEGORIES).withMessage('Invalid category'),
  query('building').optional(optional).isIn(BUILDINGS).withMessage('Invalid building'),
  query('status').optional(optional).isIn(['open', 'claimed', 'resolved', 'all']).withMessage('Invalid status'),
  query('sort').optional(optional).isIn(Object.keys(SORTS)).withMessage('Invalid sort option'),
  query('page').optional(optional).isInt({ min: 1 }).withMessage('page must be >= 1'),
  query('limit').optional(optional).isInt({ min: 1, max: 50 }).withMessage('limit must be 1-50'),
  query('q').optional(optional).isString().isLength({ max: 100 }).withMessage('Search text too long'),
  query('location').optional(optional).isString().isLength({ max: 100 }).withMessage('Location too long'),
];

const itemRules = [
  body('type').isIn(['lost', 'found']).withMessage('Type must be lost or found'),
  body('title').trim().isLength({ min: 3, max: 80 }).withMessage('Title must be 3-80 characters'),
  body('category').isIn(CATEGORIES).withMessage('Choose a valid category'),
  body('description').trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be 10-1000 characters'),
  body('location').trim().isLength({ min: 2, max: 100 }).withMessage('Location must be 2-100 characters'),
  body('building').optional(optional).isIn(BUILDINGS).withMessage('Choose a valid building'),
  body('date')
    .isISO8601().withMessage('A valid date is required')
    .toDate()
    .custom((d) => d <= new Date()).withMessage('Date cannot be in the future'),
];

const idRule = param('id').isMongoId().withMessage('Invalid item id');

const pickItem = (b) => {
  const data = {};
  for (const k of ['type', 'title', 'category', 'description', 'location', 'date']) data[k] = b[k];
  if (b.building) data.building = b.building;
  return data;
};

async function loadManageable(req) {
  const item = await Item.findById(req.params.id);
  if (!item) throw new AppError('Item not found', 404);
  if (!item.reporter.equals(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('You can only modify your own listings', 403);
  }
  return item;
}

/* ---------- LIST + SEARCH + FILTER + SORT + PAGINATION ---------- */
router.get(
  '/',
  listRules,
  validate,
  asyncHandler(async (req, res) => {
    const { q, type, category, building, location, sort = 'newest' } = req.query;
    const status = req.query.status || 'open';
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 12;

    const filter = {};
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (building) filter.building = building;
    if (status !== 'all') filter.status = status;
    if (location) filter.location = new RegExp(escapeRegex(location), 'i');
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i'); // escaped -> no ReDoS / regex injection
      filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
    }

    const [items, total] = await Promise.all([
      Item.find(filter)
        .sort(SORTS[sort] || SORTS.newest)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reporter', 'name'),
      Item.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

/* ---------- MY LISTINGS (with pending-claim counts) ---------- */
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await Item.find({ reporter: req.user._id }).sort({ createdAt: -1 }).lean();
    const counts = await Claim.aggregate([
      { $match: { item: { $in: items.map((i) => i._id) }, status: 'pending' } },
      { $group: { _id: '$item', n: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [c._id.toString(), c.n]));
    res.json({ items: items.map((i) => ({ ...i, pendingClaims: map.get(i._id.toString()) || 0 })) });
  })
);

/* ---------- CUSTOM FEATURE: duplicate / possible-match alerts ---------- */
router.get(
  '/duplicates',
  requireAuth,
  [
    query('type').isIn(['lost', 'found']),
    query('category').isIn(CATEGORIES),
    query('title').isString().trim().isLength({ min: 3, max: 80 }),
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { type, category, title } = req.query;
    const words = [...new Set(title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))].slice(0, 6);
    if (!words.length) return res.json({ matches: [] });

    const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const regexes = words.map((w) => new RegExp(escapeRegex(w), 'i'));
    const candidates = await Item.find({
      status: 'open',
      category,
      createdAt: { $gte: since },
      reporter: { $ne: req.user._id },
      $or: [{ title: { $in: regexes } }, { description: { $in: regexes } }],
    })
      .limit(30)
      .populate('reporter', 'name')
      .lean();

    const matches = candidates
      .map((c) => {
        const hay = `${c.title} ${c.description}`.toLowerCase();
        const score = words.filter((w) => hay.includes(w)).length;
        // opposite type = likely the other side of this report; same type = likely a duplicate listing
        return { ...c, score, kind: c.type === type ? 'possible-duplicate' : 'possible-match' };
      })
      .filter((c) => c.score >= 1)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    res.json({ matches });
  })
);

/* ---------- READ ONE ---------- */
router.get(
  '/:id',
  idRule,
  validate,
  asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.id).populate('reporter', 'name');
    if (!item) throw new AppError('Item not found', 404);
    res.json({ item });
  })
);

/* ---------- CREATE ---------- */
router.post(
  '/',
  requireAuth,
  uploadImage,
  itemRules,
  validate,
  asyncHandler(async (req, res) => {
    const data = pickItem(req.body);
    if (req.file) data.image = req.file.filename;
    data.reporter = req.user._id;
    const item = await Item.create(data);
    res.status(201).json({ message: 'Report submitted', item });
  })
);

/* ---------- UPDATE (owner or admin) ---------- */
router.put(
  '/:id',
  requireAuth,
  uploadImage,
  idRule,
  itemRules,
  validate,
  asyncHandler(async (req, res) => {
    const item = await loadManageable(req);
    item.set(pickItem(req.body));
    if (req.file) {
      await removeImage(item.image);
      item.image = req.file.filename;
    }
    await item.save();
    res.json({ message: 'Listing updated', item });
  })
);

/* ---------- STATUS CHANGE ---------- */
router.patch(
  '/:id/status',
  requireAuth,
  idRule,
  body('status').isIn(['open', 'claimed', 'resolved']).withMessage('Invalid status'),
  validate,
  asyncHandler(async (req, res) => {
    const item = await loadManageable(req);
    const { status } = req.body;
    if (req.user.role !== 'admin' && status === 'claimed') {
      throw new AppError('Items become "claimed" only by approving a claim', 403);
    }
    item.status = status;
    await item.save();
    res.json({ message: `Status set to ${status}`, item });
  })
);

/* ---------- DELETE ---------- */
router.delete(
  '/:id',
  requireAuth,
  idRule,
  validate,
  asyncHandler(async (req, res) => {
    const item = await loadManageable(req);
    await Promise.all([Claim.deleteMany({ item: item._id }), removeImage(item.image)]);
    await item.deleteOne();
    res.json({ message: 'Listing deleted' });
  })
);

export default router;
