import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Menu, X, ShoppingCart, User, LogOut, UtensilsCrossed, LayoutDashboard, Truck, ShieldCheck, Package } from 'lucide-react';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { getItemCount } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const getDashboardInfo = () => {
    if (!user) return null;
    switch (user.role) {
      case 'ADMIN':
        return { to: '/admin', label: 'Admin', icon: ShieldCheck };
      case 'RESTAURANT_OWNER':
        return { to: '/restaurant-dashboard', label: 'Dashboard', icon: LayoutDashboard };
      case 'DELIVERY_AGENT':
        return { to: '/delivery-dashboard', label: 'Deliveries', icon: Truck };
      default:
        return null;
    }
  };

  const dash = getDashboardInfo();

  return (
    <nav className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold text-primary">
            <UtensilsCrossed size={24} />
            <span>FoodExpress</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center space-x-5">
            <Link to="/restaurants" className="text-gray-600 hover:text-primary transition-colors text-sm font-medium">
              Restaurants
            </Link>

            {isAuthenticated ? (
              <>
                {dash && (
                  <Link to={dash.to} className="flex items-center gap-1.5 text-gray-600 hover:text-primary transition-colors text-sm font-medium">
                    <dash.icon size={16} />
                    {dash.label}
                  </Link>
                )}

                {user?.role === 'CUSTOMER' && (
                  <>
                    <Link to="/orders" className="flex items-center gap-1.5 text-gray-600 hover:text-primary transition-colors text-sm font-medium">
                      <Package size={16} />
                      Orders
                    </Link>
                    <Link to="/cart" className="relative text-gray-600 hover:text-primary transition-colors">
                      <ShoppingCart size={20} />
                      {getItemCount() > 0 && (
                        <span className="absolute -top-2 -right-2 bg-primary text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                          {getItemCount()}
                        </span>
                      )}
                    </Link>
                  </>
                )}

                <div className="flex items-center gap-3 pl-3 border-l border-gray-200">
                  <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                    <User size={16} className="text-primary" />
                  </div>
                  <span className="text-sm text-gray-700 font-medium">{user?.firstName}</span>
                  <button
                    onClick={handleLogout}
                    className="text-gray-400 hover:text-danger transition-colors"
                    title="Logout"
                  >
                    <LogOut size={18} />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login" className="text-gray-600 hover:text-primary transition-colors text-sm font-medium">
                  Login
                </Link>
                <Link to="/register" className="btn-primary text-sm">
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile toggle */}
          <button onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden text-gray-600">
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-gray-100 py-4 space-y-3">
            <Link to="/restaurants" onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-gray-600 hover:text-primary text-sm">
              Restaurants
            </Link>
            {isAuthenticated ? (
              <>
                {dash && (
                  <Link to={dash.to} onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-gray-600 hover:text-primary text-sm">
                    {dash.label}
                  </Link>
                )}
                {user?.role === 'CUSTOMER' && (
                  <>
                    <Link to="/orders" onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-gray-600 hover:text-primary text-sm">
                      My Orders
                    </Link>
                    <Link to="/cart" onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-gray-600 hover:text-primary text-sm">
                      Cart ({getItemCount()})
                    </Link>
                  </>
                )}
                <button onClick={handleLogout} className="block w-full text-left px-2 py-2 text-red-500 text-sm">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-gray-600 hover:text-primary text-sm">
                  Login
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="block px-2 py-2 text-primary font-medium text-sm">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
