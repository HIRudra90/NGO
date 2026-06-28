'use client';
import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import AuthBrandPanel from '@/components/auth/AuthBrandPanel';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/login`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
  }

  return (
    <div className="min-h-screen flex">
      <div className="flex-1 flex items-center justify-center px-6 sm:px-12 py-12 bg-white">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          {sent ? (
            <div>
              <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center mb-5">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Check your email</h1>
              <p className="text-gray-500 text-sm mb-8">
                We've sent a password reset link to <span className="font-medium text-gray-700">{email}</span>.
              </p>
              <Link href="/auth/login" className="text-gold-600 font-semibold text-sm hover:underline">
                Back to Login
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-gray-900 mb-1.5">Forgot Password</h1>
              <p className="text-gray-400 text-sm mb-8">
                Enter your email and we'll send you a reset link
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="border-b border-gray-200 focus-within:border-gray-900 transition-colors pb-2">
                  <input
                    type="email"
                    className="w-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                    placeholder="Email Address"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center justify-center"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send Reset Link'}
                </button>
              </form>

              <p className="text-center text-sm text-gray-500 mt-8">
                Remembered your password?{' '}
                <Link href="/auth/login" className="text-gold-600 font-semibold hover:underline">Login</Link>
              </p>
            </>
          )}
        </motion.div>
      </div>
      <AuthBrandPanel />
    </div>
  );
}
