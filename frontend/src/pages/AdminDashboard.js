import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applicationAPI, appointmentAPI } from '../services/api';
import Pagination from '../components/Pagination';

const AdminDashboard = () => {
  const location = useLocation();
  const [tab, setTab] = useState('applications');
  const [applications, setApplications] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [notify, setNotify] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [appointmentFilter, setAppointmentFilter] = useState('all');
  const [confirm, setConfirm] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    const s = params.get('status');
    if (t === 'applications') setTab('applications');
    if (s && ['pending', 'approved', 'rejected'].includes(s)) setStatusFilter(s);
  }, [location.search]);

  const filterOptions = [
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];

  const appointmentFilterOptions = ['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];
  const filteredAppointments = appointmentFilter === 'all'
    ? appointments
    : appointments.filter((apt) => apt.status === appointmentFilter);

  const tabs = [
    { key: 'analytics', label: 'Analytics', icon: 'chart-bar', enabled: false },
    { key: 'applications', label: 'Applications', icon: 'file-alt', enabled: true },
    { key: 'doctors', label: 'Doctors', icon: 'user-md', enabled: false },
    { key: 'users', label: 'Users', icon: 'users', enabled: false },
    { key: 'appointments', label: 'Appointments', icon: 'calendar-check', enabled: true },
  ];

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    if (tab === 'appointments') fetchAppointments();
  }, [tab]);

  useEffect(() => {
    if (!notify) return;
    const t = setTimeout(() => setNotify(null), 4000);
    return () => clearTimeout(t);
  }, [notify]);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const { data } = await applicationAPI.getAll();
      setApplications(data);
    } catch { setNotify({ type: 'error', text: 'Failed to load applications' }); } finally {
      setLoading(false);
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const { data } = await appointmentAPI.getAll();
      setAppointments(data);
      setPage(1);
    } catch { setNotify({ type: 'error', text: 'Failed to load appointments' }); } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id, reason) => {
    try {
      await applicationAPI.approve(id, { reason });
      setNotify({ type: 'success', text: 'Application approved successfully! Doctor created.' });
      fetchApplications();
    } catch { setNotify({ type: 'error', text: 'Failed to approve application' }); }
  };

  const handleReject = async (id, reason) => {
    try {
      await applicationAPI.reject(id, { reason });
      setNotify({ type: 'info', text: 'Application rejected successfully.' });
      fetchApplications();
    } catch { setNotify({ type: 'error', text: 'Failed to reject application' }); }
  };

  const requestConfirm = (id, name, action) => {
    setConfirm({ id, name, action });
    setReason('');
    setReasonError('');
  };

  const runConfirmed = () => {
    if (!confirm) return;
    const { id, action } = confirm;
    if (action === 'reject' && !reason.trim()) {
      setReasonError('Rejection reason is required');
      return;
    }
    setConfirm(null);
    action === 'approve' ? handleApprove(id, reason.trim()) : handleReject(id, reason.trim());
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <h2><i className="fas fa-shield-alt" /> Admin Dashboard</h2>
      </div>

      {notify && (
        <div className={`alert ${notify.type === 'success' ? 'alert-success' : notify.type === 'error' ? 'alert-error' : 'alert-info'}`}>
          {notify.text}
        </div>
      )}

      <div className="admin-tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`tab-btn ${tab === t.key ? 'active' : ''}`}
            onClick={() => t.enabled && setTab(t.key)}
          >
            <i className={`fas fa-${t.icon}`} />
            {t.label}
          </button>
        ))}
      </div>

      <div className="admin-content">
        {tab === 'applications' && (
        <div className="table-container">
          <h3>Doctor Applications</h3>
          <div className="filter-tabs">
            {filterOptions.map((f) => (
              <button
                key={f.key}
                className={`filter-btn ${statusFilter === f.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : applications.length === 0 ? <p className="no-data">No {statusFilter} applications</p> : (
            <table className="data-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Reg No</th><th>Specialization</th><th>Fees</th><th>Experience</th><th>Available Days</th><th>Status</th><th>Remarks</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {applications.filter((app) => app.applicationStatus === statusFilter).map((app) => (
                  <tr key={app._id}>
                    <td>{app.user?.firstname} {app.user?.lastname}</td>
                    <td>{app.user?.email}</td>
                    <td>{app.registrationNo || '—'}</td>
                    <td>{app.specialization}</td>
                    <td>₹{app.fees}</td>
                    <td>{app.experience || 0} yrs</td>
                    <td>{app.availableDays?.length ? app.availableDays.join(', ') : '—'}</td>
                    <td><span className={`status-${app.applicationStatus}`}>{app.applicationStatus}</span></td>
                    <td className="remarks-cell">{app.adminMessage || '—'}</td>
                    <td className="actions-cell">
                      {app.applicationStatus === 'pending' && (
                        <>
                          <button className="btn btn-sm btn-success" onClick={() => requestConfirm(app._id, `${app.user?.firstname} ${app.user?.lastname}`, 'approve')}>Approve</button>
                          <button className="btn btn-sm btn-danger" onClick={() => requestConfirm(app._id, `${app.user?.firstname} ${app.user?.lastname}`, 'reject')}>Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        )}

        {tab === 'appointments' && (
        <div className="table-container">
          <h3>Appointments</h3>
          <div className="filter-tabs">
            {appointmentFilterOptions.map((s) => (
              <button
                key={s}
                className={`filter-btn ${appointmentFilter === s ? 'active' : ''}`}
                onClick={() => { setAppointmentFilter(s); setPage(1); }}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : filteredAppointments.length === 0 ? <p className="no-data">{appointmentFilter === 'all' ? 'No appointments' : `No ${appointmentFilter} appointments`}</p> : (
            <>
              <table className="data-table">
                <thead>
                  <tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th>Remarks</th></tr>
                </thead>
                <tbody>
                  {filteredAppointments.slice((page - 1) * pageSize, page * pageSize).map((apt) => (
                    <tr key={apt._id}>
                      <td>{apt.user?.firstname} {apt.user?.lastname}</td>
                      <td>Dr. {apt.doctorUser?.firstname} {apt.doctorUser?.lastname}</td>
                      <td>{new Date(apt.date).toLocaleDateString()}</td>
                      <td>{apt.timeSlot}</td>
                      <td><span className={`status-${apt.status}`}>{apt.status}</span></td>
                      <td className="remarks-cell">{apt.statusReason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(filteredAppointments.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}
      </div>

      {confirm && (
        <div className="modal-overlay" onClick={() => setConfirm(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i className={`fas ${confirm.action === 'approve' ? 'fa-check-circle' : 'fa-times-circle'}`} style={{ color: confirm.action === 'approve' ? 'var(--success)' : 'var(--danger)' }} />
              Confirm {confirm.action === 'approve' ? 'Approval' : 'Rejection'}
            </h3>
            <p>
              Are you sure you want to <strong>{confirm.action === 'approve' ? 'approve' : 'reject'}</strong> the doctor application of <strong>{confirm.name}</strong>?
            </p>
            <div className="form-group">
              <label className={confirm.action === 'reject' ? 'required' : ''}>
                {confirm.action === 'approve' ? 'Reason (optional)' : 'Rejection Reason'}
              </label>
              <textarea
                rows="3"
                placeholder={confirm.action === 'approve' ? 'Add any remarks (optional)...' : 'State the reason for rejection...'}
                value={reason}
                onChange={(e) => { setReason(e.target.value); setReasonError(''); }}
              />
              {reasonError && <p className="field-error">{reasonError}</p>}
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setConfirm(null)}>No</button>
              <button className={`btn ${confirm.action === 'approve' ? 'btn-success' : 'btn-danger'}`} onClick={runConfirmed}>
                Yes, {confirm.action === 'approve' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;