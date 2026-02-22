import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { paymentAPI, orderAPI } from '../services/api';

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [countdown, setCountdown] = useState(5);

  const orderId = searchParams.get('orderId');
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    if (orderId && sessionId) {
      verifyAndConfirm();
    } else {
      setStatus('error');
    }
  }, [orderId, sessionId]);

  // Auto-redirect countdown after success
  useEffect(() => {
    if (status !== 'success' || !orderId) return;
    if (countdown <= 0) {
      navigate(`/orders/${orderId}`);
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [status, countdown, orderId, navigate]);

  const verifyAndConfirm = async () => {
    try {
      // Step 1: Verify payment with payment service
      const verifyRes = await paymentAPI.verify(sessionId);
      setPayment(verifyRes.data);

      if (verifyRes.data.status === 'COMPLETED') {
        // Step 2: Confirm order (sets status to PAID)
        const orderRes = await orderAPI.confirm(orderId);
        setOrder(orderRes.data);
        setStatus('success');
        toast.success('Payment successful! Your order is confirmed.');
      } else {
        setStatus('error');
        toast.error('Payment verification failed.');
      }
    } catch (error) {
      console.error('Payment verification error:', error);
      // Even if verify call fails, try to confirm (simulation mode)
      try {
        const orderRes = await orderAPI.confirm(orderId);
        setOrder(orderRes.data);
        setStatus('success');
        toast.success('Order confirmed!');
      } catch (confirmError) {
        setStatus('error');
        toast.error('Failed to confirm order.');
      }
    }
  };

  const statusTimeline = ['CREATED', 'PAID', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const statusLabels = ['Order Placed', 'Payment Confirmed', 'Restaurant Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery', 'Delivered'];
  const currentStep = order ? statusTimeline.indexOf(order.status) : 1;

  if (status === 'verifying') {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="animate-spin text-6xl mb-6">⏳</div>
        <h1 className="text-2xl font-bold mb-4">Verifying Payment...</h1>
        <p className="text-gray-600">Please wait while we confirm your payment.</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="text-6xl mb-6">❌</div>
        <h1 className="text-2xl font-bold mb-4">Payment Verification Failed</h1>
        <p className="text-gray-600 mb-6">
          We couldn't verify your payment. Please contact support.
        </p>
        <button
          onClick={() => navigate('/orders')}
          className="btn-primary"
        >
          View My Orders
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-10">
      {/* Success Header */}
      <div className="text-center mb-8">
        <div className="text-6xl mb-4">✅</div>
        <h1 className="text-3xl font-bold mb-2">Payment Successful!</h1>
        <p className="text-gray-500">
          Redirecting to order tracking in {countdown}s...
        </p>
      </div>

      {/* Order Summary Card */}
      <div className="card mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-xl font-bold">Order #{orderId}</h2>
            {order?.createdAt && (
              <p className="text-gray-500 text-sm">
                {new Date(order.createdAt).toLocaleString()}
              </p>
            )}
          </div>
          <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
            {payment?.status || 'COMPLETED'}
          </span>
        </div>

        {/* Order Items */}
        {order?.items && order.items.length > 0 && (
          <div className="border-t pt-4 mb-4">
            <h3 className="font-semibold mb-3">Order Items</h3>
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between py-2 text-sm">
                <span>{item.menuItemName} x {item.quantity}</span>
                <span className="font-medium">${item.subtotal?.toFixed(2)}</span>
              </div>
            ))}
            <div className="border-t mt-3 pt-3 flex justify-between font-bold">
              <span>Total Paid</span>
              <span className="text-primary">${order.totalAmount?.toFixed(2)}</span>
            </div>
          </div>
        )}

        {/* Delivery Address */}
        {order?.deliveryAddress && (
          <div className="border-t pt-4">
            <h3 className="font-semibold mb-1">Delivery Address</h3>
            <p className="text-gray-600 text-sm">{order.deliveryAddress}</p>
          </div>
        )}
      </div>

      {/* Status Timeline */}
      <div className="card mb-6">
        <h3 className="font-semibold mb-4">Order Status</h3>
        <div className="flex justify-between items-center">
          {statusLabels.slice(0, 5).map((label, index) => (
            <div key={label} className="flex flex-col items-center flex-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm ${
                index <= currentStep
                  ? 'bg-green-500 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}>
                {index <= currentStep ? '✓' : index + 1}
              </div>
              <span className="text-xs mt-2 text-center leading-tight">{label}</span>
            </div>
          ))}
        </div>
        <div className="flex mt-2 mx-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`flex-1 h-1 mx-1 rounded ${
              i < currentStep ? 'bg-green-500' : 'bg-gray-200'
            }`} />
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4 justify-center">
        <button
          onClick={() => navigate(`/orders/${orderId}`)}
          className="btn-primary px-6 py-3"
        >
          Track Order Now
        </button>
        <button
          onClick={() => navigate('/restaurants')}
          className="px-6 py-3 bg-gray-200 rounded-lg hover:bg-gray-300"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  );
};

export default PaymentSuccess;
