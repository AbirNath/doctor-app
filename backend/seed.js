const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');

    const existing = await User.findOne({ email: 'admin@doctorapp.com' });
    if (existing) {
      console.log('Admin already exists');
      process.exit(0);
    }

    await User.create({
      firstname: 'Admin',
      lastname: 'User',
      email: 'admin@doctorapp.com',
      password: 'admin123',
      role: 'admin',
      age: 30,
      gender: 'Male',
      mobile: '+1234567890',
      address: 'Admin Office',
      status: 'active',
    });

    console.log('Admin created: admin@doctorapp.com / admin123');
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

seedAdmin();