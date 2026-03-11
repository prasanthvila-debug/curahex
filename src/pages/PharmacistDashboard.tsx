import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { Pill, LogOut, ScanLine, CheckCircle, XCircle, Upload, Camera } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import jsQR from 'jsqr';

export default function PharmacistDashboard() {
  const { logout, token, user } = useAuth();
  const [activeTab, setActiveTab] = useState<'camera' | 'upload'>('camera');
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let scanner: Html5QrcodeScanner | null = null;
    
    if (activeTab === 'camera' && !scanResult) {
      scanner = new Html5QrcodeScanner('reader', { qrbox: { width: 250, height: 250 }, fps: 5 }, false);
      
      scanner.render(
        (decodedText) => {
          let id = decodedText;
          try {
            const url = new URL(decodedText);
            const parts = url.pathname.split('/');
            id = parts[parts.length - 1];
          } catch (e) {
            // Not a URL
          }
          setScanResult(id);
          scanner?.clear();
        },
        () => {} // ignore scan errors
      );
    }

    return () => {
      if (scanner) {
        scanner.clear().catch(console.error);
      }
    };
  }, [activeTab, scanResult]);

  useEffect(() => {
    if (scanResult) {
      verifyPrescription(scanResult);
    }
  }, [scanResult]);

  const verifyPrescription = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/prescription/verify/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const data = await res.json();
      if (res.ok && data.status) {
        setVerificationResult(data);
      } else {
        setError('Failed to verify prescription');
        setVerificationResult(null);
      }
    } catch (err: any) {
      setError(err.message);
      setVerificationResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        
        if (code) {
          let id = code.data;
          try {
            const url = new URL(code.data);
            const parts = url.pathname.split('/');
            id = parts[parts.length - 1];
          } catch (e) {}
          setScanResult(id);
        } else {
          setError('No QR code found in the uploaded image.');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const resetScanner = () => {
    setScanResult(null);
    setVerificationResult(null);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Pill className="w-6 h-6 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-800">Pharmacy Portal</h1>
        </div>
        <div className="flex items-center space-x-6">
          <span className="text-sm font-medium text-slate-600">{user?.name}</span>
          <button onClick={logout} className="flex items-center space-x-2 text-slate-600 hover:text-red-600 transition-colors">
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      <main className="p-8 max-w-7xl mx-auto flex flex-col items-center">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Prescription Verification</h2>
          <p className="text-slate-500">Scan or upload a QR code to verify prescription authenticity.</p>
        </div>

        {!scanResult && !verificationResult && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 w-full max-w-md">
            <div className="flex border-b border-slate-200 mb-6">
              <button
                onClick={() => setActiveTab('camera')}
                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center space-x-2 border-b-2 transition-colors ${
                  activeTab === 'camera' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>Camera Scanner</span>
              </button>
              <button
                onClick={() => setActiveTab('upload')}
                className={`flex-1 py-3 text-sm font-medium flex items-center justify-center space-x-2 border-b-2 transition-colors ${
                  activeTab === 'upload' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Upload QR Image</span>
              </button>
            </div>

            {activeTab === 'camera' && (
              <div>
                <div id="reader" className="w-full overflow-hidden rounded-lg"></div>
                <div className="mt-6 text-center text-sm text-slate-500 flex items-center justify-center space-x-2">
                  <ScanLine className="w-4 h-4" />
                  <span>Position QR code within the frame</span>
                </div>
              </div>
            )}

            {activeTab === 'upload' && (
              <div className="text-center py-8">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  ref={fileInputRef}
                  className="hidden"
                  id="qr-upload"
                />
                <label
                  htmlFor="qr-upload"
                  className="cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-12 hover:bg-slate-50 hover:border-blue-400 transition-colors"
                >
                  <Upload className="w-12 h-12 text-slate-400 mb-4" />
                  <span className="text-sm font-medium text-slate-700 mb-1">Click to upload QR image</span>
                  <span className="text-xs text-slate-500">PNG, JPG up to 5MB</span>
                </label>
              </div>
            )}
          </div>
        )}

        {loading && <div className="mt-8 text-blue-600 font-medium">Verifying...</div>}

        {error && (
          <div className="mt-8 bg-red-50 border border-red-200 text-red-700 p-6 rounded-xl w-full max-w-md text-center">
            <XCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
            <h3 className="text-lg font-bold mb-2">Verification Failed</h3>
            <p>{error}</p>
            <button
              onClick={resetScanner}
              className="mt-6 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-medium transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {verificationResult && (
          <div className="mt-8 w-full max-w-2xl">
            {verificationResult.status === 'VALID' ? (
              <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-t-xl text-center">
                <CheckCircle className="w-12 h-12 mx-auto mb-4 text-emerald-500" />
                <h3 className="text-xl font-bold text-emerald-800 mb-2">✅ Valid Prescription</h3>
                <p className="text-emerald-600 font-medium">Authentic and Safe to Dispense</p>
              </div>
            ) : (
              <div className="bg-red-50 border border-red-200 p-6 rounded-t-xl text-center">
                <XCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
                <h3 className="text-xl font-bold text-red-800 mb-2">⚠ FRAUD ALERT</h3>
                <p className="text-red-600 font-medium">Do NOT dispense medicine. Report to Admin.</p>
              </div>
            )}

            {verificationResult.status === 'VALID' && (
              <div className="bg-white border-x border-b border-slate-200 rounded-b-xl p-6 shadow-sm">
                <div className="grid grid-cols-2 gap-6 mb-8">
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Doctor Details</h4>
                    <p className="font-medium text-slate-800">Dr. {verificationResult.doctorName}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Patient Details</h4>
                    <p className="font-medium text-slate-800">{verificationResult.patientName}</p>
                  </div>
                </div>

                <div className="mb-8">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Prescribed Medications</h4>
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <p className="font-bold text-slate-800">{verificationResult.medicines}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-6 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-400">Issued Date</p>
                    <p className="font-medium text-slate-800">
                      {new Date(verificationResult.issuedDate).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Fraud Risk</p>
                    <p className="font-bold text-emerald-600">{verificationResult.fraudRisk}</p>
                  </div>
                </div>
                
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={resetScanner}
                    className="px-6 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-medium transition-colors"
                  >
                    Scan Another
                  </button>
                </div>
              </div>
            )}
            
            {verificationResult.status === 'INVALID' && (
              <div className="bg-white border-x border-b border-slate-200 rounded-b-xl p-6 shadow-sm">
                <div className="mb-6">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Prescription ID</h4>
                  <p className="font-mono text-slate-800">{scanResult}</p>
                </div>
                
                <div className="mb-6">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Reason</h4>
                  <p className="font-bold text-red-600">{verificationResult.reason}</p>
                </div>
                
                <div className="mb-8">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Fraud Risk</h4>
                  <p className="font-bold text-red-600">{verificationResult.fraudRisk}</p>
                </div>

                <div className="flex justify-center pt-6 border-t border-slate-100">
                  <button
                    onClick={resetScanner}
                    className="px-6 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-medium transition-colors"
                  >
                    Scan Another
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
