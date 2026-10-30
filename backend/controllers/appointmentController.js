const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Notification = require('../models/Notification');

const weekdayOf = (value) => {
  const str = String(value || '').slice(0, 10);
  const parts = str.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const local = new Date(parts[0], parts[1] - 1, parts[2]);
  return local.toLocaleDateString('en-US', { weekday: 'long' });
};

const formatDate = (value) => new Date(value).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric',
});

const parseSlotStart = (dateValue, timeSlot) => {
  const parts = String(dateValue || '').slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const start = String(timeSlot || '').split(' - ')[0];
  const match = start.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const min = parseInt(match[2], 10);
  if (match[3].toUpperCase() === 'PM' && hour !== 12) hour += 12;
  if (match[3].toUpperCase() === 'AM' && hour === 12) hour = 0;
  return new Date(parts[0], parts[1] - 1, parts[2], hour, min, 0, 0);
};

exports.bookAppointment = async (req, res) => {
  try {
    const { doctorId, doctorUserId, date, timeSlot, reason, bloodGroup, familyDiseases } = req.body;
    if (!doctorId || !doctorUserId || !date || !timeSlot) {
      return res.status(400).json({ message: 'Doctor, date and time slot are required' });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const day = weekdayOf(date);
    const availableDays = doctor.availableDays || [];
    if (availableDays.length && !availableDays.includes(day)) {
      return res.status(400).json({
        message: `Doctor is not available on ${day}. Available days: ${availableDays.join(', ')}.`,
      });
    }

    const slotStart = parseSlotStart(date, timeSlot);
    if (slotStart && slotStart.getTime() <= Date.now()) {
      return res.status(400).json({ message: 'The selected time slot has already passed. Please choose a later slot.' });
    }

    const existing = await Appointment.findOne({
      doctorUser: doctorUserId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });
    if (existing) {
      return res.status(400).json({ message: 'This time slot is already booked' });
    }

    const appointment = await Appointment.create({
      user: req.user._id,
      doctor: doctorId,
      doctorUser: doctorUserId,
      date,
      timeSlot,
      reason,
      bloodGroup,
      familyDiseases,
    });

    await Notification.create({
      user: doctorUserId,
      message: `${req.user.firstname} ${req.user.lastname} booked an appointment on ${formatDate(date)} at ${timeSlot}`,
      type: 'info',
      link: '/appointments?status=pending',
    });

    res.status(201).json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUserAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find({ user: req.user._id })
      .populate('doctor', 'specialization fees')
      .populate('doctorUser', 'firstname lastname')
      .sort({ date: -1, createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getDoctorAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find({ doctorUser: req.user._id })
      .populate('user', 'firstname lastname email age gender mobile')
      .populate('doctor', 'specialization fees')
      .sort({ date: -1, createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate('user', 'firstname lastname email')
      .populate('doctorUser', 'firstname lastname email')
      .populate('doctor', 'specialization fees')
      .sort({ date: -1, createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateAppointmentStatus = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const isOwnerDoctor = appointment.doctorUser.toString() === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwnerDoctor) {
      return res.status(403).json({ message: 'Not authorized to update this appointment' });
    }

    const { status } = req.body;
    const reason = (req.body.reason || '').trim();
    if (!['approved', 'rejected', 'completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    if (status === 'rejected' && !reason) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    appointment.status = status;
    if (reason) appointment.statusReason = reason;
    await appointment.save();

    const suffix = reason ? ` Reason: ${reason}` : '';
    const messages = {
      approved: `Your appointment on ${formatDate(appointment.date)} at ${appointment.timeSlot} has been approved.${suffix}`,
      rejected: `Your appointment on ${formatDate(appointment.date)} at ${appointment.timeSlot} has been rejected.${suffix}`,
      completed: `Your appointment on ${formatDate(appointment.date)} at ${appointment.timeSlot} has been marked as completed`,
    };
    const types = { approved: 'success', rejected: 'error', completed: 'success' };

    await Notification.create({
      user: appointment.user,
      message: messages[status],
      type: types[status],
      link: `/appointments?status=${status}`,
    });

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const isOwnerUser = appointment.user.toString() === req.user._id.toString();
    const isOwnerDoctor = appointment.doctorUser.toString() === req.user._id.toString();
    if (req.user.role !== 'admin' && !isOwnerUser && !isOwnerDoctor) {
      return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
    }

    const reason = (req.body.reason || '').trim();
    if (!reason) {
      return res.status(400).json({ message: 'Cancellation reason is required' });
    }

    appointment.status = 'cancelled';
    appointment.statusReason = reason;
    await appointment.save();

    const notifyUser = isOwnerUser ? appointment.doctorUser : appointment.user;
    await Notification.create({
      user: notifyUser,
      message: `The appointment on ${formatDate(appointment.date)} at ${appointment.timeSlot} has been cancelled. Reason: ${reason}`,
      type: 'warning',
      link: '/appointments?status=cancelled',
    });

    res.json(appointment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getDoctorSlots = async (req, res) => {
  try {
    const { doctorUserId, date } = req.query;
    if (!doctorUserId || !date) {
      return res.status(400).json({ message: 'doctorUserId and date are required' });
    }
    const appointments = await Appointment.find({
      doctorUser: doctorUserId,
      date: new Date(date),
      status: { $nin: ['cancelled', 'rejected'] },
    }).select('timeSlot');
    const bookedSlots = appointments.map((a) => a.timeSlot);
    res.json({ bookedSlots });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
