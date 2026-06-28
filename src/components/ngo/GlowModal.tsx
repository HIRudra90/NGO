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
  /** Tighter padding/header spacing and a taller max-height — for content-dense popups that should avoid scrolling */
  compact?: boolean;
}

/** Dark glowing variant of the shared Modal, used across NGO pages. Same API as Modal. */
export default function GlowModal({ open, onClose, title, icon, children, maxWidth = 'max-w-lg', compact = false }: GlowModalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
            onClick={e => e.stopPropagation()}
            className={`text-white rounded-2xl w-full ${maxWidth} ${compact ? 'max-h-[94vh]' : 'max-h-[85vh]'} overflow-y-auto`}
            style={{ background: GLOW_BG, boxShadow: '0 0 0 1px rgba(99,102,241,0.3), 0 0 60px rgba(99,102,241,0.18)' }}
          >
            <div className={compact ? 'p-4' : 'p-6'}>
              <div className={`flex items-center justify-between sticky top-0 ${compact ? 'mb-3' : 'mb-5'}`}>
                <h2 className={`font-bold flex items-center gap-2 ${compact ? 'text-base' : 'text-lg'}`}>
                  {icon}
                  {title}
                </h2>
                <button onClick={onClose} className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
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
