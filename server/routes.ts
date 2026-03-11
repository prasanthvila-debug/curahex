import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jwt-simple';
import crypto from 'crypto';
import db from './db.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-for-dev';

// Middleware to verify JWT token
export const authenticate = (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const decoded = jwt.decode(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Middleware for role-based access
export const authorize = (roles: string[]) => {
  return (req: any, res: any, next: any) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
};

// --- AUTH ROUTES ---
router.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (user.is_verified === 0 && user.role !== 'admin') {
    return res.status(403).json({ error: 'Account not verified. Please verify your OTP.' });
  }

  const token = jwt.encode({ id: user.id, username: user.username, role: user.role, name: user.name }, JWT_SECRET);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role, name: user.name } });
});

router.post('/auth/register', (req, res) => {
  const { username, password, role, name, email, mobile, ...details } = req.body;
  
  try {
    const hash = bcrypt.hashSync(password, 10);
    // Insert user with is_verified = 0
    const result = db.prepare('INSERT INTO users (username, password, role, name, email, mobile, is_verified) VALUES (?, ?, ?, ?, ?, ?, 0)').run(username, hash, role, name, email, mobile);
    const userId = result.lastInsertRowid;

    if (role === 'patient') {
      db.prepare('INSERT INTO patients (user_id, dob, gender, contact_number, address) VALUES (?, ?, ?, ?, ?)').run(userId, details.dob, details.gender, mobile, details.address);
    } else if (role === 'doctor') {
      db.prepare('INSERT INTO doctors (user_id, specialization, license_number, hospital_name, contact_number) VALUES (?, ?, ?, ?, ?)').run(userId, details.specialization, details.license_number, details.hospital_name, mobile);
    } else if (role === 'pharmacist') {
      db.prepare('INSERT INTO pharmacies (user_id, pharmacy_name, license_number, address, contact_number) VALUES (?, ?, ?, ?, ?)').run(userId, details.pharmacy_name, details.license_number, details.address, mobile);
    }

    // Generate OTPs
    const emailOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const mobileOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60000).toISOString(); // 5 minutes

    db.prepare('INSERT INTO otps (user_id, email_otp, mobile_otp, expires_at) VALUES (?, ?, ?, ?)').run(userId, emailOtp, mobileOtp, expiresAt);

    // Simulate sending OTPs
    console.log(`[OTP] Sending Email OTP ${emailOtp} to ${email}`);
    console.log(`[OTP] Sending Mobile OTP ${mobileOtp} to ${mobile}`);

    res.status(201).json({ message: 'User registered successfully. Please verify OTP.', userId });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.post('/auth/verify-otp', (req, res) => {
  const { userId, emailOtp, mobileOtp } = req.body;

  const otpRecord = db.prepare('SELECT * FROM otps WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(userId) as any;

  if (!otpRecord) {
    return res.status(400).json({ error: 'No OTP found for this user.' });
  }

  if (new Date(otpRecord.expires_at) < new Date()) {
    return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
  }

  if (otpRecord.attempts >= 3) {
    return res.status(400).json({ error: 'Maximum OTP attempts reached. Please request a new one.' });
  }

  if (otpRecord.email_otp !== emailOtp || otpRecord.mobile_otp !== mobileOtp) {
    db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE id = ?').run(otpRecord.id);
    return res.status(400).json({ error: 'Invalid OTP.' });
  }

  // OTP is valid
  db.prepare('UPDATE users SET is_verified = 1 WHERE id = ?').run(userId);
  
  res.json({ status: 'VERIFIED', message: 'Account verified successfully. You can now login.' });
});

router.post('/auth/resend-otp', (req, res) => {
  const { userId } = req.body;

  const user = db.prepare('SELECT email, mobile FROM users WHERE id = ?').get(userId) as any;
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const emailOtp = Math.floor(100000 + Math.random() * 900000).toString();
  const mobileOtp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60000).toISOString(); // 5 minutes

  db.prepare('INSERT INTO otps (user_id, email_otp, mobile_otp, expires_at) VALUES (?, ?, ?, ?)').run(userId, emailOtp, mobileOtp, expiresAt);

  // Simulate sending OTPs
  console.log(`[OTP Resend] Sending Email OTP ${emailOtp} to ${user.email}`);
  console.log(`[OTP Resend] Sending Mobile OTP ${mobileOtp} to ${user.mobile}`);

  res.json({ message: 'OTP resent successfully.' });
});

// --- ADMIN ROUTES ---
router.get('/admin/stats', authenticate, authorize(['admin']), (req, res) => {
  const doctors = db.prepare("SELECT count(*) as count FROM users WHERE role = 'doctor'").get() as any;
  const patients = db.prepare("SELECT count(*) as count FROM users WHERE role = 'patient'").get() as any;
  const pharmacies = db.prepare("SELECT count(*) as count FROM users WHERE role = 'pharmacist'").get() as any;
  const prescriptions = db.prepare("SELECT count(*) as count FROM prescriptions").get() as any;
  
  const fraudAttempts = db.prepare("SELECT count(*) as count FROM fraud_logs").get() as any;
  const suspiciousScans = db.prepare("SELECT count(*) as count FROM fraud_logs WHERE detected_issue LIKE '%Multiple Pharmacy Scans%'").get() as any;
  const expiredUsed = db.prepare("SELECT count(*) as count FROM fraud_logs WHERE detected_issue = 'Expired Prescription'").get() as any;

  res.json({
    doctors: doctors.count,
    patients: patients.count,
    pharmacies: pharmacies.count,
    prescriptions: prescriptions.count,
    fraudAttempts: fraudAttempts.count,
    suspiciousScans: suspiciousScans.count,
    expiredUsed: expiredUsed.count
  });
});

router.get('/admin/users', authenticate, authorize(['admin']), (req, res) => {
  const users = db.prepare('SELECT id, username, role, name, email, created_at FROM users').all();
  res.json(users);
});

router.get('/admin/fraud-logs', authenticate, authorize(['admin']), (req, res) => {
  const logs = db.prepare(`
    SELECT f.id, f.prescription_id, f.detected_issue, f.detected_time, 
           p.pharmacy_name, u.name as pharmacist_name
    FROM fraud_logs f
    LEFT JOIN pharmacies p ON f.pharmacy_id = p.id
    LEFT JOIN users u ON p.user_id = u.id
    ORDER BY f.detected_time DESC
  `).all();
  res.json(logs);
});

// --- DOCTOR ROUTES ---
router.get('/doctor/patients', authenticate, authorize(['doctor']), (req, res) => {
  const patients = db.prepare(`
    SELECT p.id, u.name, u.email, p.dob, p.gender, p.contact_number 
    FROM patients p JOIN users u ON p.user_id = u.id
  `).all();
  res.json(patients);
});

router.post('/doctor/prescriptions', authenticate, authorize(['doctor']), (req: any, res) => {
  const { patient_id, notes, medications } = req.body;
  const doctor = db.prepare('SELECT id, hospital_name, license_number FROM doctors WHERE user_id = ?').get(req.user.id) as any;
  
  if (!doctor) return res.status(400).json({ error: 'Doctor profile not found' });

  const prescriptionId = crypto.randomUUID();
  const timestamp = new Date().toISOString();

  // Create SHA-256 Hash
  const dataToHash = `${doctor.id}-${patient_id}-${prescriptionId}-${timestamp}-${JSON.stringify(medications)}`;
  const hash = crypto.createHash('sha256').update(dataToHash).digest('hex');

  const insertPrescription = db.transaction(() => {
    db.prepare('INSERT INTO prescriptions (id, doctor_id, patient_id, notes, hash, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      prescriptionId, doctor.id, patient_id, notes, hash, timestamp
    );

    const insertMed = db.prepare('INSERT INTO medications (prescription_id, medicine_name, dosage, frequency, duration, instructions) VALUES (?, ?, ?, ?, ?, ?)');
    for (const med of medications) {
      insertMed.run(prescriptionId, med.medicine_name, med.dosage, med.frequency, med.duration, med.instructions);
    }
  });

  try {
    insertPrescription();
    res.status(201).json({ prescriptionId, hash, message: 'Prescription created successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/doctor/prescriptions', authenticate, authorize(['doctor']), (req: any, res) => {
  const doctor = db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(req.user.id) as any;
  if (!doctor) return res.status(400).json({ error: 'Doctor profile not found' });

  const prescriptions = db.prepare(`
    SELECT pr.id, pr.created_at, pr.status, u.name as patient_name
    FROM prescriptions pr
    JOIN patients p ON pr.patient_id = p.id
    JOIN users u ON p.user_id = u.id
    WHERE pr.doctor_id = ?
    ORDER BY pr.created_at DESC
  `).all(doctor.id);
  res.json(prescriptions);
});

// --- PATIENT ROUTES ---
router.get('/patient/prescriptions', authenticate, authorize(['patient']), (req: any, res) => {
  const patient = db.prepare('SELECT id FROM patients WHERE user_id = ?').get(req.user.id) as any;
  if (!patient) return res.status(400).json({ error: 'Patient profile not found' });

  const prescriptions = db.prepare(`
    SELECT pr.id, pr.created_at, pr.status, u.name as doctor_name, d.hospital_name
    FROM prescriptions pr
    JOIN doctors d ON pr.doctor_id = d.id
    JOIN users u ON d.user_id = u.id
    WHERE pr.patient_id = ?
    ORDER BY pr.created_at DESC
  `).all(patient.id);
  res.json(prescriptions);
});

router.get('/prescriptions/:id', authenticate, (req: any, res) => {
  const prescription = db.prepare(`
    SELECT pr.*, 
           du.name as doctor_name, d.hospital_name, d.license_number as doctor_license,
           pu.name as patient_name, p.dob as patient_dob, p.gender as patient_gender
    FROM prescriptions pr
    JOIN doctors d ON pr.doctor_id = d.id
    JOIN users du ON d.user_id = du.id
    JOIN patients p ON pr.patient_id = p.id
    JOIN users pu ON p.user_id = pu.id
    WHERE pr.id = ?
  `).get(req.params.id) as any;

  if (!prescription) return res.status(404).json({ error: 'Prescription not found' });

  const medications = db.prepare('SELECT * FROM medications WHERE prescription_id = ?').all(prescription.id);
  
  res.json({ ...prescription, medications });
});

// --- PHARMACIST ROUTES ---
router.post('/pharmacist/verify', authenticate, authorize(['pharmacist']), (req: any, res) => {
  const { prescription_id } = req.body;
  
  const prescription = db.prepare(`
    SELECT pr.*, d.id as doctor_id, p.id as patient_id,
           du.name as doctor_name, d.hospital_name, d.license_number as doctor_license,
           pu.name as patient_name, p.dob as patient_dob
    FROM prescriptions pr
    JOIN doctors d ON pr.doctor_id = d.id
    JOIN users du ON d.user_id = du.id
    JOIN patients p ON pr.patient_id = p.id
    JOIN users pu ON p.user_id = pu.id
    WHERE pr.id = ?
  `).get(prescription_id) as any;

  if (!prescription) return res.status(404).json({ error: 'Prescription not found' });

  const medications = db.prepare('SELECT medicine_name, dosage, frequency, duration, instructions FROM medications WHERE prescription_id = ?').all(prescription_id);

  // Recompute hash
  const dataToHash = `${prescription.doctor_id}-${prescription.patient_id}-${prescription.id}-${prescription.created_at}-${JSON.stringify(medications)}`;
  const computedHash = crypto.createHash('sha256').update(dataToHash).digest('hex');

  const isValid = computedHash === prescription.hash;

  res.json({
    isValid,
    prescription: {
      ...prescription,
      medications
    }
  });
});

// --- NEW VERIFICATION ENDPOINT (Requested Format) ---
router.get('/prescription/verify/:id', authenticate, (req: any, res) => {
  const prescription_id = req.params.id;
  
  let pharmacyId = null;
  if (req.user && req.user.role === 'pharmacist') {
    const pharmacy = db.prepare('SELECT id FROM pharmacies WHERE user_id = ?').get(req.user.id) as any;
    if (pharmacy) pharmacyId = pharmacy.id;
  }
  
  const prescription = db.prepare(`
    SELECT pr.*, d.id as doctor_id, p.id as patient_id,
           du.name as doctor_name, d.hospital_name, d.license_number as doctor_license,
           pu.name as patient_name, p.dob as patient_dob
    FROM prescriptions pr
    JOIN doctors d ON pr.doctor_id = d.id
    JOIN users du ON d.user_id = du.id
    JOIN patients p ON pr.patient_id = p.id
    JOIN users pu ON p.user_id = pu.id
    WHERE pr.id = ?
  `).get(prescription_id) as any;

  if (!prescription) {
    db.prepare('INSERT INTO fraud_logs (prescription_id, detected_issue, pharmacy_id) VALUES (?, ?, ?)').run(prescription_id, 'Fake QR Code / Prescription Not Found', pharmacyId);
    return res.json({ status: "INVALID", fraudRisk: "HIGH", reason: "Fake QR Code" });
  }

  const medications = db.prepare('SELECT medicine_name, dosage, frequency, duration, instructions FROM medications WHERE prescription_id = ?').all(prescription_id) as any[];

  // Recompute hash
  const dataToHash = `${prescription.doctor_id}-${prescription.patient_id}-${prescription.id}-${prescription.created_at}-${JSON.stringify(medications)}`;
  const computedHash = crypto.createHash('sha256').update(dataToHash).digest('hex');

  const isValid = computedHash === prescription.hash;

  if (!isValid) {
    db.prepare('INSERT INTO fraud_logs (prescription_id, detected_issue, pharmacy_id) VALUES (?, ?, ?)').run(prescription_id, 'Tampered Prescription Data', pharmacyId);
    return res.json({ status: "INVALID", fraudRisk: "HIGH", reason: "Tampered Prescription Data" });
  }

  // Check Expiration (30 days)
  const createdDate = new Date(prescription.created_at);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - createdDate.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays > 30) {
    db.prepare('INSERT INTO fraud_logs (prescription_id, detected_issue, pharmacy_id) VALUES (?, ?, ?)').run(prescription_id, 'Expired Prescription', pharmacyId);
    return res.json({ status: "INVALID", fraudRisk: "HIGH", reason: "Expired Prescription" });
  }

  // Log scan and check multiple scans
  if (pharmacyId) {
    db.prepare('INSERT INTO scan_history (prescription_id, pharmacy_id) VALUES (?, ?)').run(prescription_id, pharmacyId);
    
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const scanCount = db.prepare('SELECT COUNT(*) as count FROM scan_history WHERE prescription_id = ? AND scan_time >= ?').get(prescription_id, twentyFourHoursAgo) as any;
    
    if (scanCount.count > 5) {
      db.prepare('INSERT INTO fraud_logs (prescription_id, detected_issue, pharmacy_id) VALUES (?, ?, ?)').run(prescription_id, 'Multiple Pharmacy Scans (>5 in 24h)', pharmacyId);
      return res.json({ status: "INVALID", fraudRisk: "HIGH", reason: "Multiple Pharmacy Scans Detected" });
    }
  }

  const medicinesStr = medications.map(m => m.medicine_name).join(', ');

  res.json({
    status: "VALID",
    fraudRisk: "LOW",
    doctorName: prescription.doctor_name,
    patientName: prescription.patient_name,
    medicines: medicinesStr,
    issuedDate: prescription.created_at
  });
});

router.post('/pharmacist/dispense/:id', authenticate, authorize(['pharmacist']), (req: any, res) => {
  const result = db.prepare("UPDATE prescriptions SET status = 'dispensed' WHERE id = ? AND status = 'active'").run(req.params.id);
  
  if (result.changes === 0) {
    return res.status(400).json({ error: 'Prescription cannot be dispensed (may already be dispensed or revoked)' });
  }

  res.json({ message: 'Medicine dispensed successfully' });
});

export default router;
