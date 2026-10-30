const Doctor = require('../models/Doctor');

exports.getAllDoctors = async (req, res) => {
  try {
    const { search, specialization } = req.query;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 8;

    const query = { isDoctor: true };
    if (specialization) query.specialization = specialization;

    let doctors = await Doctor.find(query)
      .populate('user', 'firstname lastname email age gender mobile address')
      .sort({ createdAt: -1 });

    if (search) {
      const term = search.toLowerCase();
      doctors = doctors.filter((d) => {
        const name = `${d.user?.firstname || ''} ${d.user?.lastname || ''}`.toLowerCase();
        return name.includes(term) || (d.specialization || '').toLowerCase().includes(term);
      });
    }

    const total = doctors.length;
    const pages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const paginated = doctors.slice(start, start + limit);

    res.json({ doctors: paginated, total, page, pages });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id)
      .populate('user', 'firstname lastname email age gender mobile address');
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id })
      .populate('user', 'firstname lastname email age gender mobile address');
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });
    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateMyDoctorProfile = async (req, res) => {
  try {
    const { fees, availableDays } = req.body;
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found' });

    if (fees !== undefined) doctor.fees = fees;
    if (availableDays !== undefined) {
      doctor.availableDays = Array.isArray(availableDays) ? availableDays : [];
    }
    await doctor.save();
    res.json({ message: 'Doctor details updated successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};