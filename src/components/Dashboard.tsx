import React, { useState, useRef, useEffect } from 'react';
import { 
  AlertTriangle, 
  Flame, 
  Wind, 
  Waves, 
  Activity, 
  Bell, 
  Mail, 
  MessageSquare, 
  ShieldCheck,
  History,
  Settings,
  Camera,
  Power
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { analyzeFrame } from '../services/geminiService';
import { DetectionResult, AlertLog, SystemStatus } from '../types';
import { cn } from '../lib/utils';

export default function Dashboard() {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [logs, setLogs] = useState<AlertLog[]>([]);
  const [currentDetection, setCurrentDetection] = useState<DetectionResult | null>(null);
  const [status, setStatus] = useState<SystemStatus>({
    isMonitoring: false,
    lastDetection: null,
    alertsEnabled: { email: true, sms: true }
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const monitoringInterval = useRef<NodeJS.Timeout | null>(null);

  // Start/Stop Webcam
  const toggleMonitoring = async () => {
    if (isMonitoring) {
      stopMonitoring();
    } else {
      await startMonitoring();
    }
  };

  const startMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsMonitoring(true);
        startAnalysisLoop();
      }
    } catch (err) {
      console.error("Webcam Error:", err);
      addLog('info', 'Failed to access camera. Please check permissions.', 'failed');
    }
  };

  const stopMonitoring = () => {
    const stream = videoRef.current?.srcObject as MediaStream;
    stream?.getTracks().forEach(track => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsMonitoring(false);
    if (monitoringInterval.current) clearInterval(monitoringInterval.current);
  };

  const startAnalysisLoop = () => {
    monitoringInterval.current = setInterval(async () => {
      if (!videoRef.current || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const video = videoRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const base64Image = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      
      try {
        const result = await analyzeFrame(base64Image);
        setCurrentDetection(result);
        
        if (result.fire || result.smoke || result.flood) {
          handleDisasterDetected(result);
        }
      } catch (err) {
        console.error("Analysis Loop Error:", err);
      }
    }, 5000); // Analyze every 5 seconds to optimize performance
  };

  const handleDisasterDetected = async (result: DetectionResult) => {
    const type = result.fire ? 'fire' : result.smoke ? 'smoke' : 'flood';
    const message = `CRITICAL: ${type.toUpperCase()} detected! ${result.description}`;
    
    addLog(type, message, 'pending');

    // Trigger Backend Alerts
    if (status.alertsEnabled.email) {
      sendBackendAlert('/api/alerts/email', {
        to: "admin@example.com", // In real app, get from user settings
        subject: `DISASTER ALERT: ${type.toUpperCase()}`,
        message
      });
    }

    if (status.alertsEnabled.sms) {
      sendBackendAlert('/api/alerts/sms', {
        to: "+1234567890", // In real app, get from user settings
        message
      });
    }
  };

  const sendBackendAlert = async (url: string, body: any) => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        setLogs(prev => prev.map(log => log.status === 'pending' ? { ...log, status: 'sent' } : log));
      } else {
        throw new Error('Alert failed');
      }
    } catch (err) {
      setLogs(prev => prev.map(log => log.status === 'pending' ? { ...log, status: 'failed' } : log));
    }
  };

  const addLog = (type: AlertLog['type'], message: string, status: AlertLog['status']) => {
    const newLog: AlertLog = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      message,
      timestamp: new Date().toLocaleTimeString(),
      status
    };
    setLogs(prev => [newLog, ...prev].slice(0, 50));
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-white font-sans p-6">
      {/* Header */}
      <header className="max-w-7xl mx-auto flex justify-between items-center mb-8">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-lg">
            <ShieldCheck className="w-8 h-8 text-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">DisasterGuard AI</h1>
            <p className="text-xs text-zinc-500 uppercase tracking-widest font-mono">Real-time Monitoring System</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-colors",
            isMonitoring ? "bg-green-500/10 border-green-500/20 text-green-500" : "bg-zinc-800/50 border-zinc-700 text-zinc-400"
          )}>
            <Activity className={cn("w-4 h-4", isMonitoring && "animate-pulse")} />
            {isMonitoring ? "SYSTEM ACTIVE" : "SYSTEM STANDBY"}
          </div>
          <button 
            onClick={toggleMonitoring}
            className={cn(
              "p-3 rounded-full transition-all duration-300",
              isMonitoring ? "bg-red-500 hover:bg-red-600 shadow-[0_0_20px_rgba(239,68,68,0.4)]" : "bg-zinc-800 hover:bg-zinc-700"
            )}
          >
            <Power className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Feed */}
        <div className="lg:col-span-2 space-y-6">
          <div className="relative aspect-video bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 group">
            {!isMonitoring && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500 gap-4">
                <Camera className="w-16 h-16 opacity-20" />
                <p className="text-sm font-mono">CAMERA FEED OFFLINE</p>
              </div>
            )}
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className={cn("w-full h-full object-cover", !isMonitoring && "hidden")}
            />
            <canvas ref={canvasRef} className="hidden" />
            
            {/* Overlay Indicators */}
            {isMonitoring && currentDetection && (
              <div className="absolute top-4 left-4 flex gap-2">
                <AnimatePresence>
                  {currentDetection.fire && (
                    <motion.div 
                      initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-red-600 rounded-lg text-xs font-bold shadow-lg"
                    >
                      <Flame className="w-4 h-4" /> FIRE DETECTED
                    </motion.div>
                  )}
                  {currentDetection.smoke && (
                    <motion.div 
                      initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-orange-600 rounded-lg text-xs font-bold shadow-lg"
                    >
                      <Wind className="w-4 h-4" /> SMOKE DETECTED
                    </motion.div>
                  )}
                  {currentDetection.flood && (
                    <motion.div 
                      initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 rounded-lg text-xs font-bold shadow-lg"
                    >
                      <Waves className="w-4 h-4" /> FLOOD DETECTED
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-4">
            <StatCard icon={<Flame />} label="Fire Risk" value={currentDetection?.fire ? "CRITICAL" : "LOW"} color={currentDetection?.fire ? "text-red-500" : "text-zinc-500"} />
            <StatCard icon={<Wind />} label="Smoke Level" value={currentDetection?.smoke ? "DETECTED" : "CLEAR"} color={currentDetection?.smoke ? "text-orange-500" : "text-zinc-500"} />
            <StatCard icon={<Waves />} label="Flood Risk" value={currentDetection?.flood ? "HIGH" : "LOW"} color={currentDetection?.flood ? "text-blue-500" : "text-zinc-500"} />
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Alert Logs */}
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 h-[500px] flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-zinc-400" />
                <h2 className="font-semibold">Alert History</h2>
              </div>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">Live Feed</span>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-zinc-600 text-sm italic">
                  No alerts logged yet
                </div>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="p-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl space-y-2">
                    <div className="flex justify-between items-start">
                      <span className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded uppercase",
                        log.type === 'fire' ? "bg-red-500/20 text-red-500" :
                        log.type === 'smoke' ? "bg-orange-500/20 text-orange-500" :
                        log.type === 'flood' ? "bg-blue-500/20 text-blue-500" :
                        "bg-zinc-500/20 text-zinc-400"
                      )}>
                        {log.type}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500">{log.timestamp}</span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{log.message}</p>
                    <div className="flex items-center gap-1.5">
                      <div className={cn("w-1.5 h-1.5 rounded-full", 
                        log.status === 'sent' ? "bg-green-500" : 
                        log.status === 'failed' ? "bg-red-500" : "bg-yellow-500"
                      )} />
                      <span className="text-[10px] text-zinc-500 uppercase tracking-tighter">
                        {log.status === 'sent' ? "Notification Sent" : 
                         log.status === 'failed' ? "Delivery Failed" : "Processing..."}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Settings / Config */}
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-6">
              <Settings className="w-5 h-5 text-zinc-400" />
              <h2 className="font-semibold">Notification Config</h2>
            </div>
            
            <div className="space-y-4">
              <ConfigToggle 
                icon={<Mail className="w-4 h-4" />} 
                label="Email Alerts" 
                active={status.alertsEnabled.email}
                onToggle={() => setStatus(s => ({ ...s, alertsEnabled: { ...s.alertsEnabled, email: !s.alertsEnabled.email }}))}
              />
              <ConfigToggle 
                icon={<MessageSquare className="w-4 h-4" />} 
                label="SMS Alerts" 
                active={status.alertsEnabled.sms}
                onToggle={() => setStatus(s => ({ ...s, alertsEnabled: { ...s.alertsEnabled, sms: !s.alertsEnabled.sms }}))}
              />
            </div>
          </div>
        </div>

      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #27272a; border-radius: 10px; }
      `}} />
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string, color: string }) {
  return (
    <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-2xl">
      <div className="flex items-center gap-2 text-zinc-500 mb-2">
        {React.cloneElement(icon as React.ReactElement, { className: "w-4 h-4" })}
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
      </div>
      <div className={cn("text-lg font-bold font-mono", color)}>{value}</div>
    </div>
  );
}

function ConfigToggle({ icon, label, active, onToggle }: { icon: React.ReactNode, label: string, active: boolean, onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3 text-zinc-400">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <button 
        onClick={onToggle}
        className={cn(
          "w-10 h-5 rounded-full relative transition-colors duration-200",
          active ? "bg-green-500" : "bg-zinc-700"
        )}
      >
        <div className={cn(
          "absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-200",
          active ? "left-6" : "left-1"
        )} />
      </button>
    </div>
  );
}
