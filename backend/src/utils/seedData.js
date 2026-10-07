const { servicesDB, workersDB, bookingsDB, reviewsDB } = require('../services/firestoreService');

const initialServices = [
  { id: 's1', name: 'Electrician', category: 'Electrical', basePrice: 400, icon: 'Zap', description: 'Home wiring, switchboards, AC wiring, and electrical repairs.' },
  { id: 's2', name: 'Plumber', category: 'Plumbing', basePrice: 350, icon: 'Droplet', description: 'Tap repair, pipe leaks, bathroom fitting, and water tank cleaning.' },
  { id: 's3', name: 'Painter', category: 'Home Decor', basePrice: 500, icon: 'Paintbrush', description: 'Full room painting, wall touchup, waterproof coating, and texture design.' },
  { id: 's4', name: 'Cleaner', category: 'Sanitization', basePrice: 300, icon: 'Sparkles', description: 'Deep home cleaning, kitchen degreasing, sofa and carpet shampooing.' },
  { id: 's5', name: 'AC Technician', category: 'Appliance Repair', basePrice: 450, icon: 'Wind', description: 'AC servicing, gas charging, compressor repair, and installation.' },
  { id: 's6', name: 'Carpenter', category: 'Woodwork', basePrice: 400, icon: 'Hammer', description: 'Furniture repair, door lock installation, custom shelving, and cabinets.' }
];

const initialWorkers = [
  {
    id: 'w1',
    name: 'Robert Miller',
    email: 'robert@taskstream.app',
    phone: '9876543210',
    role: 'worker',
    skills: ['Plumber', 'Sanitization'],
    profession: 'Plumber',
    experience: '6 Years',
    location: 'Andheri West, Mumbai',
    hourlyRate: 400,
    availability: 'Available',
    verificationStatus: 'verified',
    rating: 4.9,
    totalJobs: 142
  },
  {
    id: 'w2',
    name: 'Sarah Jenkins',
    email: 'sarah@taskstream.app',
    phone: '9876543212',
    role: 'worker',
    skills: ['Electrician', 'AC Technician'],
    profession: 'Electrician',
    experience: '8 Years',
    location: 'Bandra East, Mumbai',
    hourlyRate: 550,
    availability: 'Available',
    verificationStatus: 'verified',
    rating: 4.8,
    totalJobs: 98
  },
  {
    id: 'w3',
    name: 'Daniel Cruz',
    email: 'daniel@taskstream.app',
    phone: '9876543215',
    role: 'worker',
    skills: ['Painter', 'Woodwork'],
    profession: 'Painter',
    experience: '5 Years',
    location: 'Juhu, Mumbai',
    hourlyRate: 700,
    availability: 'Available',
    verificationStatus: 'verified',
    rating: 4.7,
    totalJobs: 84
  },
  {
    id: 'w4',
    name: 'Meera Nair',
    email: 'meera@taskstream.app',
    phone: '9876543217',
    role: 'worker',
    skills: ['Cleaner'],
    profession: 'Cleaner',
    experience: '4 Years',
    location: 'Powai, Mumbai',
    hourlyRate: 500,
    availability: 'Available',
    verificationStatus: 'verified',
    rating: 4.9,
    totalJobs: 110
  }
];

async function seedDatabase() {
  try {
    const existingServices = await servicesDB.getAll();
    if (existingServices.length === 0) {
      for (const s of initialServices) {
        await servicesDB.create(s, s.id);
      }
    }

    const existingWorkers = await workersDB.getAll();
    if (existingWorkers.length === 0) {
      for (const w of initialWorkers) {
        await workersDB.create(w, w.id);
      }
    }
  } catch (err) {
    console.warn('Seed database warning:', err.message);
  }
}

module.exports = { seedDatabase };
