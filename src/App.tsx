import { BrowserRouter, Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import RoleRoute from './components/RoleRoute';
import DashboardShell from './components/DashboardShell';
import { SeasonalEffects } from './components/SeasonalBrand';

import Home from './pages/Home';
import GazIntro from './pages/GazIntro';
import Search from './pages/Search';
import DepotDetail from './pages/DepotDetail';
import ProductDetail from './pages/ProductDetail';
import PhotoSearch from './pages/PhotoSearch';
import Refills from './pages/Refills';
import DriverVerification from './pages/DriverVerification';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Track from './pages/Track';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';
import Info from './pages/Info';
import NotFound from './pages/NotFound';

import DepotDashboard from './pages/depot/DepotDashboard';
import DepotOrders from './pages/depot/DepotOrders';
import DepotStock from './pages/depot/DepotStock';
import DepotSupplies from './pages/depot/DepotSupplies';
import DepotStats from './pages/depot/DepotStats';
import DepotInfo from './pages/depot/DepotInfo';
import DepotRefills from './pages/depot/DepotRefills';

import SupplierDashboard from './pages/supplier/SupplierDashboard';
import SupplierOrders from './pages/supplier/SupplierOrders';
import SupplierProducts from './pages/supplier/SupplierProducts';
import SupplierFleet from './pages/supplier/SupplierFleet';
import SupplierPlanning from './pages/supplier/SupplierPlanning';
import SupplierHistory from './pages/supplier/SupplierHistory';
import SupplierStats from './pages/supplier/SupplierStats';
import SupplierInfo from './pages/supplier/SupplierInfo';

import DriverApp from './pages/driver/DriverApp';
import DriverMission from './pages/driver/DriverMission';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminProducts from './pages/admin/AdminProducts';
import AdminDepots from './pages/admin/AdminDepots';
import AdminSuppliers from './pages/admin/AdminSuppliers';
import AdminOrders from './pages/admin/AdminOrders';
import AdminLogistics from './pages/admin/AdminLogistics';
import AdminTransactions from './pages/admin/AdminTransactions';
import AdminSubscriptions from './pages/admin/AdminSubscriptions';
import AdminComplaints from './pages/admin/AdminComplaints';
import AdminDriverVerifications from './pages/admin/AdminDriverVerifications';
import AdminRefills from './pages/admin/AdminRefills';

function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    // Lien d'ancre (ex. /#comment) : on descend jusqu'à la section, sinon retour en haut de page.
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const t = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo(0, 0);
      }, 80);
      return () => clearTimeout(t);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <div className="flex-1"><Outlet /></div>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ScrollTop />
      <SeasonalEffects />
      <Routes>
        {/* ===== Espace public & client ===== */}
        <Route path="/" element={<GazIntro />} />
        <Route element={<Layout />}>
          <Route path="/accueil" element={<RoleRoute redirectTo="/"><Home /></RoleRoute>} />
          <Route path="/recherche" element={<Search />} />
          <Route path="/depots" element={<Search defaultTab="depots" />} />
          <Route path="/depot/:id" element={<DepotDetail />} />
          <Route path="/produit/:id" element={<ProductDetail />} />
          <Route path="/photo" element={<PhotoSearch />} />
          <Route path="/recharge" element={<RoleRoute roles={["client"]} redirectTo="/connexion"><Refills /></RoleRoute>} />
          <Route path="/mes-recharges" element={<RoleRoute roles={["client"]} redirectTo="/connexion"><Refills /></RoleRoute>} />
          <Route path="/panier" element={<Cart />} />
          <Route path="/commande" element={<RoleRoute roles={['client']} redirectTo="/"><Checkout /></RoleRoute>} />
          <Route path="/suivi" element={<Track />} />
          <Route path="/suivi/:ref" element={<Track />} />
          <Route path="/connexion" element={<Login />} />
          <Route path="/inscription" element={<Signup />} />
          <Route path="/profil" element={<RoleRoute redirectTo="/"><Profile /></RoleRoute>} />
          <Route path="/conditions" element={<Info slug="conditions" />} />
          <Route path="/confidentialite" element={<Info slug="confidentialite" />} />
          <Route path="/assistance" element={<Info slug="assistance" />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* ===== Espace Chauffeur (mobile-first) ===== */}
        <Route path="/chauffeur" element={<RoleRoute roles={['chauffeur']} redirectTo="/"><DriverApp /></RoleRoute>} />
        <Route path="/chauffeur/verification" element={<RoleRoute roles={['chauffeur']} redirectTo="/"><DriverVerification /></RoleRoute>} />
        <Route path="/chauffeur/mission/:id" element={<RoleRoute roles={['chauffeur']} redirectTo="/"><DriverMission /></RoleRoute>} />

        {/* ===== Espace Dépôt ===== */}
        <Route path="/depot" element={<RoleRoute roles={['depot']} redirectTo="/"><DashboardShell /></RoleRoute>}>
          <Route index element={<DepotDashboard />} />
          <Route path="commandes" element={<DepotOrders />} />
          <Route path="recharges" element={<DepotRefills />} />
          <Route path="stocks" element={<DepotStock />} />
          <Route path="approvisionnements" element={<DepotSupplies />} />
          <Route path="statistiques" element={<DepotStats />} />
          <Route path="infos" element={<DepotInfo />} />
        </Route>

        {/* ===== Espace Fournisseur ===== */}
        <Route path="/fournisseur" element={<RoleRoute roles={['fournisseur']} redirectTo="/"><DashboardShell /></RoleRoute>}>
          <Route index element={<SupplierDashboard />} />
          <Route path="commandes" element={<SupplierOrders />} />
          <Route path="produits" element={<SupplierProducts />} />
          <Route path="flotte" element={<SupplierFleet />} />
          <Route path="planification" element={<SupplierPlanning />} />
          <Route path="historique" element={<SupplierHistory />} />
          <Route path="statistiques" element={<SupplierStats />} />
          <Route path="infos" element={<SupplierInfo />} />
        </Route>

        {/* ===== Espace Administrateur ===== */}
        <Route path="/admin" element={<RoleRoute roles={['admin']}><DashboardShell /></RoleRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="utilisateurs" element={<AdminUsers />} />
          <Route path="livreurs" element={<AdminDriverVerifications />} />
          <Route path="recharges" element={<AdminRefills />} />
          <Route path="depots" element={<AdminDepots />} />
          <Route path="fournisseurs" element={<AdminSuppliers />} />
          <Route path="produits" element={<AdminProducts />} />
          <Route path="commandes" element={<AdminOrders />} />
          <Route path="logistique" element={<AdminLogistics />} />
          <Route path="transactions" element={<AdminTransactions />} />
          <Route path="abonnements" element={<AdminSubscriptions />} />
          <Route path="reclamations" element={<AdminComplaints />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
