import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ChimeraLogo } from './ChimeraLogo';
import { Smartphone, RefreshCw, CheckCircle, XCircle, LogOut, QrCode } from 'lucide-react';

/**
 * PhoneVerification — Full-screen QR Code Verification Page
 * ==========================================================
 * Strict QR-based WhatsApp verification:
 * 1. Generates a QR session from backend (wa.me deep link)
 * 2. Displays QR code on screen
 * 3. Listens to Socket.IO real-time VERIFICATION_SUCCESS events
 * 4. Polls /api/auth/me every 2s as a robust fallback
 */
export const PhoneVerification: React.FC = () => {
  const { user, token, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [sessionId, setSessionId] = useState('');
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [status, setStatus] = useState<'loading' | 'active' | 'expired' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || '');
  const socketRef = useRef<any>(null);

  // Redirect to home if user is already verified
  useEffect(() => {
    if (user?.is_phone_verified && user?.status === 'ACTIVE') {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  // Generate QR session code
  const generateSession = async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/auth/qr-session`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ phone_number: phoneNumber.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        if (data.detail === 'Phone is already verified.') {
          setStatus('success');
          await refreshUser();
          setTimeout(() => navigate('/', { replace: true }), 1500);
          return;
        }
        throw new Error(data.detail || 'Failed to generate QR session');
      }

      const data = await res.json();
      setSessionId(data.session_id);
      setExpiresAt(new Date(data.expires_at));
      setStatus('active');

      generateQRCode(data.qr_url);
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err.message || 'Failed to create verification session');
    }
  };

  const generateQRCode = (url: string) => {
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}&bgcolor=09090b&color=818cf8&format=png`;
    setQrDataUrl(qrApiUrl);
  };

  // Socket.IO real-time listener
  useEffect(() => {
    if (!user?.id || status !== 'active') return;

    let socket: any = null;
    
    const connectSocket = async () => {
      try {
        const { io } = await import('socket.io-client');
        const sidecarUrl = import.meta.env.VITE_WHATSAPP_SIDECAR_URL || 'http://localhost:3001';
        
        socket = io(sidecarUrl, {
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 2000,
        });

        const joinRoom = () => {
          if (user?.id) {
            console.log('[PhoneVerification] Joining Socket.IO room for user:', user.id);
            socket.emit('join', { userId: user.id });
          }
        };

        if (socket.connected) {
          joinRoom();
        }
        socket.on('connect', joinRoom);

        socket.on('VERIFICATION_SUCCESS', async () => {
          console.log('[PhoneVerification] VERIFICATION_SUCCESS event received!');
          setStatus('success');
          await refreshUser();
          setTimeout(() => navigate('/', { replace: true }), 1500);
        });

        socket.on('verification_failed', (data: any) => {
          console.log('[PhoneVerification] verification_failed:', data);
          setStatus('error');
          setErrorMessage(data?.message || 'Verification failed. Please try again.');
        });

        socketRef.current = socket;
      } catch (err) {
        console.warn('[PhoneVerification] Socket.IO connection failed:', err);
      }
    };

    connectSocket();

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [user?.id, status]);

  // Countdown timer
  useEffect(() => {
    if (!expiresAt || status !== 'active') return;

    const interval = setInterval(() => {
      const now = new Date();
      const diff = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
      setTimeLeft(diff);

      if (diff === 0) {
        setStatus('expired');
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, status]);

  // Initial QR code session fetch
  useEffect(() => {
    if (token) {
      generateSession();
    }
  }, [token]);

  // Polling fallback check every 2 seconds while active
  useEffect(() => {
    if (status !== 'active' || !token) return;

    const pollInterval = setInterval(async () => {
      try {
        const backendUrl = import.meta.env.VITE_API_URL || '';
        const res = await fetch(`${backendUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const userData = await res.json();
          if (userData.is_phone_verified && userData.status === 'ACTIVE') {
            console.log('[PhoneVerification] Polling detected verified status!');
            setStatus('success');
            await refreshUser();
            clearInterval(pollInterval);
            setTimeout(() => navigate('/', { replace: true }), 1200);
          }
        }
      } catch {
        // Silently ignore polling errors
      }
    }, 2000);

    return () => clearInterval(pollInterval);
  }, [status, token]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center font-sans antialiased bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 relative overflow-hidden transition-colors duration-500 p-4">
      {/* Background orbs */}
      <div className="absolute top-[-20%] left-[-15%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-indigo-500/35 via-violet-500/25 to-purple-600/30 dark:from-indigo-600/25 dark:to-purple-900/35 blur-[140px] pointer-events-none opacity-90 animate-plasma-1" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[55%] h-[55%] rounded-full bg-gradient-to-tl from-cyan-400/25 via-teal-500/25 to-emerald-500/25 dark:from-emerald-900/25 dark:to-teal-900/25 blur-[140px] pointer-events-none opacity-80 animate-plasma-2" />

      <div className="w-full max-w-md z-10 relative">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6">
          <ChimeraLogo size="xl" className="items-center" />
        </div>

        {/* Main Card */}
        <div className="glass-card-heavy rounded-3xl p-8 md:p-9 shadow-2xl">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold mb-4">
              <Smartphone className="w-4 h-4" />
              WHATSAPP PHONE VERIFICATION
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight">Verify Your Phone Number</h2>
            <p className="text-xs md:text-sm text-zinc-500 dark:text-zinc-400 mt-2 max-w-sm mx-auto">
              Scan the QR code with your phone camera to pair your mobile number with your account.
            </p>

            {user?.email && !user?.is_email_verified && (
              <div className="mt-4 p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-xs font-semibold text-center animate-in fade-in">
                📧 Verification email sent to <strong className="text-indigo-500 dark:text-indigo-200">{user.email}</strong>. Check your inbox to verify email!
              </div>
            )}
          </div>

          {/* Error Banner */}
          {errorMessage && status !== 'success' && (
            <div className="mb-6 p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <XCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* SUCCESS State */}
          {status === 'success' ? (
            <div className="w-full py-10 rounded-2xl bg-emerald-500/10 flex flex-col items-center justify-center border border-emerald-500/30 gap-4 animate-in zoom-in-95">
              <CheckCircle className="w-16 h-16 text-emerald-500 animate-bounce" />
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">Phone Verified Successfully!</p>
              <p className="text-xs text-zinc-500">Redirecting to Cognition OS...</p>
            </div>
          ) : (
            /* QR CODE SCAN INTERFACE */
            <div className="flex flex-col items-center">

              {/* Phone Number Input */}
              <div className="w-full mb-5">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 text-center">
                  Your Phone Number (e.g. +917588290034)
                </label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full text-center bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-3 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-mono font-bold text-sm shadow-sm"
                />
              </div>

              {status === 'loading' && (
                <div className="w-[280px] h-[280px] rounded-2xl bg-zinc-200/50 dark:bg-zinc-800/50 flex items-center justify-center border border-zinc-300/50 dark:border-zinc-700/50">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-500" />
                </div>
              )}

              {status === 'active' && qrDataUrl && (
                <div className="relative">
                  <div className="p-4 rounded-2xl bg-[#09090b] border border-zinc-800/80 shadow-lg">
                    <img
                      src={qrDataUrl}
                      alt="WhatsApp Verification QR Code"
                      className="w-[280px] h-[280px] rounded-lg"
                    />
                  </div>
                  {/* Timer badge */}
                  <div className={`absolute -bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-xs font-bold border shadow-md ${
                    timeLeft > 120
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : timeLeft > 30
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30 animate-pulse'
                  }`}>
                    Expires in {formatTime(timeLeft)}
                  </div>
                </div>
              )}

              {status === 'expired' && (
                <div className="w-[280px] h-[280px] rounded-2xl bg-zinc-200/50 dark:bg-zinc-800/50 flex flex-col items-center justify-center border border-zinc-300/50 dark:border-zinc-700/50 gap-3">
                  <QrCode className="w-12 h-12 text-zinc-400 dark:text-zinc-600" />
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 font-semibold">QR Code expired</p>
                </div>
              )}

              {/* Instructions */}
              {status === 'active' && (
                <div className="mt-8 space-y-3 w-full">
                  <div className="flex items-start gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-bold text-indigo-500 min-w-[18px]">1.</span>
                    <span>Point phone camera at the QR code above</span>
                  </div>
                  <div className="flex items-start gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-bold text-indigo-500 min-w-[18px]">2.</span>
                    <span>Tap the link to open WhatsApp with pre-filled code</span>
                  </div>
                  <div className="flex items-start gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-bold text-indigo-500 min-w-[18px]">3.</span>
                    <span>Tap <strong className="text-zinc-700 dark:text-zinc-200">Send</strong> in WhatsApp — this window will unlock</span>
                  </div>
                </div>
              )}

              {/* Session ID display */}
              {status === 'active' && sessionId && (
                <div className="mt-6 text-center">
                  <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold mb-1">Verification Session Code</p>
                  <code className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-4 py-2 rounded-lg border border-indigo-500/20">
                    {sessionId}
                  </code>
                </div>
              )}

              {(status === 'expired' || status === 'error') && (
                <button
                  type="button"
                  onClick={generateSession}
                  className="w-full mt-6 group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
                  Generate New QR Code
                </button>
              )}
            </div>
          )}

          {/* Footer Action */}
          <div className="mt-8 pt-4 border-t border-zinc-200/50 dark:border-zinc-800/60 flex items-center justify-between">
            <button
              type="button"
              onClick={logout}
              className="text-zinc-500 hover:text-zinc-300 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
