import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { userAPI, doctorAPI, applicationAPI, authAPI } from '../services/api';
import { PasswordInput, PasswordStrength } from '../components/PasswordInput';

const Profile = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const [form, setForm] = useState({ firstname: '', lastname: '', age: '', gender: '', mobile: '', address: '' });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState({ currentPassword: false, newPassword: false, confirmPassword: false });
  const [passErrors, setPassErrors] = useState({});
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [myApplication, setMyApplication] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isDoctorEditing, setIsDoctorEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [doctorSaving, setDoctorSaving] = useState(false);
  const [reLogin, setReLogin] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passError, setPassError] = useState('');
  const [docMsg, setDocMsg] = useState('');
  const [docError, setDocError] = useState('');
  const [docForm, setDocForm] = useState({ fees: '', availableDays: [] });

  useEffect(() => {
    if (!docMsg) return;
    const t = setTimeout(() => setDocMsg(''), 3000);
    return () => clearTimeout(t);
  }, [docMsg]);

  useEffect(() => {
    if (!docError) return;
    const t = setTimeout(() => setDocError(''), 4000);
    return () => clearTimeout(t);
  }, [docError]);

  useEffect(() => {
    if (!profileMsg) return;
    const t = setTimeout(() => setProfileMsg(''), 3000);
    return () => clearTimeout(t);
  }, [profileMsg]);

  useEffect(() => {
    if (!profileError) return;
    const t = setTimeout(() => setProfileError(''), 4000);
    return () => clearTimeout(t);
  }, [profileError]);

  useEffect(() => {
    if (!passMsg) return;
    const t = setTimeout(() => setPassMsg(''), 3000);
    return () => clearTimeout(t);
  }, [passMsg]);

  useEffect(() => {
    if (!passError) return;
    const t = setTimeout(() => setPassError(''), 4000);
    return () => clearTimeout(t);
  }, [passError]);

  useEffect(() => {
    if (user) {
      setForm({
        firstname: user.firstname || '', lastname: user.lastname || '',
        age: user.age || '', gender: user.gender || '',
        mobile: user.mobile || '', address: user.address || '',
      });
    }
    fetchDoctorData();
  }, [user]);

  const resetForm = () => {
    setForm({
      firstname: user?.firstname || '', lastname: user?.lastname || '',
      age: user?.age || '', gender: user?.gender || '',
      mobile: user?.mobile || '', address: user?.address || '',
    });
  };

  const fetchDoctorData = async () => {
    try {
      const [drRes, appRes] = await Promise.allSettled([
        doctorAPI.getMyProfile(),
        applicationAPI.getMyApplication(),
      ]);
      if (drRes.status === 'fulfilled') {
        setDoctorProfile(drRes.value.data);
        setDocForm({
          fees: drRes.value.data.fees || '',
          availableDays: drRes.value.data.availableDays || [],
        });
      }
      if (appRes.status === 'fulfilled') setMyApplication(appRes.value.data);
    } catch {  }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handlePassChange = (e) => {
    setPassForm({ ...passForm, [e.target.name]: e.target.value });
    if (passErrors[e.target.name]) setPassErrors((prev) => ({ ...prev, [e.target.name]: '' }));
    if (e.target.name === 'newPassword' && passErrors.confirmPassword) {
      setPassErrors((prev) => ({ ...prev, confirmPassword: '' }));
    }
  };

  const togglePassVisibility = (field) => setShowPass((prev) => ({ ...prev, [field]: !prev[field] }));

  const handleEdit = () => {
    setProfileMsg('');
    setProfileError('');
    setIsEditing(true);
  };

  const handleCancel = () => {
    resetForm();
    setProfileMsg('');
    setProfileError('');
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileError('');
    try {
      const { data } = await userAPI.updateProfile(form);
      setProfileMsg('Profile updated successfully');
      setIsEditing(false);
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Update failed');
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPassMsg('');
    setPassError('');
    setReLogin(false);
    const errs = {};
    if (passForm.newPassword !== passForm.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (passForm.newPassword === passForm.currentPassword) {
      errs.newPassword = 'New password must be different from the current password';
    }
    setPassErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const { data } = await authAPI.changePassword({ currentPassword: passForm.currentPassword, newPassword: passForm.newPassword });
      setPassMsg(data.message);
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPassErrors({});
      setReLogin(true);
    } catch (err) {
      const m = err.response?.data?.message;
      if (m === 'Current password is incorrect') {
        setPassErrors({ currentPassword: m });
      } else {
        setPassError(m || 'Password update failed');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReLogin = async () => {
    await logout();
    navigate('/login');
  };

  const handleDoctorEdit = () => {
    setDocMsg('');
    setDocError('');
    setDocForm({
      fees: doctorProfile?.fees || '',
      availableDays: doctorProfile?.availableDays || [],
    });
    setIsDoctorEditing(true);
  };

  const handleDoctorCancel = () => {
    setDocForm({
      fees: doctorProfile?.fees || '',
      availableDays: doctorProfile?.availableDays || [],
    });
    setDocMsg('');
    setDocError('');
    setIsDoctorEditing(false);
  };

  const handleDocChange = (e) => setDocForm({ ...docForm, [e.target.name]: e.target.value });

  const toggleDocDay = (day) => {
    setDocForm((prev) => ({
      ...prev,
      availableDays: prev.availableDays.includes(day)
        ? prev.availableDays.filter((d) => d !== day)
        : [...prev.availableDays, day],
    }));
  };

  const handleDoctorSubmit = async (e) => {
    e.preventDefault();
    setDocMsg('');
    setDocError('');
    setDoctorSaving(true);
    try {
      const { data } = await doctorAPI.updateMyProfile({
        fees: Number(docForm.fees),
        availableDays: docForm.availableDays,
      });
      setDocMsg('Doctor details updated successfully');
      setDoctorProfile(data.doctor);
      setIsDoctorEditing(false);
    } catch (err) {
      setDocError(err.response?.data?.message || 'Update failed');
    } finally {
      setDoctorSaving(false);
    }
  };

  const fieldLabels = {
    firstname: 'First Name', lastname: 'Last Name', age: 'Age', gender: 'Gender', mobile: 'Mobile', address: 'Address',
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div className="profile-avatar">
          <i className="fas fa-user-circle" />
        </div>
        <div>
          <h2>{user?.role === 'doctor' ? 'Dr. ' : ''}{user?.firstname} {user?.lastname}</h2>
          <p className="role-badge">{user?.role}</p>
          <p>{user?.email}</p>
        </div>
      </div>

      <div className="profile-content">
        <div className="form-card">
          <div className="card-header-row">
            <h3><i className="fas fa-user" /> Profile Details</h3>
            {!isEditing && <button className="btn btn-sm btn-outline" onClick={handleEdit}><i className="fas fa-edit" /> Edit</button>}
          </div>
          {profileMsg && <div className="alert alert-success">{profileMsg}</div>}
          {profileError && <div className="alert alert-error">{profileError}</div>}

          {!isEditing ? (
            <div className="view-fields">
              {Object.keys(fieldLabels).map((key) => (
                <div className="view-field" key={key}>
                  <span className="view-label">{fieldLabels[key]}</span>
                  <span className="view-value">{form[key] || '—'}</span>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="required">First Name</label>
                  <input type="text" name="firstname" value={form.firstname} onChange={handleChange} required />
                </div>
                <div className="form-group">
                  <label className="required">Last Name</label>
                  <input type="text" name="lastname" value={form.lastname} onChange={handleChange} required />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Age</label>
                  <input type="number" name="age" value={form.age} onChange={handleChange} min="1" max="120" step="1" />
                </div>
                <div className="form-group">
                  <label>Gender</label>
                  <select name="gender" value={form.gender} onChange={handleChange}>
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Mobile</label>
                <input type="tel" name="mobile" value={form.mobile} onChange={handleChange} pattern="^\+?\d{7,15}$" title="7-15 digits, optional + prefix" />
              </div>
              <div className="form-group">
                <label>Address</label>
                <input type="text" name="address" value={form.address} onChange={handleChange} />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">Save Changes</button>
                <button type="button" className="btn btn-outline" onClick={handleCancel}>Cancel</button>
              </div>
            </form>
          )}
        </div>

        {user?.role === 'doctor' && doctorProfile && (
          <div className="form-card">
            <div className="card-header-row">
              <h3><i className="fas fa-stethoscope" /> Doctor Details</h3>
              {!isDoctorEditing && (
                <button className="btn btn-sm btn-outline" onClick={handleDoctorEdit}><i className="fas fa-edit" /> Edit</button>
              )}
            </div>
            {docMsg && <div className="alert alert-success">{docMsg}</div>}
            {docError && <div className="alert alert-error">{docError}</div>}

            {!isDoctorEditing ? (
              <div className="view-fields">
                <div className="view-field">
                  <span className="view-label">Registration No</span>
                  <span className="view-value">{doctorProfile.registrationNo || '—'}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Specialization</span>
                  <span className="view-value">{doctorProfile.specialization}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Qualifications</span>
                  <span className="view-value">{doctorProfile.qualifications || '—'}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Experience</span>
                  <span className="view-value">{doctorProfile.experience} years</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Consultation Fees</span>
                  <span className="view-value">₹{doctorProfile.fees}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Available Days</span>
                  <span className="view-value">
                    {doctorProfile.availableDays?.length ? (
                      <span className="day-chips">
                        {doctorProfile.availableDays.map((day) => <span key={day} className="day-chip">{day.slice(0, 3)}</span>)}
                      </span>
                    ) : '—'}
                  </span>
                </div>
                <div className="view-field">
                  <span className="view-label">Status</span>
                  <span className="view-value">
                    <span className={`status-${doctorProfile.isDoctor ? 'active' : 'pending'}`}>{doctorProfile.isDoctor ? 'Active' : doctorProfile.applicationStatus}</span>
                  </span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleDoctorSubmit}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Registration No</label>
                    <input type="text" value={doctorProfile.registrationNo || '—'} disabled />
                  </div>
                  <div className="form-group">
                    <label>Specialization</label>
                    <input type="text" value={doctorProfile.specialization} disabled />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Qualifications</label>
                    <input type="text" value={doctorProfile.qualifications || '—'} disabled />
                  </div>
                  <div className="form-group">
                    <label>Experience</label>
                    <input type="text" value={`${doctorProfile.experience} years`} disabled />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="required">Consultation Fees (₹)</label>
                    <input type="number" name="fees" value={docForm.fees} onChange={handleDocChange} required min="1" placeholder="100" />
                  </div>
                  <div className="form-group">
                    <label className="required">Available Days</label>
                    <div className="day-checkboxes-inline">
                      {DAYS.map((day) => (
                        <label key={day} className="day-checkbox">
                          <input type="checkbox" checked={docForm.availableDays.includes(day)} onChange={() => toggleDocDay(day)} />
                          <span>{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={doctorSaving}>
                    {doctorSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button type="button" className="btn btn-outline" onClick={handleDoctorCancel}>Cancel</button>
                </div>
              </form>
            )}
          </div>
        )}

        <div className="form-card">
          <h3><i className="fas fa-lock" /> Change Password</h3>
          {passMsg && <div className="alert alert-success">{passMsg}</div>}
          {passError && <div className="alert alert-error">{passError}</div>}
          {reLogin && (
            <div className="alert alert-info relogin-alert">
              <span>For security, please log in again with your new password.</span>
              <button className="btn btn-sm btn-primary" onClick={handleReLogin}>Logout &amp; Re-login</button>
            </div>
          )}
          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label className="required">Current Password</label>
              <PasswordInput
                name="currentPassword"
                value={passForm.currentPassword}
                onChange={handlePassChange}
                placeholder="Enter current password"
                show={showPass.currentPassword}
                toggleShow={() => togglePassVisibility('currentPassword')}
              />
              {passErrors.currentPassword && <p className="field-error">{passErrors.currentPassword}</p>}
            </div>
            <div className="form-group">
              <label className="required">New Password</label>
              <PasswordInput
                name="newPassword"
                value={passForm.newPassword}
                onChange={handlePassChange}
                placeholder="Min 6 characters"
                show={showPass.newPassword}
                toggleShow={() => togglePassVisibility('newPassword')}
                minLength="6"
              />
              <div className="criteria-hint">
                <i className={`fas ${passForm.newPassword.length >= 6 ? 'fa-check-circle text-ok' : 'fa-circle fa-2xs'}`} /> At least 6 characters
              </div>
              <PasswordStrength value={passForm.newPassword} />
              {passErrors.newPassword && <p className="field-error">{passErrors.newPassword}</p>}
            </div>
            <div className="form-group">
              <label className="required">Confirm New Password</label>
              <PasswordInput
                name="confirmPassword"
                value={passForm.confirmPassword}
                onChange={handlePassChange}
                placeholder="Re-enter new password"
                show={showPass.confirmPassword}
                toggleShow={() => togglePassVisibility('confirmPassword')}
                minLength="6"
              />
              {passErrors.confirmPassword && <p className="field-error">{passErrors.confirmPassword}</p>}
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {myApplication && !myApplication.isDoctor && (
          <div className="form-card">
            <h3><i className="fas fa-file-alt" /> Application Status</h3>
            <p>Status: <strong className={`status-${myApplication.applicationStatus}`}>{myApplication.applicationStatus}</strong></p>
            {myApplication.applicationStatus === 'pending' && (
              <>
                <p className="status-note">Your application is currently <strong>waiting for approval</strong> by the admin. You will be notified once a decision is made.</p>
                <div className="view-fields">
                <div className="view-field">
                  <span className="view-label">Registration No</span>
                  <span className="view-value">{myApplication.registrationNo || '—'}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Specialization</span>
                  <span className="view-value">{myApplication.specialization}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Qualifications</span>
                  <span className="view-value">{myApplication.qualifications || '—'}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Experience</span>
                  <span className="view-value">{myApplication.experience} years</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Consultation Fees</span>
                  <span className="view-value">₹{myApplication.fees}</span>
                </div>
                <div className="view-field">
                  <span className="view-label">Available Days</span>
                  <span className="view-value">
                    {myApplication.availableDays?.length ? (
                      <span className="day-chips">
                        {myApplication.availableDays.map((day) => <span key={day} className="day-chip">{day.slice(0, 3)}</span>)}
                      </span>
                    ) : '—'}
                  </span>
                </div>
              </div>
              </>
            )}
            {myApplication.applicationStatus === 'rejected' && (
              <>
                <p>Your application was rejected. You can reapply.</p>
                {myApplication.adminMessage && (
                  <p className="reject-reason"><strong>Reason:</strong> {myApplication.adminMessage}</p>
                )}
                <div className="form-actions">
                  <button className="btn btn-primary" onClick={() => navigate('/apply-doctor')}>
                    <i className="fas fa-redo" /> Reapply / Apply as Doctor
                  </button>
                </div>
              </>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
  export default Profile;