import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { appointmentAPI, doctorAPI } from '../services/api';
import DoctorCalendar from '../components/DoctorCalendar';

const fmt = (h) => {
  const hour = Math.floor(h);
  const min = (h % 1) * 60;
  const ampm = h < 12 ? 'AM' : 'PM';
  const disp = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${disp}:${min === 0 ? '00' : '30'} ${ampm}`;
};
const timeSlots = Array.from({ length: 28 }, (_, i) => {
  const start = 8 + i * 0.5;
  const end = start + 0.5;
  return `${fmt(start)} - ${fmt(end)}`;
});

const dayNameForDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const local = new Date(parts[0], parts[1] - 1, parts[2]);
  return local.toLocaleDateString('en-US', { weekday: 'long' });
};

const todayString = () => {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
};

const slotStartDate = (dateStr, slot) => {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const match = slot.split(' - ')[0].match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === 'PM' && h !== 12) h += 12;
  if (match[3].toUpperCase() === 'AM' && h === 12) h = 0;
  return new Date(parts[0], parts[1] - 1, parts[2], h, m, 0, 0);
};

const slotsForDate = (dateStr) => {
  if (!dateStr || dateStr !== todayString()) return timeSlots;
  const now = new Date();
  return timeSlots.filter((slot) => {
    const start = slotStartDate(dateStr, slot);
    return !start || start.getTime() > now.getTime();
  });
};

const parseSlotTime = (date, timeSlot, part) => {
  const str = timeSlot.split(' - ')[part];
  if (!str) return new Date(date);
  const match = str.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return new Date(date);
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === 'PM' && h !== 12) h += 12;
  if (match[3].toUpperCase() === 'AM' && h === 12) h = 0;
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
};

const useAutoDismiss = (initial = '') => {
  const [val, setVal] = useState(initial);
  const [timer, setTimer] = useState(null);
  const set = useCallback((v) => {
    if (timer) clearTimeout(timer);
    setVal(v);
    if (v) {
      const t = setTimeout(() => setVal(''), 6000);
      setTimer(t);
    }
  }, [timer]);
  return [val, set];
};

const Appointments = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sidePanel, setSidePanel] = useState(false);
  const [form, setForm] = useState({ doctorId: '', date: '', timeSlot: '', reason: '', bloodGroup: '', familyDiseases: '' });
  const [msg, setMsg] = useAutoDismiss();
  const [error, setError] = useAutoDismiss();
  const [doctorUserId, setDoctorUserId] = useState('');
  const [doctorCalDate, setDoctorCalDate] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [aptFilter, setAptFilter] = useState('all');

  const statusFilters = ['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];
  const showFilter = user?.role === 'user' || user?.role === 'doctor';
  const visibleAppointments = !showFilter
    ? appointments
    : aptFilter === 'all'
      ? appointments
      : appointments.filter((apt) => apt.status === aptFilter);

  const selectedDoctor = doctors.find((d) => d._id === form.doctorId);
  const availableDays = selectedDoctor?.availableDays || [];
  const selectedDay = form.date ? dayNameForDate(form.date) : '';
  const dateAvailable = !form.date || availableDays.length === 0 || availableDays.includes(selectedDay);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookDoctor = params.get('bookDoctor');
    if (bookDoctor && user?.role === 'user') {
      setForm((prev) => ({ ...prev, doctorId: bookDoctor }));
      const sel = doctors.find((d) => d._id === bookDoctor);
      if (sel?.user?._id) setDoctorUserId(sel.user._id);
      setSidePanel(true);
      window.history.replaceState({}, '', '/appointments');
    }
  }, [user, doctors]);

  useEffect(() => {
    const s = new URLSearchParams(location.search).get('status');
    if (['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'].includes(s)) setAptFilter(s);
    else setAptFilter('all');
  }, [location.search]);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      const [drRes] = await Promise.allSettled([doctorAPI.getAll({ limit: 100 })]);
      if (drRes.status === 'fulfilled') setDoctors(drRes.value.data.doctors || drRes.value.data);
      if (user?.role === 'doctor') {
        const { data } = await appointmentAPI.getDoctorAppointments();
        setAppointments(data);
      } else {
        const { data } = await appointmentAPI.getMyAppointments();
        setAppointments(data);
      }
    } catch {  } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleBook = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    if (!dateAvailable) {
      setError(`Dr. ${selectedDoctor?.user?.firstname || ''} is not available on ${selectedDay}. Available days: ${availableDays.map((d) => d.slice(0, 3)).join(', ')}.`);
      return;
    }
    setSaving(true);
    try {
      const doctor = doctors.find((d) => d._id === form.doctorId);
      await appointmentAPI.book({
        doctorId: form.doctorId,
        doctorUserId: doctor.user._id,
        date: form.date,
        timeSlot: form.timeSlot,
        reason: form.reason,
        bloodGroup: form.bloodGroup,
        familyDiseases: form.familyDiseases,
      });
      setMsg('Appointment booked successfully');
      setSidePanel(false);
      setForm({ doctorId: '', date: '', timeSlot: '', reason: '', bloodGroup: '', familyDiseases: '' });
      setDoctorUserId('');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (id, status, reason) => {
    setMsg(''); setError('');
    try {
      await appointmentAPI.updateStatus(id, status, reason);
      setMsg(status === 'approved' ? 'Appointment approved successfully' : status === 'completed' ? 'Appointment marked as completed' : 'Appointment rejected');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update appointment');
    }
  };

  const requestConfirm = (apt, action) => {
    const name = action === 'cancel'
      ? `Dr. ${apt.doctorUser?.firstname || ''} ${apt.doctorUser?.lastname || ''}`.trim()
      : `${apt.user?.firstname || ''} ${apt.user?.lastname || ''}`.trim();
    setConfirm({ id: apt._id, action, name });
    setStatusReason('');
    setReasonError('');
  };

  const runConfirmed = () => {
    if (!confirm) return;
    const { id, action } = confirm;
    if (action === 'reject' && !statusReason.trim()) {
      setReasonError('Rejection reason is required');
      return;
    }
    if (action === 'cancel' && !statusReason.trim()) {
      setReasonError('Cancellation reason is required');
      return;
    }
    const reason = statusReason.trim();
    setConfirm(null);
    if (action === 'cancel') {
      handleCancel(id, reason);
    } else {
      handleStatus(id, action === 'approve' ? 'approved' : 'rejected', reason);
    }
  };

  const handleCancel = async (id, reason) => {
    setMsg(''); setError('');
    try {
      await appointmentAPI.cancel(id, reason);
      setMsg('Appointment cancelled');
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel appointment');
    }
  };

  const canMarkCompleted = (apt) => {
    if (apt.status !== 'approved') return false;
    const today = new Date();
    const aptDate = new Date(apt.date);
    if (today.toDateString() !== aptDate.toDateString()) return false;
    const start = parseSlotTime(apt.date, apt.timeSlot, 0);
    return today >= start;
  };

  const openSidePanel = () => {
    setForm({ doctorId: '', date: '', timeSlot: '', reason: '', bloodGroup: '', familyDiseases: '' });
    setDoctorUserId('');
    setSidePanel(true);
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  const getStatusClass = (status) => `status-${status}`;

  return (
    <div className="appointments-page">
      <div className="page-header">
        <h2><i className="fas fa-calendar-check" /> Appointments</h2>
        {user?.role === 'user' && (
          <button className="btn btn-primary" onClick={openSidePanel}>
            <i className="fas fa-plus" /> Book Appointment
          </button>
        )}
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className={`side-overlay ${sidePanel ? 'active' : ''}`} onClick={() => setSidePanel(false)} />
      <div className={`side-panel ${sidePanel ? 'active' : ''}`}>
        <div className="side-panel-header">
          <h3>Book New Appointment</h3>
          <button className="side-close" onClick={() => setSidePanel(false)}>&times;</button>
        </div>
        <form onSubmit={handleBook}>
          <div className="form-group">
            <label className="required">Doctor</label>
            <select
              name="doctorId"
              value={form.doctorId}
              onChange={(e) => { handleChange(e); const sel = doctors.find((d) => d._id === e.target.value); setDoctorUserId(sel?.user?._id || ''); }}
              required
            >
              <option value="">Select Doctor</option>
              {doctors.filter((d) => d.isDoctor).map((d) => (
                <option key={d._id} value={d._id}>
                  Dr. {d.user?.firstname} {d.user?.lastname} - {d.specialization} (₹{d.fees})
                </option>
              ))}
            </select>
            {selectedDoctor && availableDays.length > 0 && (
              <div className="day-chips" style={{ marginTop: '8px' }}>
                {availableDays.map((day) => <span key={day} className="day-chip">{day.slice(0, 3)}</span>)}
              </div>
            )}
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="required">Date</label>
              <input
                type="date"
                name="date"
                value={form.date}
                min={todayString()}
                onChange={(e) => setForm({ ...form, date: e.target.value, timeSlot: '' })}
                required
              />
            </div>
            <div className="form-group">
              <label className="required">Time</label>
              <select name="timeSlot" value={form.timeSlot} onChange={handleChange} required>
                <option value="">Select Time</option>
                {slotsForDate(form.date).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          {form.date === todayString() && slotsForDate(form.date).length < timeSlots.length && (
            <p className="slot-hint">
              <i className="fas fa-info-circle" /> Past time slots for today are hidden.
            </p>
          )}

          {form.doctorId && form.date && !dateAvailable && (
            <div className="alert alert-error" style={{ marginBottom: '12px' }}>
              Dr. {selectedDoctor?.user?.firstname} is not available on {selectedDay}. Available days: {availableDays.map((d) => d.slice(0, 3)).join(', ')}.
            </div>
          )}

          {doctorUserId && form.date && (
            <div style={{ marginBottom: '12px', padding: '10px', background: '#f9f9ff', borderRadius: '8px', border: '1px solid #e8e8ff' }}>
              <label style={{ fontWeight: 600, fontSize: '13px', color: '#555', display: 'block', marginBottom: '6px' }}>
                <i className="fas fa-calendar-alt" /> Available Slots
              </label>
              <DoctorCalendar
                doctorUserId={doctorUserId}
                selectedDate={form.date}
                readOnly={!dateAvailable}
                onSlotSelect={(slot) => dateAvailable && setForm({ ...form, timeSlot: slot })}
              />
            </div>
          )}
          <div className="form-group">
            <label className="required">Reason</label>
            <textarea name="reason" value={form.reason} onChange={handleChange} rows="2" required placeholder="Brief description" />
          </div>
          <div className="form-group">
            <label className="required">Blood Group</label>
            <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} required>
              <option value="">Select</option>
              <option value="A+">A+</option><option value="A-">A-</option>
              <option value="B+">B+</option><option value="B-">B-</option>
              <option value="AB+">AB+</option><option value="AB-">AB-</option>
              <option value="O+">O+</option><option value="O-">O-</option>
            </select>
          </div>
          <div className="form-group">
            <label className="required">Family Diseases</label>
            <textarea name="familyDiseases" value={form.familyDiseases} onChange={handleChange} rows="2" required placeholder="e.g. Diabetes, BP" />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving || !dateAvailable}>
            {saving ? 'Booking...' : dateAvailable ? 'Confirm Booking' : 'Doctor unavailable on selected date'}
          </button>
        </form>
      </div>

      {user?.role === 'doctor' && (
        <div className="form-card schedule-card">
          <div className="schedule-head">
            <h4><i className="fas fa-calendar-alt" /> My Schedule</h4>
            <input
              type="date"
              className="schedule-date"
              value={doctorCalDate}
              onChange={(e) => setDoctorCalDate(e.target.value)}
            />
          </div>
          {doctorCalDate ? (
            <DoctorCalendar
              doctorUserId={user?._id}
              selectedDate={doctorCalDate}
              readOnly
            />
          ) : (
            <p className="schedule-hint"><i className="fas fa-info-circle" /> Select a date to view your scheduled slots.</p>
          )}
        </div>
      )}

      {showFilter && (
        <div className="filter-tabs">
          {statusFilters.map((s) => (
            <button
              key={s}
              className={`filter-btn ${aptFilter === s ? 'active' : ''}`}
              onClick={() => setAptFilter(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      )}

      <div className="appointments-list">
        {visibleAppointments.length === 0 && (
          <p className="no-data">{showFilter && aptFilter !== 'all' ? `No ${aptFilter} appointments yet` : 'No appointments yet'}</p>
        )}
        {visibleAppointments.map((apt) => (
          <div key={apt._id} className="appointment-card">
            <div className="apt-header">
              {user?.role === 'doctor' || user?.role === 'admin' ? (
                <h4>{apt.user?.firstname} {apt.user?.lastname}</h4>
              ) : (
                <h4>Dr. {apt.doctorUser?.firstname} {apt.doctorUser?.lastname}</h4>
              )}
              <span className={getStatusClass(apt.status)}>{apt.status}</span>
            </div>
            <div className="apt-details">
              <span><i className="fas fa-calendar" /> {new Date(apt.date).toLocaleDateString()}</span>
              <span><i className="fas fa-clock" /> {apt.timeSlot}</span>
              {apt.doctor?.specialization && <span><i className="fas fa-stethoscope" /> {apt.doctor.specialization}</span>}
              {apt.doctor?.fees !== undefined && <span><i className="fas fa-money-bill" /> ₹{apt.doctor.fees}</span>}
              {apt.createdAt && <span><i className="fas fa-calendar-plus" /> Booked {new Date(apt.createdAt).toLocaleString()}</span>}
            </div>
            {apt.reason && <p className="apt-reason"><strong>Reason:</strong> {apt.reason}</p>}
            {apt.statusReason && (
              <p className="apt-reason">
                <strong>{apt.status === 'rejected' ? 'Rejection Reason:' : apt.status === 'cancelled' ? 'Cancellation Reason:' : 'Note:'}</strong> {apt.statusReason}
              </p>
            )}
            {(apt.bloodGroup || apt.familyDiseases) && (
              <div className="apt-details">
                {apt.bloodGroup && <span><i className="fas fa-tint" /> Blood Group: {apt.bloodGroup}</span>}
                {apt.familyDiseases && <span><i className="fas fa-notes-medical" /> Family Diseases: {apt.familyDiseases}</span>}
              </div>
            )}

            <div className="apt-actions" style={{ flexWrap: 'wrap', gap: '6px' }}>
              {user?.role === 'doctor' && apt.status === 'pending' && (
                <>
                  <button className="btn btn-sm btn-success" onClick={() => requestConfirm(apt, 'approve')}>Approve</button>
                  <button className="btn btn-sm btn-danger" onClick={() => requestConfirm(apt, 'reject')}>Reject</button>
                </>
              )}
              {user?.role === 'doctor' && apt.status === 'approved' && (
                canMarkCompleted(apt) ? (
                  <button className="btn btn-sm btn-success" onClick={() => handleStatus(apt._id, 'completed')}>
                    Mark Completed
                  </button>
                ) : (
                  <span className="btn-tip" data-tip="You can only mark this appointment completed on its scheduled date, once the time slot has started.">
                    <button className="btn btn-sm btn-outline" disabled>Mark Completed</button>
                  </span>
                )
              )}
              {user?.role === 'admin' && apt.status === 'pending' && (
                <>
                  <button className="btn btn-sm btn-success" onClick={() => requestConfirm(apt, 'approve')}>Approve</button>
                  <button className="btn btn-sm btn-danger" onClick={() => requestConfirm(apt, 'reject')}>Reject</button>
                </>
              )}
              {user?.role === 'user' && (apt.status === 'pending' || apt.status === 'approved') && (
                <button className="btn btn-sm btn-danger" onClick={() => requestConfirm(apt, 'cancel')}>Cancel</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {confirm && (
        <div className="modal-overlay" onClick={() => setConfirm(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i
                className={`fas ${confirm.action === 'approve' ? 'fa-check-circle' : 'fa-times-circle'}`}
                style={{ color: confirm.action === 'approve' ? 'var(--success)' : 'var(--danger)' }}
              />
              Confirm {confirm.action === 'approve' ? 'Approval' : confirm.action === 'reject' ? 'Rejection' : 'Cancellation'}
            </h3>
            <p>
              Are you sure you want to <strong>{confirm.action === 'approve' ? 'approve' : confirm.action === 'reject' ? 'reject' : 'cancel'}</strong> the appointment {confirm.action === 'cancel' ? 'with' : 'of'} <strong>{confirm.name}</strong>?
            </p>
            <div className="form-group">
              <label className={confirm.action === 'approve' ? '' : 'required'}>
                {confirm.action === 'approve' ? 'Note (optional)' : confirm.action === 'reject' ? 'Rejection Reason' : 'Cancellation Reason'}
              </label>
              <textarea
                rows="3"
                placeholder={confirm.action === 'approve' ? 'Add any note for the patient (optional)...' : confirm.action === 'reject' ? 'State the reason for rejection...' : 'State the reason for cancellation...'}
                value={statusReason}
                onChange={(e) => { setStatusReason(e.target.value); setReasonError(''); }}
              />
              {reasonError && <p className="field-error">{reasonError}</p>}
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setConfirm(null)}>No</button>
              <button className={`btn ${confirm.action === 'approve' ? 'btn-success' : 'btn-danger'}`} onClick={runConfirmed}>
                Yes, {confirm.action === 'approve' ? 'Approve' : confirm.action === 'reject' ? 'Reject' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Appointments;
