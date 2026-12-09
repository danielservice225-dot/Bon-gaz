export type Role = 'client' | 'depot' | 'fournisseur' | 'chauffeur' | 'admin';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  city: string | null;
  supplier_id: number | null;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: number;
  brand: string;
  capacity_kg: number;
  color: string;
  image_url: string | null;
  description: string | null;
  supplier_id: number | null;
  created_by_depot_id?: number | null;
  is_demo: boolean;
  created_at: string;
}

export interface Depot {
  id: number;
  owner_id: string | null;
  owner_email: string | null;
  name: string;
  city: string;
  commune: string | null;
  quartier: string | null;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  location_source?: string | null;
  location_accuracy_m?: number | null;
  location_captured_at?: string | null;
  opening_hours: string | null;
  photo_url: string | null;
  description: string | null;
  rating: number | null;
  rating_count: number | null;
  is_verified: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Supplier {
  id: number;
  owner_id: string | null;
  owner_email: string | null;
  name: string;
  city: string;
  address: string | null;
  phone: string | null;
  contact_email: string | null;
  lat: number | null;
  lng: number | null;
  location_source?: string | null;
  location_accuracy_m?: number | null;
  location_captured_at?: string | null;
  is_verified: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Offer {
  id: number;
  depot_id: number;
  product_id: number;
  price: number;
  stock: number;
  delivery_available: boolean;
  updated_at: string;
  product?: Product;
  depot?: Depot;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  depot_product_id: number;
  quantity: number;
  unit_price: number;
  product?: Product | null;
  /** Clé d'embed PostgREST côté serveur */
  products?: Product | null;
}

export interface Order {
  id: number;
  ref: string;
  client_id: string;
  depot_id: number;
  status: string;
  delivery_type: 'domicile' | 'retrait';
  delivery_address: string | null;
  city: string;
  commune: string | null;
  quartier: string | null;
  dest_lat: number | null;
  dest_lng: number | null;
  dest_accuracy_m?: number | null;
  dest_location_source?: string | null;
  dest_location_captured_at?: string | null;
  delivery_fee: number;
  subtotal: number;
  total: number;
  payment_method: string;
  payment_status: string;
  note: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  depot?: Depot | null;
  /** Nom du dépôt renvoyé par la création de commande */
  depot_name?: string | null;
  client?: { full_name: string; phone: string | null; email: string } | null;
  delivery?: Delivery | null;
}

export interface DeliveryEvent { status: string; at: string; note?: string; }

export interface Delivery {
  id: number;
  ref: string;
  type: 'commande_client' | 'approvisionnement';
  order_id: number | null;
  supply_id: number | null;
  truck_id: number | null;
  driver_id: string | null;
  origin_name: string;
  origin_lat: number | null;
  origin_lng: number | null;
  dest_name: string;
  dest_lat: number | null;
  dest_lng: number | null;
  status: string;
  cargo: string | null;
  current_lat: number | null;
  current_lng: number | null;
  gps_last_at?: string | null;
  gps_accuracy_m?: number | null;
  eta_minutes: number | null;
  recipient_name: string | null;
  proof_url: string | null;
  events: DeliveryEvent[];
  created_at: string;
  updated_at: string;
  truck?: Truck | null;
  driver?: { full_name: string; phone: string | null } | null;
  order?: Order | null;
  supply?: Supply | null;
}

export interface GpsPoint {
  id: number;
  delivery_id: number;
  driver_id: string;
  lat: number;
  lng: number;
  speed: number | null;
  accuracy: number | null;
  recorded_at: string;
}

export interface Supply {
  id: number;
  ref: string;
  depot_id: number;
  supplier_id: number;
  product_id: number;
  quantity: number;
  unit_price: number | null;
  status: string;
  scheduled_date: string | null;
  truck_id: number | null;
  driver_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  product?: Product | null;
  depot?: Depot | null;
  supplier?: Supplier | null;
  /** Embeds PostgREST côté serveur (clé plurielle) */
  depots?: Depot | null;
  suppliers?: Supplier | null;
  delivery?: Delivery | null;
}

export interface Truck {
  id: number;
  supplier_id: number;
  plate: string;
  model: string | null;
  capacity_kg: number | null;
  status: string;
  driver_id: string | null;
  created_at: string;
}

export interface Transaction {
  id: number;
  order_id: number | null;
  supply_id: number | null;
  depot_id: number | null;
  supplier_id: number | null;
  type: string;
  method: string | null;
  amount: number;
  status: string;
  reference: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface Complaint {
  id: number;
  order_id: number | null;
  user_id: string;
  subject: string;
  message: string;
  status: string;
  response: string | null;
  created_at: string;
}

export interface Notif {
  id: number;
  title: string;
  body: string;
  type: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Plan { id: number; name: string; price: number; features: string[]; is_demo: boolean; }

export interface Subscription { id: number; owner_id: string; owner_email: string | null; plan: string; status: string; amount: number; started_at: string; ends_at: string | null; }
