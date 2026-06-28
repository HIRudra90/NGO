'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Leaf, Store, Building2, ShieldCheck, ArrowRight } from 'lucide-react';
import GoldWaves from '@/components/auth/GoldWaves';

const ROLES = [
  {
    role: 'donor',
    icon: Store,
    title: "I'm a Donor",
    desc: 'Restaurants, hotels, cafes, supermarkets, or households with surplus food to share.',
  },
  {
    role: 'ngo',
    icon: Building2,
    title: "I'm an NGO",
    desc: 'Food banks and charities ready to collect and distribute donated food to those in need.',
  },
];

export default function AuthWelcomePage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-6 py-16">
      <GoldWaves />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-3xl text-center"
      >
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="w-11 h-11 rounded-xl bg-brand-600 flex items-center justify-center">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-2xl text-gray-900">FoodLink</span>
        </div>

        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-3">
          Turn Surplus Food Into Hope
        </h1>
        <p className="text-gray-500 max-w-lg mx-auto mb-12">
          FoodLink connects donors with verified NGOs so surplus food reaches communities in need —
          not the bin. Choose how you'd like to join.
        </p>

        <div className="grid sm:grid-cols-3 gap-5">
          {ROLES.map((r, i) => (
            <motion.div
              key={r.role}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white/90 backdrop-blur rounded-2xl border border-gold-200 shadow-sm p-7 text-left"
            >
              <div className="w-12 h-12 rounded-xl bg-gold-50 border border-gold-200 flex items-center justify-center mb-4">
                <r.icon className="w-5 h-5 text-gold-600" />
              </div>
              <h3 className="font-bold text-gray-900 text-lg mb-1.5">{r.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed mb-6">{r.desc}</p>
              <div className="flex gap-2">
                <Link
                  href={`/auth/login?role=${r.role}`}
                  className="flex-1 text-center py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
                >
                  Login
                </Link>
                <Link
                  href={`/auth/register?role=${r.role}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors"
                >
                  Sign Up <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </motion.div>
          ))}

          {/* Admin has no self-signup — separate auth system, login only */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white/90 backdrop-blur rounded-2xl border border-gold-200 shadow-sm p-7 text-left flex flex-col"
          >
            <div className="w-12 h-12 rounded-xl bg-gold-50 border border-gold-200 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5 text-gold-600" />
            </div>
            <h3 className="font-bold text-gray-900 text-lg mb-1.5">Admin</h3>
            <p className="text-gray-500 text-sm leading-relaxed mb-6 flex-1">
              FoodLink staff managing donors, NGOs, and platform-wide activity.
            </p>
            <Link
              href="/admin/login"
              className="text-center py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
            >
              Admin Login
            </Link>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
