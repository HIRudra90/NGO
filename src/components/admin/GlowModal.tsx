'use client';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { GLOW_BG } from './glowTheme';

interface GlowModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
  compact?: boolean;
}

/** Shiny silver/white variant of the shared Modal, used across Admin pages. */
export default function GlowModal({ open, onClose, title, icon, children, maxWidth = 'max-w-lg', compact = false }: GlowModalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
            onClick={e => e.stopPropagation()}
            className={`text-gray-900 rounded-2xl w-full ${maxWidth} ${compact ? 'max-h-[94vh]' : 'max-h-[85vh]'} overflow-y-auto border border-white/70`}
            style={{ background: GLOW_BG, boxShadow: '0 0 0 1px rgba(148,163,184,0.4), 0 20px 60px rgba(15,23,42,0.25)' }}
          >
            <div className={compact ? 'p-4' : 'p-6'}>
              <div className={`flex items-center justify-between sticky top-0 ${compact ? 'mb-3' : 'mb-5'}`}>
                <h2 className={`font-bold flex items-center gap-2 ${compact ? 'text-base' : 'text-lg'}`}>
                  {icon}
                  {title}
                </h2>
                <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-black/5 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
