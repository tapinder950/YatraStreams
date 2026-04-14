import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { LogIn, Mail, Lock, UserPlus, X } from 'lucide-react';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/supabase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AuthMode = 'signin' | 'signup';

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const resetFeedback = () => {
    setError(null);
    setMessage(null);
  };

  const handleClose = () => {
    setPassword('');
    setConfirmPassword('');
    resetFeedback();
    onClose();
  };

  const handleEmailAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetFeedback();

    if (!email.trim() || !password.trim()) {
      setError('Enter both email and password.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email.trim(), password);
        handleClose();
      } else {
        await signUpWithEmail(email.trim(), password);
        setMessage('Account created. If email confirmation is enabled, please verify your inbox before signing in.');
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (authError: any) {
      setError(authError.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    resetFeedback();
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (authError: any) {
      setError(authError.message || 'Google sign-in failed.');
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative w-full max-w-md rounded-3xl border border-primary/15 bg-dark-card/95 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-primary mb-2">Yatra Streams</p>
            <h2 className="text-2xl font-display font-bold text-white">
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-full hover:bg-white/5 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex bg-black/30 rounded-2xl p-1 border border-white/8 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              resetFeedback();
            }}
            className={`flex-1 px-4 py-2 rounded-xl text-sm font-bold transition-all ${mode === 'signin' ? 'bg-primary text-dark-bg' : 'text-zinc-400 hover:text-white'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              resetFeedback();
            }}
            className={`flex-1 px-4 py-2 rounded-xl text-sm font-bold transition-all ${mode === 'signup' ? 'bg-primary text-dark-bg' : 'text-zinc-400 hover:text-white'}`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          <label className="block">
            <span className="block text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">Email</span>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl py-3 pl-10 pr-4 focus:border-primary outline-none"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
          </label>

          <label className="block">
            <span className="block text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">Password</span>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl py-3 pl-10 pr-4 focus:border-primary outline-none"
                placeholder="Enter password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
            </div>
          </label>

          {mode === 'signup' && (
            <label className="block">
              <span className="block text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">Confirm Password</span>
              <div className="relative">
                <UserPlus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 pl-10 pr-4 focus:border-primary outline-none"
                  placeholder="Confirm password"
                  autoComplete="new-password"
                />
              </div>
            </label>
          )}

          {error && (
            <div className="rounded-2xl border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-amber-100">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-primary text-dark-bg font-bold px-4 py-3 rounded-xl hover:bg-primary/90 transition-all disabled:opacity-60"
          >
            {mode === 'signin' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{loading ? 'Please wait...' : mode === 'signin' ? 'Sign In with Email' : 'Create Account'}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-zinc-500 text-xs uppercase tracking-[0.3em]">
          <div className="h-px flex-1 bg-white/10" />
          <span>Or</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogleAuth}
          disabled={loading}
          className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold px-4 py-3 rounded-xl transition-all disabled:opacity-60"
        >
          Continue with Google
        </button>
      </div>
    </div>,
    document.body
  );
};
