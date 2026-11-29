import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key} (copy .env.example to .env)`);
    process.exit(1);
  }
}

const port = process.env.PORT || 5000;
await connectDB();
app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
