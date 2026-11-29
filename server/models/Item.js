import mongoose from 'mongoose';

export const CATEGORIES = [
  'Electronics', 'Books & Stationery', 'ID & Cards', 'Keys', 'Bags',
  'Clothing', 'Accessories', 'Sports', 'Water Bottles', 'Other',
];
export const BUILDINGS = [
  'Academic Block A', 'Academic Block B', 'Library', 'Cafeteria',
  'Hostel', 'Sports Complex', 'Auditorium', 'Parking', 'Other',
];

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['lost', 'found'], required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    building: { type: String, enum: BUILDINGS, default: 'Other', index: true },
    date: { type: Date, required: true, index: true },
    image: { type: String, default: null },
    status: { type: String, enum: ['open', 'claimed', 'resolved'], default: 'open', index: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Item', itemSchema);
