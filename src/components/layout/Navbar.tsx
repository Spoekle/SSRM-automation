import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FaFileAlt,
  FaLayerGroup,
  FaImage,
  FaList,
  FaScroll,
  FaExchangeAlt,
  FaImages,
  FaStar,
} from 'react-icons/fa';
import { getCurrentWindow } from '@tauri-apps/api/window';
import logo from '../../../assets/icons/icon.png';
import DropdownMenu from '../ui/DropdownMenu';
import NotificationDropdown from './NotificationDropdown';
import TaskDropdown from './TaskDropdown';
import WindowControls from './WindowControls';
import { useCssVarHeight } from '../../hooks/useCssVarHeight';
import { isMac, isWindows } from '../../utils/platform';

const navCategories = [
  {
    label: 'Text',
    icon: <FaFileAlt />,
    activeColor: 'blue',
    items: [
      { path: '/titles', label: 'Titles', icon: <FaFileAlt /> },
      { path: '/scripts', label: 'Scripts', icon: <FaScroll /> },
    ],
  },
  {
    label: 'Cards',
    icon: <FaLayerGroup />,
    activeColor: 'purple',
    items: [
      { path: '/cards/map', label: 'Map Card', icon: <FaLayerGroup /> },
      { path: '/cards/reweight', label: 'Reweight', icon: <FaExchangeAlt /> },
    ],
  },
  {
    label: 'Thumbnails',
    icon: <FaImage />,
    activeColor: 'yellow',
    items: [
      { path: '/thumbnails/batch', label: 'Batch', icon: <FaImages /> },
      { path: '/thumbnails/ssrm', label: 'SSRM', icon: <FaStar /> },
    ],
  },
  {
    label: 'Playlists',
    icon: <FaList />,
    activeColor: 'amber',
    items: [
      { path: '/playlists/playlist', label: 'Playlist', icon: <FaList /> },
      { path: '/playlists/playlist-thumbnail', label: 'Thumbnail', icon: <FaImage /> },
    ],
  },
];

function Navbar() {
  const headerRef = useCssVarHeight<HTMLDivElement>('--app-header-h');
  const isHome = useLocation().pathname === '/';

  const handleDragStart = async (e: React.MouseEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, a, .no-drag')) return;
    try {
      // Windows has no native title bar here, so double-clicking the header maximizes like one would
      if (isWindows && e.detail === 2) await getCurrentWindow().toggleMaximize();
      else await getCurrentWindow().startDragging();
    } catch {
      // Not running inside Tauri (e.g. plain browser dev); nothing to drag
    }
  };

  return (
    <div
      ref={headerRef}
      role="presentation"
      onMouseDown={handleDragStart}
      className="glass-subtle text-neutral-950 dark:text-neutral-200 shadow-md select-none cursor-default relative z-50"
    >
      {/* Three columns: the nav stays centred while there's room and moves aside instead of overlapping
          the logo or the buttons when the window is narrow. macOS draws its traffic lights top-left. */}
      <div
        className={`grid grid-cols-[1fr_auto_1fr] items-center gap-3 my-2 ${isMac ? 'ml-20' : 'ml-3'} ${isWindows ? 'mr-2' : 'mr-4'}`}
      >
        <Link
          to="/"
          aria-current={isHome ? 'page' : undefined}
          className={`justify-self-start flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${
            isHome ? 'bg-neutral-200/80 dark:bg-neutral-800/80' : 'hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50'
          }`}
        >
          <img src={logo} alt="" className="h-8" />
          <div>
                <h1 className="ml-1 text-lg text-left font-bold items-center">
                  SSRM
                </h1>
                <p className="ml-1 -mt-2 text-sm text-left font-semibold text-neutral-600 dark:text-neutral-400">
                  Automation
                </p>
                <p className="ml-1 -mt-1 text-xs text-left font-medium text-neutral-500 dark:text-neutral-500">
                  by Spoekle
                </p>
              </div>
        </Link>

        <nav
          aria-label="Generators"
          className="flex gap-1 bg-neutral-200/80 dark:bg-neutral-800/80 backdrop-blur-sm rounded-full px-2 py-1 shadow-inner border border-neutral-300/50 dark:border-neutral-700/50"
        >
          {navCategories.map((category) => (
            <DropdownMenu key={category.label} {...category} />
          ))}
        </nav>

        <div className="justify-self-end flex items-center gap-1">
          <TaskDropdown />
          <NotificationDropdown />
          {isWindows && <WindowControls />}
        </div>
      </div>
    </div>
  );
}

export default Navbar;
