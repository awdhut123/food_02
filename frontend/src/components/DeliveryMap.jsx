import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icon issue with bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const restaurantIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const customerIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const DeliveryMap = ({ delivery, onClose }) => {
  const restaurantPos = delivery.restaurantLatitude && delivery.restaurantLongitude
    ? [delivery.restaurantLatitude, delivery.restaurantLongitude]
    : null;
  const customerPos = delivery.customerLatitude && delivery.customerLongitude
    ? [delivery.customerLatitude, delivery.customerLongitude]
    : null;

  // Fallback center (if no coordinates)
  const defaultCenter = [18.5204, 73.8567]; // Pune, India
  const center = restaurantPos || customerPos || defaultCenter;

  const bounds = restaurantPos && customerPos
    ? L.latLngBounds([restaurantPos, customerPos]).pad(0.3)
    : null;

  if (!restaurantPos && !customerPos) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold text-lg">Delivery Map</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl">&times;</button>
        </div>
        <p className="text-gray-500 text-center py-8">
          No location coordinates available for this delivery.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="font-semibold text-lg">Delivery #{delivery.id} — Map</h3>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-xl font-bold">&times;</button>
      </div>
      <div className="rounded-lg overflow-hidden border" style={{ height: '400px' }}>
        <MapContainer
          center={center}
          zoom={13}
          bounds={bounds}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {restaurantPos && (
            <Marker position={restaurantPos} icon={restaurantIcon}>
              <Popup>
                <strong>Restaurant (Pickup)</strong>
                <br />
                {delivery.pickupAddress || 'Pickup location'}
              </Popup>
            </Marker>
          )}
          {customerPos && (
            <Marker position={customerPos} icon={customerIcon}>
              <Popup>
                <strong>Customer (Drop-off)</strong>
                <br />
                {delivery.deliveryAddress || 'Delivery location'}
              </Popup>
            </Marker>
          )}
          {restaurantPos && customerPos && (
            <Polyline
              positions={[restaurantPos, customerPos]}
              color="#FF6B35"
              weight={3}
              dashArray="10, 6"
            />
          )}
        </MapContainer>
      </div>
      <div className="flex gap-4 mt-3 text-sm text-gray-600">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-red-500 rounded-full inline-block"></span>
          Restaurant (Pickup)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 bg-green-500 rounded-full inline-block"></span>
          Customer (Drop-off)
        </span>
      </div>
    </div>
  );
};

export default DeliveryMap;
