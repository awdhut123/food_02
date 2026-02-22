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
  const [editingItemId, setEditingItemId] = useState(null);
  const [menuForm, setMenuForm] = useState({
    name: '', description: '', price: '', category: '', imageUrl: '', isAvailable: true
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

  const handleSubmitMenuItem = async (e) => {
    e.preventDefault();
    try {
      const data = { ...menuForm, price: parseFloat(menuForm.price) };
      if (editingItemId) {
        await restaurantAPI.updateMenuItem(restaurant.id, editingItemId, data);
        toast.success('Menu item updated');
      } else {
        await restaurantAPI.addMenuItem(restaurant.id, data);
        toast.success('Menu item added');
      }
      setShowMenuForm(false);
      setEditingItemId(null);
      setMenuForm({ name: '', description: '', price: '', category: '', imageUrl: '', isAvailable: true });
      fetchRestaurantData();
    } catch (error) {
      toast.error(editingItemId ? 'Failed to update menu item' : 'Failed to add menu item');
    }
  };

  const handleEditMenuItem = (item) => {
    setEditingItemId(item.id);
    setMenuForm({
      name: item.name || '',
      description: item.description || '',
      price: item.price?.toString() || '',
      category: item.category || '',
      imageUrl: item.imageUrl || '',
      isAvailable: item.isAvailable !== false,
    });
    setShowMenuForm(true);
  };

  const handleToggleAvailability = async (item) => {
    try {
      await restaurantAPI.updateMenuItem(restaurant.id, item.id, {
        ...item,
        isAvailable: !item.isAvailable,
      });
      toast.success(item.isAvailable ? 'Marked as out of stock' : 'Marked as available');
      fetchRestaurantData();
    } catch (error) {
      toast.error('Failed to update availability');
    }
  };

  const handleImageUpload = async (itemId, file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      await restaurantAPI.uploadMenuItemImage(restaurant.id, itemId, formData);
      toast.success('Image uploaded');
      fetchRestaurantData();
    } catch (error) {
      toast.error('Failed to upload image');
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
                      order.status === 'PAID' ? 'bg-blue-100 text-blue-800' :
                      order.status === 'READY_FOR_PICKUP' ? 'bg-purple-100 text-purple-800' :
                      order.status === 'OUT_FOR_DELIVERY' ? 'bg-indigo-100 text-indigo-800' :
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
                    <div className="flex gap-2">
                      {order.status === 'PAID' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'CONFIRMED')}
                          className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 text-sm"
                        >
                          Confirm Order
                        </button>
                      )}
                      {order.status === 'CONFIRMED' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'PREPARING')}
                          className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 text-sm"
                        >
                          Start Preparing
                        </button>
                      )}
                      {order.status === 'PREPARING' && (
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'READY_FOR_PICKUP')}
                          className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 text-sm"
                        >
                          Ready for Pickup
                        </button>
                      )}
                    </div>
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
            <form onSubmit={handleSubmitMenuItem} className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-semibold mb-3">{editingItemId ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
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
              <div className="flex items-center gap-3 mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={menuForm.isAvailable}
                    onChange={(e) => setMenuForm({ ...menuForm, isAvailable: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">Available</span>
                </label>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary">
                  {editingItemId ? 'Update Item' : 'Add Item'}
                </button>
                {editingItemId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItemId(null);
                      setShowMenuForm(false);
                      setMenuForm({ name: '', description: '', price: '', category: '', imageUrl: '', isAvailable: true });
                    }}
                    className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="space-y-3">
            {menuItems.map((item) => (
              <div key={item.id} className={`border rounded-lg p-4 ${!item.isAvailable ? 'opacity-60 bg-gray-50' : ''}`}>
                <div className="flex justify-between items-start">
                  <div className="flex gap-4">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-16 h-16 object-cover rounded-lg"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{item.name}</h3>
                        {!item.isAvailable && (
                          <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">Out of Stock</span>
                        )}
                      </div>
                      <p className="text-gray-600 text-sm">{item.description}</p>
                      <p className="text-primary font-bold">${item.price?.toFixed(2)}</p>
                      {item.category && <p className="text-gray-400 text-xs">{item.category}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isAvailable !== false}
                        onChange={() => handleToggleAvailability(item)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-gray-300 rounded-full peer peer-checked:bg-green-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
                    </label>
                    <label className="cursor-pointer text-blue-500 hover:text-blue-700 text-sm">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files[0]) handleImageUpload(item.id, e.target.files[0]);
                        }}
                      />
                      Upload Image
                    </label>
                    <button
                      onClick={() => handleEditMenuItem(item)}
                      className="text-blue-500 hover:text-blue-700 text-sm"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteMenuItem(item.id)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default RestaurantDashboard;
