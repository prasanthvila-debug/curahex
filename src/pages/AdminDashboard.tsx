import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Users, Activity, FileText, LogOut, ShieldAlert, AlertTriangle, ShieldX, Clock } from 'lucide-react';

export default function AdminDashboard() {
  const { logout, token } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [fraudLogs, setFraudLogs] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, usersRes, fraudRes] = await Promise.all([
          fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/admin/users', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/admin/fraud-logs', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        
        if (statsRes.ok) setStats(await statsRes.json());
        if (usersRes.ok) setUsers(await usersRes.json());
        if (fraudRes.ok) setFraudLogs(await fraudRes.json());
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <ShieldAlert className="w-6 h-6 text-red-500" />
          <h1 className="text-xl font-bold text-white">Admin Fraud Monitoring Dashboard</h1>
        </div>
        <button onClick={logout} className="flex items-center space-x-2 text-slate-300 hover:text-white transition-colors">
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </nav>

      <main className="p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-800 mb-6">Fraud Analytics</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center space-x-4">
              <div className="p-3 bg-blue-100 text-blue-600 rounded-lg">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Total Prescriptions</p>
                <p className="text-2xl font-bold text-slate-800">{stats?.prescriptions || 0}</p>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-red-200 flex items-center space-x-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-lg">
                <ShieldX className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Fraud Attempts</p>
                <p className="text-2xl font-bold text-red-600">{stats?.fraudAttempts || 0}</p>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-orange-200 flex items-center space-x-4">
              <div className="p-3 bg-orange-100 text-orange-600 rounded-lg">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Suspicious Scans</p>
                <p className="text-2xl font-bold text-orange-600">{stats?.suspiciousScans || 0}</p>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-purple-200 flex items-center space-x-4">
              <div className="p-3 bg-purple-100 text-purple-600 rounded-lg">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-slate-500 font-medium">Expired Used</p>
                <p className="text-2xl font-bold text-purple-600">{stats?.expiredUsed || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-8">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-red-50">
            <div className="flex items-center space-x-2">
              <ShieldX className="w-5 h-5 text-red-600" />
              <h2 className="text-lg font-semibold text-red-800">Fraud Logs</h2>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                  <th className="px-6 py-3 font-medium">Time</th>
                  <th className="px-6 py-3 font-medium">Prescription ID</th>
                  <th className="px-6 py-3 font-medium">Detected Issue</th>
                  <th className="px-6 py-3 font-medium">Pharmacy</th>
                </tr>
              </thead>
              <tbody className="text-sm text-slate-700">
                {fraudLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No fraud attempts detected yet.</td>
                  </tr>
                ) : (
                  fraudLogs.map(log => (
                    <tr key={log.id} className="border-b border-slate-100 hover:bg-red-50/50">
                      <td className="px-6 py-4 font-medium whitespace-nowrap">{new Date(log.detected_time).toLocaleString()}</td>
                      <td className="px-6 py-4 font-mono text-xs">{log.prescription_id || 'Unknown'}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          {log.detected_issue}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {log.pharmacy_name ? (
                          <div>
                            <p className="font-medium text-slate-800">{log.pharmacy_name}</p>
                            <p className="text-xs text-slate-500">{log.pharmacist_name}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Unauthenticated Scan</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-800">System Users</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Username</th>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-6 py-3 font-medium">Role</th>
                  <th className="px-6 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="text-sm text-slate-700">
                {users.map(u => (
                  <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium">{u.name}</td>
                    <td className="px-6 py-4">{u.username}</td>
                    <td className="px-6 py-4">{u.email}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        u.role === 'admin' ? 'bg-red-100 text-red-700' :
                        u.role === 'doctor' ? 'bg-blue-100 text-blue-700' :
                        u.role === 'pharmacist' ? 'bg-purple-100 text-purple-700' :
                        'bg-emerald-100 text-emerald-700'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">{new Date(u.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
