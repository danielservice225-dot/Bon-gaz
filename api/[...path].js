const routes = {
  admin: () => import('../server/bon-gaz-api/routes/admin.js'),
  catalog: () => import('../server/bon-gaz-api/routes/catalog.js'),
  complaints: () => import('../server/bon-gaz-api/routes/complaints.js'),
  deliveries: () => import('../server/bon-gaz-api/routes/deliveries.js'),
  depots: () => import('../server/bon-gaz-api/routes/depots.js'),
  fleet: () => import('../server/bon-gaz-api/routes/fleet.js'),
  gps: () => import('../server/bon-gaz-api/routes/gps.js'),
  notifications: () => import('../server/bon-gaz-api/routes/notifications.js'),
  offers: () => import('../server/bon-gaz-api/routes/offers.js'),
  orders: () => import('../server/bon-gaz-api/routes/orders.js'),
  payments: () => import('../server/bon-gaz-api/routes/payments.js'),
  profile: () => import('../server/bon-gaz-api/routes/profile.js'),
  refills: () => import('../server/bon-gaz-api/routes/refills.js'),
  'driver-verification': () => import('../server/bon-gaz-api/routes/driver-verification.js'),
  stats: () => import('../server/bon-gaz-api/routes/stats.js'),
  subscriptions: () => import('../server/bon-gaz-api/routes/subscriptions.js'),
  suppliers: () => import('../server/bon-gaz-api/routes/suppliers.js'),
  supplies: () => import('../server/bon-gaz-api/routes/supplies.js'),
  track: () => import('../server/bon-gaz-api/routes/track.js'),
  upload: () => import('../server/bon-gaz-api/routes/upload.js'),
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
  const loadRoute = routes[routeName];

  if (!loadRoute) {
    return res.status(404).json({ error: 'Route API introuvable.' });
  }

  try {
    const { default: routeHandler } = await loadRoute();
    return await routeHandler(req, res);
  } catch (error) {
    console.error('api bootstrap:', error);
    return res.status(500).json({ error: 'Le service API est momentanément indisponible.' });
  }
}
