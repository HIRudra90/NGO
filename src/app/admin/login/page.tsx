'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ShieldCheck, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import SilverWaves from '@/components/admin/SilverWaves';

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Login failed');
        setLoading(false);
        return;
      }
      toast.success('Welcome back, Admin');
      window.location.href = '/admin/dashboard';
    } catch {
      toast.error('Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center px-6 py-16">
      <SilverWaves />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-sm bg-white/85 backdrop-blur rounded-2xl border border-white shadow-[0_8px_40px_rgba(100,116,139,0.25)] p-8"
      >
        <div className="text-center mb-7">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-400 to-slate-600 flex items-center justify-center mx-auto mb-4 shadow-[0_4px_20px_rgba(100,116,139,0.4)]">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
          <p className="text-gray-500 text-sm mt-1">Sign in to manage FoodLink</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-b border-gray-200 focus-within:border-slate-600 transition-colors pb-2">
            <input
              type="text"
              className="w-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
              placeholder="Username or Email"
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoCapitalize="none"
              autoComplete="username"
              required
            />
          </div>

          <div className="border-b border-gray-200 focus-within:border-slate-600 transition-colors pb-2 relative">
            <input
              type={showPw ? 'text' : 'password'}
              className="w-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none pr-8"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-0 top-0 text-gray-400 hover:text-gray-600"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl text-white text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center mt-2"
            style={{ background: 'linear-gradient(135deg, #64748b, #334155)', boxShadow: '0 4px 16px rgba(51,65,85,0.35)' }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-gray-400 mt-6">
          This panel is for FoodLink administrators only.
        </p>
      </motion.div>
    </div>
  );
}
