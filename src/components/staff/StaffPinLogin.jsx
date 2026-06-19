import React, { useState, useEffect, useRef } from 'react';
import { Fingerprint, Delete, ArrowLeft, Lock } from 'lucide-react';

const PIN_KEY = 'staff_quick_pin';
const BIO_KEY = 'staff_biometric_enabled';

export default function StaffPinLogin({ user, onSuccess, onBack }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const [shake, setShake] = useState(false);
  const storedPin = localStorage.getItem(PIN_KEY);
  const bioEnabled = localStorage.getItem(BIO_KEY) === 'true';

  useEffect(() => {
    const check = async () => {
      try {
        const ok = await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.();
        setBioAvailable(ok && bioEnabled);
      } catch { setBioAvailable(false); }
    };
    check();
  }, [bioEnabled]);

  // Auto-submit when 4 digits entered
  useEffect(() => {
    if (pin.length === 4) {
      if (pin === storedPin) {
        onSuccess();
      } else {
        setShake(true);
        setError('Incorrect PIN. Try again.');
        setTimeout(() => { setPin(''); setShake(false); setError(''); }, 600);
      }
    }
  }, [pin]);

  const handleKey = (digit) => {
    if (pin.length < 4) setPin(p => p + digit);
  };

  const handleDelete = () => setPin(p => p.slice(0, -1));

  const handleBiometric = async () => {
    setError('');
    try {
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: new Uint8Array(32),
          userVerification: 'required',
          timeout: 30000,
        },
      });
      if (assertion) onSuccess();
    } catch (e) {
      if (e.name !== 'NotAllowedError') setError('Biometric failed. Use PIN.');
    }
  };

  const dots = Array.from({ length: 4 }, (_, i) => i < pin.length);
  const profileInitials = user?.full_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';

  const keypad = [
    ['1','2','3'],
    ['4','5','6'],
    ['7','8','9'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center sp-page-bg">
      {/* Back button */}
      <button
        onClick={onBack}
        className="absolute top-4 left-4 flex items-center gap-1.5 text-white/40 hover:text-white transition-colors text-sm font-medium"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <ArrowLeft className="w-4 h-4" /> Other login
      </button>

      <div className="flex flex-col items-center gap-6 w-full max-w-xs px-8">
        {/* Avatar */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-xl shadow-[0_0_28px_rgba(6,182,212,0.4)]">
            {profileInitials}
          </div>
          <div className="text-center">
            <p className="text-base font-semibold text-white">{user?.full_name || 'Staff'}</p>
            <p className="text-xs text-white/35 mt-0.5">Enter your PIN</p>
          </div>
        </div>

        {/* PIN dots */}
        <div className={`flex items-center gap-4 ${shake ? 'animate-[shake_0.3s_ease-in-out]' : ''}`}
          style={shake ? { animation: 'shake 0.35s ease-in-out' } : {}}>
          {dots.map((filled, i) => (
            <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${filled ? 'bg-cyan-400 border-cyan-400 scale-110' : 'border-white/30 bg-transparent'}`} />
          ))}
        </div>

        {error && <p className="text-xs text-red-400 -mt-2 text-center">{error}</p>}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full">
          {keypad.flat().map(digit => (
            <button key={digit} onClick={() => handleKey(digit)}
              className="h-16 rounded-2xl bg-white/[0.07] border border-white/[0.09] text-white text-2xl font-semibold active:scale-95 active:bg-white/[0.12] transition-all hover:bg-white/[0.10]">
              {digit}
            </button>
          ))}
          {/* Bottom row: biometric | 0 | delete */}
          <button
            onClick={handleBiometric}
            disabled={!bioAvailable}
            className="h-16 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-white/40 active:scale-95 transition-all hover:bg-white/[0.08] disabled:opacity-20 flex items-center justify-center">
            <Fingerprint className={`w-6 h-6 ${bioAvailable ? 'text-emerald-400' : 'text-white/20'}`} />
          </button>
          <button onClick={() => handleKey('0')}
            className="h-16 rounded-2xl bg-white/[0.07] border border-white/[0.09] text-white text-2xl font-semibold active:scale-95 active:bg-white/[0.12] transition-all hover:bg-white/[0.10]">
            0
          </button>
          <button onClick={handleDelete}
            className="h-16 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-white/60 active:scale-95 transition-all hover:bg-white/[0.08] flex items-center justify-center">
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {bioAvailable && (
          <button onClick={handleBiometric}
            className="flex items-center gap-2 text-sm text-emerald-400 hover:text-emerald-300 transition-colors font-medium">
            <Fingerprint className="w-4 h-4" /> Use Fingerprint / Face ID
          </button>
        )}
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
      `}</style>
    </div>
  );
}