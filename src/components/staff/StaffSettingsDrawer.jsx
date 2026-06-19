import React, { useState, useEffect } from 'react';
import { X, LogOut, Lock, Fingerprint, Trash2, Check, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import BrightnessToggle from '@/components/settings/BrightnessToggle';

const PIN_KEY = 'staff_quick_pin';
const BIO_KEY = 'staff_biometric_enabled';

export default function StaffSettingsDrawer({ open, onClose, user, onLogout }) {
  const [pinMode, setPinMode] = useState(null); // null | 'set' | 'change' | 'remove'
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');
  const [hasPin, setHasPin] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    setHasPin(!!localStorage.getItem(PIN_KEY));
    setBiometricEnabled(localStorage.getItem(BIO_KEY) === 'true');
    setBioSupported(
      typeof window !== 'undefined' &&
      window.PublicKeyCredential !== undefined &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    );
    if (open) { setPinMode(null); setPin(''); setConfirmPin(''); setPinError(''); setPinSuccess(''); }
  }, [open]);

  const handleSavePin = () => {
    setPinError('');
    if (!/^\d{4}$/.test(pin)) { setPinError('PIN must be exactly 4 digits.'); return; }
    if (pin !== confirmPin) { setPinError('PINs do not match.'); return; }
    localStorage.setItem(PIN_KEY, pin);
    setHasPin(true);
    setPinSuccess('PIN saved successfully!');
    setPin(''); setConfirmPin('');
    setTimeout(() => { setPinSuccess(''); setPinMode(null); }, 1500);
  };

  const handleRemovePin = () => {
    localStorage.removeItem(PIN_KEY);
    if (localStorage.getItem(BIO_KEY) === 'true') {
      localStorage.removeItem(BIO_KEY);
      setBiometricEnabled(false);
    }
    setHasPin(false);
    setPinMode(null);
    setPinSuccess('PIN removed.');
    setTimeout(() => setPinSuccess(''), 2000);
  };

  const handleToggleBiometric = async () => {
    if (!hasPin) { setPinError('Set a PIN first before enabling biometric login.'); return; }
    if (biometricEnabled) {
      localStorage.setItem(BIO_KEY, 'false');
      setBiometricEnabled(false);
    } else {
      // Request biometric verification via WebAuthn
      try {
        const available = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (!available) { setPinError('Biometric not available on this device.'); return; }
        // Simple credential creation to register biometric
        const cred = await navigator.credentials.create({
          publicKey: {
            challenge: new Uint8Array(32),
            rp: { name: 'DLTS Staff', id: window.location.hostname },
            user: {
              id: new TextEncoder().encode(user?.email || 'staff'),
              name: user?.email || 'staff',
              displayName: user?.full_name || 'Staff',
            },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
            authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
            timeout: 30000,
          },
        });
        if (cred) {
          localStorage.setItem(BIO_KEY, 'true');
          setBiometricEnabled(true);
          setPinSuccess('Biometric login enabled!');
          setTimeout(() => setPinSuccess(''), 2000);
        }
      } catch (e) {
        setPinError('Biometric setup failed or was cancelled.');
      }
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="absolute top-0 right-0 h-full w-80 max-w-full flex flex-col"
        style={{ background: 'rgba(8,11,18,0.97)', backdropFilter: 'blur(24px)', borderLeft: '1px solid rgba(255,255,255,0.07)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]"
          style={{ paddingTop: `calc(env(safe-area-inset-top) + 1rem)` }}>
          <span className="text-sm font-bold text-white">Settings</span>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 no-scrollbar">

          {/* Profile */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm">
              {user?.full_name?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.full_name || 'Staff'}</p>
              <p className="text-[11px] text-white/40 truncate">{user?.email || ''}</p>
            </div>
          </div>

          {/* Brightness */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-3">Display</p>
            <div className="flex items-center justify-between">
              <span className="text-sm text-white/70">Brightness</span>
              <BrightnessToggle />
            </div>
          </div>

          {/* Quick Login Section */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-4 space-y-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Quick Login</p>

            {/* PIN */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-cyan-400" />
                  <span className="text-sm text-white/80">4-Digit PIN</span>
                </div>
                <div className="flex items-center gap-2">
                  {hasPin && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">Active</span>
                  )}
                  <button
                    onClick={() => { setPinMode(hasPin ? 'change' : 'set'); setPinError(''); setPinSuccess(''); setPin(''); setConfirmPin(''); }}
                    className="text-xs px-3 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/25 transition-colors font-semibold">
                    {hasPin ? 'Change' : 'Set PIN'}
                  </button>
                  {hasPin && (
                    <button onClick={handleRemovePin} className="text-xs px-2 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {(pinMode === 'set' || pinMode === 'change') && (
                <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3 space-y-3">
                  <p className="text-[11px] text-cyan-300 font-semibold">{pinMode === 'change' ? 'Enter new 4-digit PIN' : 'Create a 4-digit PIN for quick login'}</p>
                  <div className="relative">
                    <Input
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="New PIN"
                      value={pin}
                      onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="bg-[#07101F] border-[#1E2A3D] text-white font-mono tracking-[0.5em] text-center text-xl h-12"
                    />
                    <button type="button" onClick={() => setShowPin(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Confirm PIN"
                    value={confirmPin}
                    onChange={e => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="bg-[#07101F] border-[#1E2A3D] text-white font-mono tracking-[0.5em] text-center text-xl h-12"
                  />
                  {pinError && <p className="text-xs text-red-400">{pinError}</p>}
                  {pinSuccess && <p className="text-xs text-emerald-400 flex items-center gap-1"><Check className="w-3 h-3" />{pinSuccess}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { setPinMode(null); setPin(''); setConfirmPin(''); setPinError(''); }} className="flex-1 text-xs">Cancel</Button>
                    <Button size="sm" onClick={handleSavePin} disabled={pin.length !== 4 || confirmPin.length !== 4}
                      className="flex-1 text-xs bg-cyan-600 hover:bg-cyan-500 text-white">Save PIN</Button>
                  </div>
                </div>
              )}
            </div>

            {/* Biometric */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fingerprint className={`w-4 h-4 ${biometricEnabled ? 'text-emerald-400' : 'text-white/40'}`} />
                  <span className={`text-sm ${bioSupported ? 'text-white/80' : 'text-white/30'}`}>Fingerprint / Face ID</span>
                </div>
                {bioSupported ? (
                  <button
                    onClick={handleToggleBiometric}
                    className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${biometricEnabled ? 'bg-emerald-500' : 'bg-white/15'}`}>
                    <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${biometricEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                ) : (
                  <span className="text-[10px] text-white/25">Not available</span>
                )}
              </div>
              {!hasPin && bioSupported && (
                <p className="text-[10px] text-amber-400/70">Set a PIN first to enable biometric login.</p>
              )}
              {biometricEnabled && (
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
                  <ShieldCheck className="w-3 h-3" /> Biometric login active
                </div>
              )}
              {pinError && !pinMode && <p className="text-xs text-red-400">{pinError}</p>}
              {pinSuccess && !pinMode && <p className="text-xs text-emerald-400 flex items-center gap-1"><Check className="w-3 h-3" />{pinSuccess}</p>}
            </div>

            <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2">
              <p className="text-[10px] text-white/30 leading-relaxed">
                Quick login methods let you unlock the app faster. PIN and biometrics are stored locally on this device only.
              </p>
            </div>
          </div>
        </div>

        {/* Sign Out */}
        <div className="p-5 border-t border-white/[0.07]" style={{ paddingBottom: `calc(env(safe-area-inset-bottom) + 1.25rem)` }}>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20 transition-colors font-semibold text-sm">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}