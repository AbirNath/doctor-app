const express = require('express');
const router = express.Router();
const { getAllDoctors, getDoctorById, getMyDoctorProfile, updateMyDoctorProfile } = require('../controllers/doctorController');
const { protect } = require('../middleware/auth');

router.get('/', getAllDoctors);
router.get('/my-profile', protect, getMyDoctorProfile);
router.put('/my-profile', protect, updateMyDoctorProfile);
router.get('/:id', getDoctorById);

module.exports = router;