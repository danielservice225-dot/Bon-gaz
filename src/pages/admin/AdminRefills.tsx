import { useEffect, useState } from 'react';
import { RefreshCw, Camera } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../contexts/ToastContext';
import { formatXOF, dateFr } from '../../lib/utils';

type RefillAudit = {
  id:number; ref:string; capacity_kg:number; cylinder_color:string; cylinder_brand:string|null;
  cylinder_photo_path:string|null; status:string; quoted_price:number|null; delivery_fee:number;
  pickup_mode:string|null; created_at:string; client?:{full_name:string;phone:string|null};
  depots?:{name:string;city:string};
};
export default function AdminRefills(){
 const {toast}=useToast();const [rows,setRows]=useState<RefillAudit[]>([]);
 const load=async()=>setRows(await api<RefillAudit[]>('/refills'));
 useEffect(()=>{load().catch(e=>toast((e as Error).message,'error'));},[]);
 return <div>
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="font-display text-2xl font-extrabold">Contrôle des recharges</h1><p className="mt-1 text-sm text-muted">Historique des demandes, photos de bouteilles, devis et livraisons.</p></div><button onClick={()=>load().catch(e=>toast((e as Error).message,'error'))} className="btn btn-ghost btn-sm"><RefreshCw size={14}/> Actualiser</button></div>
  <div className="mt-5 space-y-3">{rows.map(r=><article key={r.id} className="card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{r.ref} · {r.capacity_kg} kg</p><p className="text-sm text-muted">{r.client?.full_name||'Client'} {r.client?.phone?'· '+r.client.phone:''}</p><p className="text-sm text-muted">{r.depots?.name||'Dépôt'} · {r.depots?.city||''}</p></div><span className="badge badge-green">{r.status}</span></div><p className="mt-2 text-sm">{r.cylinder_brand||'Marque non précisée'} · {r.cylinder_color} · {dateFr(r.created_at)}</p>{r.cylinder_photo_path&&<a href={r.cylinder_photo_path} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-forest-700 underline"><Camera size={15}/> Voir la photo de la bouteille</a>}{r.quoted_price!=null&&<p className="mt-2 text-sm font-semibold">Recharge : {formatXOF(r.quoted_price)} · Livraison : {formatXOF(r.delivery_fee||0)} · Mode : {r.pickup_mode==='delivery'?'Livraison':'Retrait'}</p>}</article>)}{rows.length===0&&<div className="card p-5 text-sm text-muted">Aucune demande de recharge enregistrée.</div>}</div>
 </div>;
}
