import { useState } from 'react';
import { Menu, X, ChevronLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DashboardLayout = ({ title, tabs, activeTab, onTabChange, children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user } = useAuth();

  return (
    <div className="flex gap-0 -mx-4 -mt-8 min-h-[calc(100vh-80px)]">
      {/* Sidebar */}
      <aside
        className={`bg-white border-r border-gray-200 transition-all duration-300 flex-shrink-0 ${
          sidebarOpen ? 'w-64' : 'w-0 overflow-hidden'
        }`}
      >
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-gray-800 truncate">{title}</h2>
            <button
              onClick={() => setSidebarOpen(false)}
              className="text-gray-400 hover:text-gray-600 lg:block hidden"
            >
              <ChevronLeft size={20} />
            </button>
          </div>
          {user && (
            <p className="text-xs text-gray-400 mt-1 truncate">
              {user.firstName} {user.lastName} &middot; {user.role?.replace(/_/g, ' ')}
            </p>
          )}
        </div>
        <nav className="p-3 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => onTabChange(tab.key)}
              className={`sidebar-link w-full text-left ${activeTab === tab.key ? 'active' : ''}`}
            >
              {tab.icon && <tab.icon size={18} />}
              <span>{tab.label}</span>
              {tab.badge != null && tab.badge > 0 && (
                <span className="ml-auto bg-primary/20 text-primary text-xs font-bold px-2 py-0.5 rounded-full">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        {/* Top bar */}
        <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-3 sticky top-0 z-10">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-gray-500 hover:text-gray-700"
            >
              <Menu size={20} />
            </button>
          )}
          <h1 className="text-xl font-semibold text-gray-800">
            {tabs.find((t) => t.key === activeTab)?.label || title}
          </h1>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

export default DashboardLayout;
