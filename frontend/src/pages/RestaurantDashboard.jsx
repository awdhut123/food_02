import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { restaurantAPI, orderAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const RestaurantDashboard = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('orders');
  const [restaurant, setRestaurant] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showMenuForm, setShowMenuForm] = useState(false);
  const [menuForm, setMenuForm] = useState({
    name: '', description: '', price: '', category: '', isAvailable: true
  });

  useEffect(() => {
    fetchRestaurantData();
  }, []);

  const fetchRestaurantData = async () => {
    try {
      const res = await restaurantAPI.getByOwner(user.id);
      if (res.data) {
        setRestaurant(res.data);
        const [menuRes, ordersRes] = await Promise.all([
          restaurantAPI.getMenu(res.data.id),
          orderAPI.getByRestaurant(res.data.id),
        ]);
        setMenuItems(menuRes.data);
        setOrders(ordersRes.data);
      }
    } catch (error) {
      console.error('Error fetching restaurant data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMenuItem = async (e) => {
    e.preventDefault();
    try {
      await restaurantAPI.addMenuItem(restaurant.id, {
        ...menuForm,
        price: parseFloat(menuForm.price),
      });
      toast.success('Menu item added');
      setShowMenuForm(false);
      setMenuForm({ name: '', description: '', price: '', category: '', isAvailable: true });
      fetchRestaurantData();
    } catch (error) {
      toast.error('Failed to add menu item');
    }
  };

  const handleDeleteMenuItem = async (itemId) => {
    if (!window.confirm('Delete this menu item?')) return;
    try {
      await restaurantAPI.deleteMenuItem(restaurant.id, itemId);
      toast.success('Menu item deleted');
      fetchRestaurantData();
    } catch (error) {
      toast.error('Failed to delete menu item');
    }
  };

  const handleUpdateOrderStatus = async (orderId, status) => {
    try {
      await orderAPI.updateStatus(orderId, status);
      toast.success('Order status updated');
      fetchRestaurantData();
    } catch (error) {
      toast.error('Failed to update order status');
    }
  };

  if (loading) {
    return <div className="text-center py-10">Loading...</div>;
  }

  if (!restaurant) {
    return (
      <div className="text-center py-10">
        <h2 className="text-2xl font-bold mb-4">No Restaurant Found</h2>
        <p className="text-gray-600">Contact admin to set up your restaurant.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">{restaurant.name}</h1>
      <p className="text-gray-600 mb-8">{restaurant.cuisineType} • {restaurant.address}</p>

      <div className="flex gap-4 mb-6">
        {['orders', 'menu'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg capitalize ${
              activeTab === tab ? 'bg-primary text-white' : 'bg-gray-200 hover:bg-gray-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && (
        <div className="card">
          <h2 className="text-xl font-semibold mb-4">Orders ({orders.length})</h2>
          {orders.length === 0 ? (
            <p className="text-gray-600">No orders yet</p>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-semibold">Order #{order.id}</h3>
                      <p className="text-gray-600 text-sm">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' :
                      order.status === 'CANCELLED' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {order.status?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="mb-3">
                    {order.items?.map((item) => (
                      <p key={item.id} className="text-sm">
                        {item.menuItemName} x {item.quantity}
                      </p>
                    ))}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold">${order.totalAmount?.toFixed(2)}</span>
                    {order.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, 'PREPARING')}
                        className="btn-primary text-sm"
                      >
                        Start Preparing
                      </button>
                    )}
                    {order.status === 'PREPARING' && (
                      <button
                        onClick={() => handleUpdateOrderStatus(order.id, 'OUT_FOR_DELIVERY')}
                        className="btn-primary text-sm"
                      >
                        Ready for Pickup
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'menu' && (
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Menu Items ({menuItems.length})</h2>
            <button
              onClick={() => setShowMenuForm(!showMenuForm)}
              className="btn-primary"
            >
              {showMenuForm ? 'Cancel' : 'Add Item'}
            </button>
          </div>

          {showMenuForm && (
            <form onSubmit={handleAddMenuItem} className="mb-6 p-4 bg-gray-50 rounded-lg">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <input
                  type="text"
                  placeholder="Item Name"
                  value={menuForm.name}
                  onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                  className="input-field"
                  required
                />
                <input
                  type="number"
                  placeholder="Price"
                  step="0.01"
                  value={menuForm.price}
                  onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <input
                type="text"
                placeholder="Category"
                value={menuForm.category}
                onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                className="input-field mb-4"
              />
              <textarea
                placeholder="Description"
                value={menuForm.description}
                onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                className="input-field mb-4"
                rows={2}
              />
              <button type="submit" className="btn-primary">Add Item</button>
            </form>
          )}

          <div className="space-y-3">
            {menuItems.map((item) => (
              <div key={item.id} className="border rounded-lg p-4 flex justify-between items-center">
                <div>
                  <h3 className="font-semibold">{item.name}</h3>
                  <p className="text-gray-600 text-sm">{item.description}</p>
                  <p className="text-primary font-bold">${item.price?.toFixed(2)}</p>
                </div>
                <button
                  onClick={() => handleDeleteMenuItem(item.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default RestaurantDashboard;
