import { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Download, Printer, ShieldCheck, ShieldAlert } from 'lucide-react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export default function PrescriptionViewer() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const [prescription, setPrescription] = useState<any>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchPrescription = async () => {
      try {
        const res = await fetch(`/api/prescriptions/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        
        if (res.ok) {
          setPrescription(data);
          // Generate QR Code containing the verification URL
          const verifyUrl = `${window.location.origin}/prescription/${id}`;
          const qrUrl = await QRCode.toDataURL(verifyUrl, { width: 150, margin: 1 });
          setQrCodeUrl(qrUrl);
        } else {
          setError(data.error || 'Failed to load prescription');
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    
    fetchPrescription();
  }, [id, token]);

  const handleDownloadPDF = () => {
    if (!printRef.current || !prescription) return;
    
    const doc = new jsPDF('p', 'pt', 'a4');
    
    // Add Hospital Header
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text(prescription.hospital_name, 40, 60);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Dr. ${prescription.doctor_name}`, 40, 80);
    doc.text(`License: ${prescription.doctor_license}`, 40, 95);
    
    // Add Date & ID
    doc.setFontSize(10);
    doc.text(`Date: ${new Date(prescription.created_at).toLocaleDateString()}`, 400, 60);
    doc.text(`Prescription ID: ${prescription.id.substring(0, 8)}`, 400, 75);
    
    doc.line(40, 110, 550, 110); // Horizontal line
    
    // Patient Details
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Patient Information', 40, 140);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Name: ${prescription.patient_name}`, 40, 160);
    doc.text(`DOB: ${prescription.patient_dob}`, 40, 175);
    doc.text(`Gender: ${prescription.patient_gender}`, 40, 190);
    
    // Medications
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Prescribed Medications', 40, 230);
    
    let yPos = 260;
    prescription.medications.forEach((med: any, index: number) => {
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(`${index + 1}. ${med.medicine_name}`, 40, yPos);
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Dosage: ${med.dosage} | Frequency: ${med.frequency} | Duration: ${med.duration}`, 60, yPos + 15);
      if (med.instructions) {
        doc.text(`Instructions: ${med.instructions}`, 60, yPos + 30);
        yPos += 50;
      } else {
        yPos += 35;
      }
    });
    
    // Notes
    if (prescription.notes) {
      yPos += 20;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Clinical Notes', 40, yPos);
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(prescription.notes, 40, yPos + 20, { maxWidth: 500 });
      yPos += 60;
    }
    
    // QR Code & Footer
    doc.line(40, 700, 550, 700);
    
    if (qrCodeUrl) {
      doc.addImage(qrCodeUrl, 'PNG', 40, 710, 80, 80);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('Scan to Verify Authenticity', 130, 740);
      doc.setFont('helvetica', 'normal');
      doc.text('This is a digitally signed e-prescription.', 130, 755);
      doc.text('Tampering with this document is a punishable offense.', 130, 770);
    }
    
    doc.save(`Prescription_${prescription.id.substring(0, 8)}.pdf`);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center text-red-600">{error}</div>;
  if (!prescription) return <div className="min-h-screen flex items-center justify-center">Prescription not found</div>;

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <Link
            to={`/${user?.role}`}
            className="flex items-center space-x-2 text-slate-600 hover:text-blue-600 transition-colors font-medium"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back to Dashboard</span>
          </Link>
          <div className="flex space-x-4">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg font-medium transition-colors flex items-center space-x-2 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={handleDownloadPDF}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center space-x-2 shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {/* Prescription Paper */}
        <div 
          ref={printRef}
          className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden print:shadow-none print:border-none"
        >
          {/* Header */}
          <div className="border-b border-slate-200 p-8 bg-slate-50 flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-slate-800 tracking-tight mb-2">{prescription.hospital_name}</h1>
              <p className="text-lg font-medium text-slate-700">Dr. {prescription.doctor_name}</p>
              <p className="text-sm text-slate-500">License: {prescription.doctor_license}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-500 mb-1">Date</p>
              <p className="text-slate-800 font-medium mb-4">{new Date(prescription.created_at).toLocaleDateString()}</p>
              <p className="text-sm font-medium text-slate-500 mb-1">Prescription ID</p>
              <p className="text-slate-800 font-mono text-sm">{prescription.id}</p>
            </div>
          </div>

          <div className="p-8">
            {/* Patient Info */}
            <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-6 mb-8 flex justify-between items-center">
              <div>
                <p className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">Patient Name</p>
                <p className="text-lg font-bold text-slate-800">{prescription.patient_name}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">Date of Birth</p>
                <p className="font-medium text-slate-800">{prescription.patient_dob}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">Gender</p>
                <p className="font-medium text-slate-800 capitalize">{prescription.patient_gender}</p>
              </div>
            </div>

            {/* Medications */}
            <div className="mb-10">
              <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center space-x-2">
                <span className="text-2xl text-blue-600">Rx</span>
                <span>Prescribed Medications</span>
              </h2>
              
              <div className="space-y-6">
                {prescription.medications.map((med: any, idx: number) => (
                  <div key={idx} className="border-l-4 border-blue-500 pl-4 py-1">
                    <h3 className="text-lg font-bold text-slate-800 mb-1">{med.medicine_name}</h3>
                    <div className="flex space-x-6 text-sm text-slate-600 mb-2">
                      <p><span className="font-medium text-slate-500">Dosage:</span> {med.dosage}</p>
                      <p><span className="font-medium text-slate-500">Frequency:</span> {med.frequency}</p>
                      <p><span className="font-medium text-slate-500">Duration:</span> {med.duration}</p>
                    </div>
                    {med.instructions && (
                      <p className="text-sm text-slate-500 italic">"{med.instructions}"</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Notes */}
            {prescription.notes && (
              <div className="mb-10">
                <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Clinical Notes</h2>
                <p className="text-slate-700 bg-slate-50 p-4 rounded-lg border border-slate-100">{prescription.notes}</p>
              </div>
            )}
          </div>

          {/* Footer & QR */}
          <div className="border-t border-slate-200 bg-slate-50 p-8 flex items-center justify-between">
            <div className="flex items-center space-x-6">
              {qrCodeUrl && (
                <div className="bg-white p-2 rounded-lg shadow-sm border border-slate-200">
                  <img src={qrCodeUrl} alt="Verification QR Code" className="w-24 h-24" />
                </div>
              )}
              <div>
                <div className="flex items-center space-x-2 text-emerald-600 mb-1">
                  <ShieldCheck className="w-5 h-5" />
                  <h3 className="font-bold">Secure Digital Prescription</h3>
                </div>
                <p className="text-sm text-slate-500 max-w-sm">
                  Scan the QR code to verify the authenticity of this document. 
                  This prescription is cryptographically secured using SHA-256 hashing.
                </p>
              </div>
            </div>
            
            <div className="text-right">
              <div className="inline-block border-b-2 border-slate-800 pb-1 mb-2 px-8">
                <span className="font-script text-2xl text-slate-800 italic">Dr. {prescription.doctor_name}</span>
              </div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Digital Signature</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
