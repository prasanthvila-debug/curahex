import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, LogOut, FileText, Download, Share2 } from 'lucide-react';
import { Link } from 'react-router';

export default function PatientDashboard() {
  const { logout, token, user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/patient/prescriptions', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setPrescriptions(await res.json());
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <User className="w-6 h-6 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-800">Patient Portal</h1>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-sm font-medium text-slate-600">{user?.name}</span>
          <button onClick={logout} className="flex items-center space-x-2 text-slate-600 hover:text-red-600 transition-colors">
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      <main className="p-8 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-bold text-slate-800">My Prescriptions</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {prescriptions.map(p => (
            <div key={p.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                  <FileText className="w-6 h-6" />
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  p.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                  p.status === 'dispensed' ? 'bg-slate-100 text-slate-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {p.status.toUpperCase()}
                </span>
              </div>
              
              <h3 className="text-lg font-bold text-slate-800 mb-1">Dr. {p.doctor_name}</h3>
              <p className="text-sm text-slate-500 mb-4">{p.hospital_name}</p>
              
              <div className="flex items-center justify-between text-sm text-slate-500 mb-6">
                <span>Date: {new Date(p.created_at).toLocaleDateString()}</span>
                <span className="font-mono text-xs">ID: {p.id.substring(0, 8)}</span>
              </div>
              
              <div className="flex space-x-3">
                <Link
                  to={`/prescription/${p.id}`}
                  className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 py-2 rounded-lg font-medium text-sm text-center transition-colors"
                >
                  View Details
                </Link>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/prescription/${p.id}`);
                    alert('Prescription link copied to clipboard!');
                  }}
                  className="p-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg transition-colors"
                  title="Share"
                >
                  <Share2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
          
          {prescriptions.length === 0 && (
            <div className="col-span-full text-center py-12 bg-white rounded-xl border border-slate-200">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">No Prescriptions Found</h3>
              <p className="text-slate-500">You don't have any digital prescriptions yet.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
