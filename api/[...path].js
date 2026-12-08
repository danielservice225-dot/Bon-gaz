import admin from '../server/bon-gaz-api/routes/admin.js';
import catalog from '../server/bon-gaz-api/routes/catalog.js';
import complaints from '../server/bon-gaz-api/routes/complaints.js';
import deliveries from '../server/bon-gaz-api/routes/deliveries.js';
import depots from '../server/bon-gaz-api/routes/depots.js';
import fleet from '../server/bon-gaz-api/routes/fleet.js';
import gps from '../server/bon-gaz-api/routes/gps.js';
import notifications from '../server/bon-gaz-api/routes/notifications.js';
import offers from '../server/bon-gaz-api/routes/offers.js';
import orders from '../server/bon-gaz-api/routes/orders.js';
import payments from '../server/bon-gaz-api/routes/payments.js';
import profile from '../server/bon-gaz-api/routes/profile.js';
import stats from '../server/bon-gaz-api/routes/stats.js';
import subscriptions from '../server/bon-gaz-api/routes/subscriptions.js';
import suppliers from '../server/bon-gaz-api/routes/suppliers.js';
import supplies from '../server/bon-gaz-api/routes/supplies.js';
import track from '../server/bon-gaz-api/routes/track.js';
import upload from '../server/bon-gaz-api/routes/upload.js';

const routes = {
  admin, catalog, complaints, deliveries, depots, fleet, gps, notifications,
  offers, orders, payments, profile, stats, subscriptions, suppliers, supplies,
  track, upload,
};

export default async function handler(req, res) {
  const routeSegments = Array.isArray(req.query?.path)
    ? req.query.path
    : typeof req.query?.path === 'string'
      ? req.query.path.split('/')
      : [];
  const pathnameRoute = new URL(req.url || '/', 'http://localhost')
    .pathname.split('/').filter(Boolean)[1];
  const routeName = routeSegments[0] || pathnameRoute;
  const routeHandler = routes[routeName];

  if (!routeHandler) {
    return res.status(404).json({ error: 'Route API introuvable.' });
  }

  return routeHandler(req, res);
}
