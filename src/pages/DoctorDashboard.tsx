import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Stethoscope, LogOut, Plus, FileText, User, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';

export default function DoctorDashboard() {
  const { logout, token, user } = useAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [notes, setNotes] = useState('');
  const [medications, setMedications] = useState([{ medicine_name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [patientsRes, presRes] = await Promise.all([
          fetch('/api/doctor/patients', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/doctor/prescriptions', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        
        if (patientsRes.ok) setPatients(await patientsRes.json());
        if (presRes.ok) setPrescriptions(await presRes.json());
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, [token]);

  const handleAddMedication = () => {
    setMedications([...medications, { medicine_name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const handleMedicationChange = (index: number, field: string, value: string) => {
    const updated = [...medications];
    updated[index] = { ...updated[index], [field]: value };
    setMedications(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/doctor/prescriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          patient_id: selectedPatient,
          notes,
          medications
        })
      });

      if (res.ok) {
        setShowModal(false);
        setNotes('');
        setMedications([{ medicine_name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
        // Refresh prescriptions
        const presRes = await fetch('/api/doctor/prescriptions', { headers: { Authorization: `Bearer ${token}` } });
        if (presRes.ok) setPrescriptions(await presRes.json());
      } else {
        const data = await res.json();
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Stethoscope className="w-6 h-6 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-800">Doctor Portal</h1>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-sm font-medium text-slate-600">Dr. {user?.name}</span>
          <button onClick={logout} className="flex items-center space-x-2 text-slate-600 hover:text-red-600 transition-colors">
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      <main className="p-8 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-bold text-slate-800">Recent Prescriptions</h2>
          <button
            onClick={() => setShowModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium flex items-center space-x-2 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>New Prescription</span>
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                <th className="px-6 py-3 font-medium">Prescription ID</th>
                <th className="px-6 py-3 font-medium">Patient Name</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="text-sm text-slate-700">
              {prescriptions.map(p => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">{p.id.substring(0, 8)}...</td>
                  <td className="px-6 py-4 font-medium">{p.patient_name}</td>
                  <td className="px-6 py-4">{new Date(p.created_at).toLocaleDateString()}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      p.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                      p.status === 'dispensed' ? 'bg-slate-100 text-slate-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {p.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <Link to={`/prescription/${p.id}`} className="text-blue-600 hover:underline font-medium flex items-center space-x-1">
                      <FileText className="w-4 h-4" />
                      <span>View</span>
                    </Link>
                  </td>
                </tr>
              ))}
              {prescriptions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No prescriptions generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center sticky top-0 bg-white z-10">
              <h3 className="text-xl font-bold text-slate-800">Create Digital Prescription</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Select Patient</label>
                <select
                  required
                  value={selectedPatient}
                  onChange={(e) => setSelectedPatient(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="">-- Select Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.email})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Clinical Notes / Diagnosis</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
                  placeholder="Patient symptoms, diagnosis, etc."
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-4">
                  <h4 className="font-semibold text-slate-800">Medications</h4>
                  <button
                    type="button"
                    onClick={handleAddMedication}
                    className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center space-x-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Medicine</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {medications.map((med, index) => (
                    <div key={index} className="p-4 border border-slate-200 rounded-lg bg-slate-50 grid grid-cols-2 gap-4">
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-500 mb-1">Medicine Name</label>
                        <input
                          required
                          type="text"
                          value={med.medicine_name}
                          onChange={(e) => handleMedicationChange(index, 'medicine_name', e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          placeholder="e.g., Amoxicillin 500mg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Dosage</label>
                        <input
                          required
                          type="text"
                          value={med.dosage}
                          onChange={(e) => handleMedicationChange(index, 'dosage', e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          placeholder="e.g., 1 tablet"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Frequency</label>
                        <input
                          required
                          type="text"
                          value={med.frequency}
                          onChange={(e) => handleMedicationChange(index, 'frequency', e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          placeholder="e.g., Twice a day (BD)"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Duration</label>
                        <input
                          required
                          type="text"
                          value={med.duration}
                          onChange={(e) => handleMedicationChange(index, 'duration', e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          placeholder="e.g., 5 days"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Instructions</label>
                        <input
                          type="text"
                          value={med.instructions}
                          onChange={(e) => handleMedicationChange(index, 'instructions', e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                          placeholder="e.g., After meals"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-4 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center space-x-2"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Generate Secure Prescription</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
