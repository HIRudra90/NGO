'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Leaf, MapPin, Bell, BarChart3, ArrowRight, Heart, Truck, ShieldCheck } from 'lucide-react';
import GoldWaves from '@/components/auth/GoldWaves';
import HomeLeaderboards from '@/components/home/HomeLeaderboards';

const features = [
  { icon: MapPin, title: 'Real-Time Map', desc: 'See available donations on a live map. Find nearby food instantly.' },
  { icon: Bell, title: 'Smart Alerts', desc: 'NGOs get notified the moment a donation is posted within their radius.' },
  { icon: Truck, title: 'Pickup Tracking', desc: 'Track volunteers and pickups in real time from donation to delivery.' },
  { icon: BarChart3, title: 'Analytics', desc: 'Transparent dashboards showing impact: kg saved, people served.' },
  { icon: ShieldCheck, title: 'Verified NGOs', desc: 'All NGOs are verified by admin before accessing the platform.' },
  { icon: Heart, title: 'Zero Waste', desc: 'Connecting surplus food directly to communities in need.' },
];

const stats = [
  { value: '2,400+', label: 'Donations Posted' },
  { value: '890+', label: 'NGOs Connected' },
  { value: '48,000 kg', label: 'Food Saved' },
  { value: '120,000', label: 'People Served' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-white/80 backdrop-blur border-b border-gold-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold-300 to-gold-600 flex items-center justify-center">
              <Leaf className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-gray-900 text-lg">FoodLink</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth" className="btn-gold-outline text-sm py-2 px-4">Login</Link>
            <Link href="/auth" className="btn-gold text-sm py-2 px-4">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* Hero — shiny gold-on-white backdrop */}
      <section className="relative pt-32 pb-20 px-6 overflow-hidden">
        <GoldWaves />
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center gap-2 bg-white/80 backdrop-blur text-gold-700 text-xs font-semibold px-3 py-1.5 rounded-full border border-gold-200 shadow-sm mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-gold-500 animate-pulse" />
              Live Platform — Real Time Donations
            </span>
            <h1 className="text-5xl md:text-7xl font-extrabold text-gray-900 leading-tight mb-6">
              Turn Surplus Food<br />
              <span className="bg-gradient-to-r from-gold-400 via-gold-600 to-gold-800 bg-clip-text text-transparent">
                Into Hope
              </span>
            </h1>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-10">
              FoodLink connects restaurants, hotels, and households with verified NGOs to ensure
              surplus food reaches communities in need — not the bin.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/auth/register?role=donor" className="btn-gold text-base px-8 py-3.5">
                I Have Food to Donate <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/auth/register?role=ngo" className="btn-gold-outline text-base px-8 py-3.5">
                Register as NGO
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats — rich gold band */}
      <section className="relative py-16 overflow-hidden" style={{ background: 'linear-gradient(135deg, #8a611c 0%, #a87b1f 45%, #c99a2e 100%)' }}>
        <div
          className="absolute inset-0 opacity-50"
          style={{ backgroundImage: 'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.18), transparent 55%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.12), transparent 55%)' }}
        />
        <div className="relative z-10 max-w-5xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="text-center"
            >
              <div className="text-3xl md:text-4xl font-extrabold text-white">{s.value}</div>
              <div className="text-gold-100 text-sm mt-1">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Leaderboards */}
      <HomeLeaderboards />

      {/* Features */}
      <section className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-extrabold text-gray-900 mb-4">Everything You Need</h2>
            <p className="text-gray-500 text-lg">Built for speed. Designed for impact.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl p-6 border border-gold-100 shadow-sm card-hover"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-50 to-gold-100 flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5 text-gold-600" />
                </div>
                <h3 className="font-bold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-6 bg-gold-50/50">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-extrabold text-gray-900 mb-4">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            {[
              { step: '01', title: 'Donor Posts Food', desc: 'Upload food details, quantity, pickup time and location in 60 seconds.' },
              { step: '02', title: 'NGO Gets Notified', desc: 'Nearby NGOs instantly see the donation on their live map and accept.' },
              { step: '03', title: 'Pickup & Deliver', desc: 'Volunteer picks up food and delivers it — tracked in real time.' },
            ].map((item) => (
              <div key={item.step} className="text-left">
                <div className="text-5xl font-black text-gold-200 mb-3">{item.step}</div>
                <h3 className="font-bold text-gray-900 text-lg mb-2">{item.title}</h3>
                <p className="text-gray-500 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Leaderboard section */}
      <HomeLeaderboards />

      {/* CTA — shiny gold card */}
      <section className="py-24 px-6">
        <div
          className="relative max-w-2xl mx-auto text-center rounded-3xl p-12 overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #e9c35c 0%, #c99a2e 45%, #8a611c 100%)' }}
        >
          <div
            className="absolute inset-0 opacity-60"
            style={{ backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(255,255,255,0.25), transparent 55%)' }}
          />
          <div className="relative z-10">
            <h2 className="text-3xl font-extrabold text-white mb-4">Ready to Make an Impact?</h2>
            <p className="text-gold-50 mb-8">Join thousands of donors and NGOs already fighting food waste.</p>
            <Link href="/auth/register" className="inline-flex items-center gap-2 bg-white text-gold-700 px-8 py-3.5 rounded-xl font-bold hover:bg-gold-50 transition-colors">
              Get Started Free <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-gold-100 text-center text-gray-400 text-sm">
        © {new Date().getFullYear()} FoodLink. All rights reserved.
      </footer>
    </div>
  );
}
