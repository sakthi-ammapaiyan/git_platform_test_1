const { db, isFirebaseConnected } = require('../config/firebase');

// In-memory fallback database store when live Firebase Admin credentials aren't configured
const localStore = {
  users: [],
  workers: [
    { id: 'w1', name: 'Robert Miller', role: 'worker', skills: ['Plumber'], location: 'Andheri West', rating: 4.9, active: true },
    { id: 'w2', name: 'Sarah Jenkins', role: 'worker', skills: ['Electrician'], location: 'Bandra East', rating: 4.8, active: true },
    { id: 'w3', name: 'Daniel Cruz', role: 'worker', skills: ['Painter'], location: 'Juhu', rating: 4.7, active: true },
    { id: 'w4', name: 'Meera Nair', role: 'worker', skills: ['Cleaner'], location: 'Powai', rating: 4.9, active: true }
  ],
  customers: [],
  services: [
    { id: 's1', name: 'Electrician', category: 'Electrical', basePrice: 400, icon: 'zap' },
    { id: 's2', name: 'Plumber', category: 'Plumbing', basePrice: 350, icon: 'droplet' },
    { id: 's3', name: 'Painter', category: 'Home Decor', basePrice: 500, icon: 'paint-bucket' },
    { id: 's4', name: 'Cleaner', category: 'Sanitization', basePrice: 300, icon: 'sparkles' }
  ],
  bookings: [],
  emergencyBookings: [],
  reviews: [],
  notifications: [],
  payments: []
};

class FirestoreService {
  constructor(collectionName) {
    this.collectionName = collectionName;
  }

  async create(data, customId = null) {
    const timestamp = new Date().toISOString();
    const docData = { ...data, createdAt: timestamp, updatedAt: timestamp };

    if (isFirebaseConnected() && db) {
      try {
        const ref = customId 
          ? db.collection(this.collectionName).doc(customId) 
          : db.collection(this.collectionName).doc();
        docData.id = ref.id;
        await ref.set(docData);
        return docData;
      } catch (e) {
        console.error(`[Firestore Error] create in ${this.collectionName}:`, e.message);
      }
    }

    // Fallback store
    const id = customId || `${this.collectionName}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    docData.id = id;
    if (!localStore[this.collectionName]) localStore[this.collectionName] = [];
    localStore[this.collectionName].unshift(docData);
    return docData;
  }

  async getAll(queryFilters = {}) {
    if (isFirebaseConnected() && db) {
      try {
        let query = db.collection(this.collectionName);
        Object.keys(queryFilters).forEach(key => {
          if (queryFilters[key] !== undefined) {
            query = query.where(key, '==', queryFilters[key]);
          }
        });
        const snap = await query.get();
        const docs = [];
        snap.forEach(doc => docs.push({ id: doc.id, ...doc.data() }));
        return docs;
      } catch (e) {
        console.error(`[Firestore Error] getAll in ${this.collectionName}:`, e.message);
      }
    }

    // Fallback store filter
    const list = localStore[this.collectionName] || [];
    return list.filter(item => {
      return Object.keys(queryFilters).every(key => {
        if (queryFilters[key] === undefined) return true;
        return item[key] === queryFilters[key];
      });
    });
  }

  async getById(id) {
    if (isFirebaseConnected() && db) {
      try {
        const doc = await db.collection(this.collectionName).doc(id).get();
        if (doc.exists) {
          return { id: doc.id, ...doc.data() };
        }
        return null;
      } catch (e) {
        console.error(`[Firestore Error] getById in ${this.collectionName}:`, e.message);
      }
    }

    const list = localStore[this.collectionName] || [];
    return list.find(item => item.id === id) || null;
  }

  async update(id, updateData) {
    const timestamp = new Date().toISOString();
    const payload = { ...updateData, updatedAt: timestamp };

    if (isFirebaseConnected() && db) {
      try {
        await db.collection(this.collectionName).doc(id).update(payload);
        return await this.getById(id);
      } catch (e) {
        console.error(`[Firestore Error] update in ${this.collectionName}:`, e.message);
      }
    }

    const list = localStore[this.collectionName] || [];
    const index = list.findIndex(item => item.id === id);
    if (index !== -1) {
      localStore[this.collectionName][index] = { ...list[index], ...payload };
      return localStore[this.collectionName][index];
    }
    return null;
  }

  async delete(id) {
    if (isFirebaseConnected() && db) {
      try {
        await db.collection(this.collectionName).doc(id).delete();
        return true;
      } catch (e) {
        console.error(`[Firestore Error] delete in ${this.collectionName}:`, e.message);
      }
    }

    const list = localStore[this.collectionName] || [];
    const index = list.findIndex(item => item.id === id);
    if (index !== -1) {
      localStore[this.collectionName].splice(index, 1);
      return true;
    }
    return false;
  }
}

module.exports = {
  usersDB: new FirestoreService('users'),
  workersDB: new FirestoreService('workers'),
  customersDB: new FirestoreService('customers'),
  servicesDB: new FirestoreService('services'),
  bookingsDB: new FirestoreService('bookings'),
  emergencyBookingsDB: new FirestoreService('emergencyBookings'),
  reviewsDB: new FirestoreService('reviews'),
  notificationsDB: new FirestoreService('notifications'),
  paymentsDB: new FirestoreService('payments')
};
