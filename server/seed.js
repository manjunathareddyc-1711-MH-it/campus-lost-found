import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Item from './models/Item.js';
import Claim from './models/Claim.js';

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

await connectDB();
await Promise.all([User.deleteMany(), Item.deleteMany(), Claim.deleteMany()]);

const [admin, asha, ravi] = await Promise.all([
  User.create({ name: 'Admin', email: 'admin@campus.test', password: 'Admin@1234', role: 'admin' }),
  User.create({ name: 'Asha Verma', email: 'asha@campus.test', password: 'Student@123' }),
  User.create({ name: 'Ravi Kumar', email: 'ravi@campus.test', password: 'Student@123' }),
]);

const rows = [
  ['lost', 'Black HP laptop bag', 'Bags', 'Black backpack with HP laptop, charger and a blue notebook inside.', 'Near reading hall', 'Library', 2, asha],
  ['found', 'Samsung phone (blue case)', 'Electronics', 'Found a Samsung phone with a blue silicone case on a bench. Screen locked.', 'Bench outside canteen', 'Cafeteria', 1, ravi],
  ['lost', 'Student ID card', 'ID & Cards', 'University ID card in a transparent holder, name starts with S.', 'Block A corridor', 'Academic Block A', 3, asha],
  ['found', 'Bunch of keys with red tag', 'Keys', 'Three keys on a ring with a red tag and a small bottle opener.', 'Parking entrance', 'Parking', 4, ravi],
  ['lost', 'Casio scientific calculator', 'Electronics', 'Casio fx-991EX with my initials scratched on the back.', 'Exam hall 204', 'Academic Block B', 5, ravi],
  ['found', 'Grey hoodie', 'Clothing', 'Grey hooded sweatshirt, size M, left on the stands after the match.', 'Cricket ground stands', 'Sports Complex', 6, asha],
  ['lost', 'Steel water bottle', 'Water Bottles', 'Silver steel bottle with a dent near the bottom and a green cap.', 'Hostel common room', 'Hostel', 7, asha],
  ['found', 'Data structures textbook', 'Books & Stationery', 'Textbook with a yellow cover and many sticky notes inside.', 'Library second floor', 'Library', 3, ravi],
  ['lost', 'Silver wrist watch', 'Accessories', 'Analog silver watch with a brown leather strap, glass slightly scratched.', 'Auditorium backstage', 'Auditorium', 8, asha],
  ['found', 'AirPods case', 'Electronics', 'White wireless earbuds case found on a seat during the seminar.', 'Auditorium row C', 'Auditorium', 2, ravi],
  ['lost', 'Blue umbrella', 'Other', 'Large blue umbrella with a wooden handle, left near the entrance.', 'Main gate', 'Other', 9, ravi],
  ['found', 'Prescription glasses', 'Accessories', 'Black rectangular frame glasses in a brown case.', 'Cafeteria table 5', 'Cafeteria', 1, asha],
];

const items = await Item.insertMany(
  rows.map(([type, title, category, description, location, building, d, reporter]) => ({
    type, title, category, description, location, building, date: daysAgo(d), reporter: reporter._id,
  }))
);

await Claim.create([
  { item: items[1]._id, claimant: asha._id, message: 'This is my phone, the blue case has a small crack on the corner.' },
  { item: items[3]._id, claimant: asha._id, message: 'The red tag is from my hostel room key, I can show the other keys.' },
]);

console.log(`Seeded: 3 users, ${items.length} items, 2 claims`);
console.log('Admin  -> admin@campus.test / Admin@1234');
console.log('Student-> asha@campus.test / Student@123  and  ravi@campus.test / Student@123');
await mongoose.disconnect();
void admin;
