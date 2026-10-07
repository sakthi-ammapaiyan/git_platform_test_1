const { servicesDB } = require('../services/firestoreService');

exports.getAllServices = async (req, res) => {
  try {
    const services = await servicesDB.getAll();
    return res.status(200).json({ success: true, count: services.length, data: services });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getServiceById = async (req, res) => {
  try {
    const service = await servicesDB.getById(req.params.id);
    if (!service) return res.status(404).json({ success: false, message: 'Service not found.' });
    return res.status(200).json({ success: true, data: service });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.createService = async (req, res) => {
  try {
    const { name, category, basePrice, icon } = req.body;
    if (!name || !category) {
      return res.status(400).json({ success: false, message: 'Service name and category are required.' });
    }
    const newService = await servicesDB.create({ name, category, basePrice: basePrice || 350, icon: icon || 'wrench' });
    return res.status(201).json({ success: true, data: newService });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
