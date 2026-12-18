import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import { useTheme } from "../../features/theme/ThemeContext";
import { useNotifications } from "../../features/notifications/NotificationsContext";
import { useChat } from "../../features/chat/ChatContext";
import {
  Home,
  MessageSquare,
  Bell,
  User as UserIcon,
  Bookmark,
  Plus,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";

interface SideNavBarProps {
  onNewChatClick?: () => void;
}

export const SideNavBar: React.FC<SideNavBarProps> = ({ onNewChatClick }) => {
  const { currentUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications } = useNotifications();
  const { conversations } = useChat();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const navigate = useNavigate();

  const unreadNotificationsCount = notifications.filter((n) => n.unread).length;
  const unreadMessagesCount = conversations.reduce(
    (sum, c) => sum + (c.unreadCount ?? (c.lastMessageUnread ? 1 : 0)),
    0,
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/", label: "Feed", icon: Home, badge: 0 },
    { to: "/saved", label: "Saved", icon: Bookmark, badge: 0 },
    {
      to: "/messages",
      label: "Messages",
      icon: MessageSquare,
      badge: unreadMessagesCount,
    },
    {
      to: "/notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadNotificationsCount,
    },
    { to: "/profile", label: "Profile", icon: UserIcon, badge: 0 },
  ];

  const formatBadge = (count: number) => (count > 99 ? "99+" : String(count));

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Main navigation"
        className="hidden md:flex w-64 bg-surface-container-low/95 border-r border-outline-variant/80 flex-col h-full select-none z-20 shrink-0"
      >
        {/* Brand Header */}
        <div className="p-5 flex items-center justify-between border-b border-outline-variant/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary to-tertiary flex items-center justify-center text-white font-extrabold text-lg shadow-sm shadow-primary/25 relative overflow-hidden">
              <span className="z-10 font-display">C</span>
            </div>
            <div>
              <h1 className="font-display font-bold text-base tracking-tight flex items-center gap-1.5 text-on-surface">
                ChatPulse
                <span
                  aria-label="Realtime connected"
                  className="relative flex h-2 w-2"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
                </span>
              </h1>
              <p className="text-[10px] text-on-surface-variant font-semibold tracking-wider uppercase opacity-75">
                Communication Hub
              </p>
            </div>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="p-4">
          <button
            type="button"
            onClick={onNewChatClick}
            className="w-full py-2.5 px-4 bg-primary text-on-primary font-semibold rounded-xl flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all duration-150 shadow-sm shadow-primary/20 cursor-pointer group"
          >
            <Plus
              size={18}
              className="group-hover:rotate-90 transition-transform duration-200"
            />
            <span className="text-sm font-sans">Add Friend</span>
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-2 text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider opacity-70">
            Workspace
          </div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `
                flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-150 group cursor-pointer
                ${
                  isActive
                    ? "bg-primary-container text-on-primary-container font-semibold shadow-2xs"
                    : "text-on-surface-variant hover:bg-surface-container-high/80 hover:text-on-surface"
                }
              `}
            >
              <div className="flex items-center gap-3 min-w-0">
                <item.icon
                  size={19}
                  aria-hidden="true"
                  className="shrink-0 transition-transform duration-150 group-hover:scale-105"
                />
                <span className="text-sm font-sans truncate">{item.label}</span>
              </div>
              {item.badge > 0 && (
                <span
                  aria-label={`${item.badge} unread`}
                  className="min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full text-[10px] font-bold bg-error text-on-error shrink-0 whitespace-nowrap"
                >
                  {formatBadge(item.badge)}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom controls & profile section */}
        <div className="p-4 border-t border-outline-variant/60 space-y-3 bg-surface-container-low/90">
          <div className="flex items-center justify-between p-2 rounded-xl bg-surface-container-high/60">
            <span className="text-xs font-medium text-on-surface-variant px-1">
              Appearance
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant/50 hover:bg-surface-container-highest transition-colors cursor-pointer"
              aria-label="Toggle Theme"
            >
              {theme === "dark" ? (
                <div className="flex items-center gap-1.5 text-amber-400">
                  <Sun size={14} aria-hidden="true" />
                  <span className="text-[11px] font-semibold text-on-surface">
                    Light
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-primary">
                  <Moon size={14} aria-hidden="true" />
                  <span className="text-[11px] font-semibold text-on-surface">
                    Dark
                  </span>
                </div>
              )}
            </button>
          </div>

          {currentUser && (
            <div className="relative">
              {showLogoutConfirm ? (
                <div className="absolute bottom-full left-0 right-0 mb-2 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant shadow-lg">
                  <p className="text-xs text-on-surface font-medium text-center mb-2.5">
                    Sign out of ChatPulse?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(false)}
                      className="flex-1 py-1.5 px-2 bg-surface-container-low hover:bg-surface-container-high text-on-surface text-xs rounded-lg border border-outline-variant/60 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex-1 py-1.5 px-2 bg-error text-on-error text-xs font-semibold rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="flex items-center justify-between p-2 rounded-xl hover:bg-surface-container-high/60 transition-colors duration-150">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-xl object-cover ring-2 ring-primary/15"
                    />
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-secondary border-2 border-surface-container-low rounded-full" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-on-surface truncate pr-1">
                      {currentUser.name}
                    </h4>
                    <span className="text-[10px] font-semibold text-secondary bg-secondary-container/70 px-1.5 py-0.5 rounded-md">
                      {currentUser.plan}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(!showLogoutConfirm)}
                  className="p-1.5 text-on-surface-variant hover:text-error hover:bg-error-container/40 rounded-lg transition-colors cursor-pointer shrink-0"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/80 flex items-center justify-around px-2 z-30"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `
              relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-semibold transition-colors
              ${
                isActive
                  ? "text-primary bg-primary-container/50"
                  : "text-on-surface-variant hover:text-on-surface"
              }
            `}
          >
            <item.icon size={19} aria-hidden="true" />
            <span>{item.label}</span>
            {item.badge > 0 && (
              <span className="absolute top-0.5 right-1 min-w-4 h-4 px-1 flex items-center justify-center rounded-full text-[9px] font-bold bg-error text-on-error">
                {formatBadge(item.badge)}
              </span>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onNewChatClick}
          aria-label="Add Friend"
          className="p-2.5 rounded-xl bg-primary text-on-primary shadow-sm cursor-pointer"
        >
          <Plus size={18} aria-hidden="true" />
        </button>
      </nav>
    </>
  );
};
