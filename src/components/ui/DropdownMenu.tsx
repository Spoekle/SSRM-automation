import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FaChevronDown } from 'react-icons/fa';

interface DropdownItem {
    path: string;
    label: string;
    icon: React.ReactNode;
}

interface DropdownMenuProps {
    label: string;
    icon: React.ReactNode;
    items: DropdownItem[];
    activeColor?: string;
}

// Full class names so Tailwind can see them at build time
const colorMap: Record<string, { bg: string; shadow: string; hover: string }> = {
    blue: { bg: 'bg-blue-500', shadow: 'shadow-blue-500/25', hover: 'hover:text-blue-500' },
    purple: { bg: 'bg-purple-500', shadow: 'shadow-purple-500/25', hover: 'hover:text-purple-500' },
    yellow: { bg: 'bg-yellow-500', shadow: 'shadow-yellow-500/25', hover: 'hover:text-yellow-500' },
    amber: { bg: 'bg-amber-500', shadow: 'shadow-amber-500/25', hover: 'hover:text-amber-500' },
};

const DropdownMenu: React.FC<DropdownMenuProps> = ({ label, icon, items, activeColor = 'blue' }) => {
    const [isOpen, setIsOpen] = useState(false);
    const location = useLocation();
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isChildActive = items.some((item) => location.pathname === item.path);
    const colors = colorMap[activeColor] || colorMap.blue;

    const cancelClose = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
    };
    const open = () => {
        cancelClose();
        setIsOpen(true);
    };
    const closeSoon = () => {
        cancelClose();
        timeoutRef.current = setTimeout(() => setIsOpen(false), 150);
    };

    useEffect(() => cancelClose, []);

    return (
        <div
            className="relative"
            onMouseEnter={open}
            onMouseLeave={closeSoon}
            onFocus={open}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeSoon();
            }}
            onKeyDown={(e) => {
                if (e.key === 'Escape') setIsOpen(false);
            }}
        >
            <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isOpen}
                onClick={() => setIsOpen((v) => !v)}
                title={label}
                className={`p-2 px-4 max-[960px]:px-3 rounded-full flex items-center gap-1.5 transition-colors duration-200 ${isChildActive
                    ? `${colors.bg} text-white shadow-lg ${colors.shadow}`
                    : `text-neutral-600 dark:text-neutral-400 ${colors.hover} hover:bg-white/50 dark:hover:bg-neutral-700/50`
                    }`}
            >
                {icon}
                {/* Icon-only below 960px so the navbar fits an 800px window; still read out by screen readers */}
                <span className="font-medium max-[960px]:sr-only">{label}</span>
                <FaChevronDown size={10} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="absolute top-full left-1/2 -translate-x-1/2 pt-2 min-w-32.5 z-100"
                    >
                        <div role="menu" className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md rounded-xl shadow-xl border border-neutral-200/50 dark:border-neutral-700/50 overflow-hidden">
                            {items.map((item) => {
                                const isActive = location.pathname === item.path;
                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        role="menuitem"
                                        aria-current={isActive ? 'page' : undefined}
                                        onClick={() => setIsOpen(false)}
                                        className={`flex items-center justify-center gap-2 px-4 py-2.5 text-sm transition-colors duration-150 ${isActive
                                            ? `${colors.bg} text-white`
                                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700/50'
                                            }`}
                                    >
                                        <span className="text-base">{item.icon}</span>
                                        <span className="font-medium">{item.label}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default DropdownMenu;
