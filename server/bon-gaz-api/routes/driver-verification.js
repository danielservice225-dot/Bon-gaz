import supabase, { cors, getAuth, bad } from './helpers.js';
const BUCKET = 'bon-gaz-private-documents';
const TYPES = ['image/jpeg','image/png','image/webp','application/pdf'];
export default async function handler(req,res) {
  if (cors(req,res)) return;
  try {
    const ctx = await getAuth(req);
    if (!ctx) return bad(res,'Authentification requise.',401);
    if (req.method === 'GET') {
      if (ctx.profile.role === 'admin' && req.query?.view === 'all') {
        const {data,error}=await supabase.from('driver_verifications').select('user_id,document_type,document_number,document_path,document_expires_on,transport_type,vehicle_registration,vehicle_model,status,review_note,submitted_at,reviewed_at,profiles(full_name,email,phone)').order('submitted_at',{ascending:false}).limit(300);
        if(error) throw error;
        const rows = await Promise.all((data||[]).map(async (item) => { const signed = await supabase.storage.from(BUCKET).createSignedUrl(item.document_path, 300); return { ...item, document_url: signed.data?.signedUrl || null, document_path: undefined }; }));
        return res.status(200).json(rows);
      }
      if (ctx.profile.role !== 'chauffeur') return bad(res,'Accès refusé.',403);
      const {data,error}=await supabase.from('driver_verifications').select('user_id,document_type,document_number,document_expires_on,transport_type,vehicle_registration,vehicle_model,status,review_note,submitted_at,reviewed_at').eq('user_id',ctx.user.id).maybeSingle();
      if(error) throw error;
      return res.status(200).json(data||null);
    }
    if (req.method === 'POST') {
      if (ctx.profile.role !== 'chauffeur') return bad(res,'Seuls les livreurs peuvent soumettre leurs documents.',403);
      const b=req.body||{};
      const { data: currentVerification } = await supabase.from('driver_verifications').select('status').eq('user_id',ctx.user.id).maybeSingle();
      if (currentVerification?.status === 'suspended') return bad(res,'Votre dossier est suspendu. Contactez l’administration BON GAZ.',403);
      const type=String(b.document_type||'');
      const number=String(b.document_number||'').trim();
      const expires=String(b.document_expires_on||'');
      const mime=String(b.content_type||'');
      const transport=String(b.transport_type||'');
      const registration=String(b.vehicle_registration||'').trim();
      const vehicleModel=String(b.vehicle_model||'').trim();
      if(String(ctx.profile.full_name||'').trim().length<3 || !/^\+?[0-9][0-9\s-]{7,15}$/.test(String(ctx.profile.phone||''))) return bad(res,'Complétez votre nom complet et un numéro de téléphone valide dans votre profil avant la vérification.');
      const raw=String(b.file_base64||'').replace(/^data:[^;]+;base64,/,'');
      if(!['cni','passport','residence_permit'].includes(type)||!['moto','tricycle','voiture','camionnette','camion'].includes(transport)||registration.length<3||registration.length>30||number.length<4||number.length>80||!/^(\d{4})-(\d{2})-(\d{2})$/.test(expires)||expires<=new Date().toISOString().slice(0,10)||!TYPES.includes(mime)||!raw||raw.length>4200000) return bad(res,'Informations ou document invalides (format JPEG, PNG, WebP ou PDF, 4 Mo maximum).');
      const path=ctx.user.id+'/'+Date.now()+'-'+cryptoRandom()+'.'+(mime==='application/pdf'?'pdf':mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg');
      const {error:uploadError}=await supabase.storage.from(BUCKET).upload(path,Buffer.from(raw,'base64'),{contentType:mime,upsert:false});
      if(uploadError) throw uploadError;
      const {data,error}=await supabase.from('driver_verifications').upsert({user_id:ctx.user.id,document_type:type,document_number:number,document_path:path,document_expires_on:expires,transport_type:transport,vehicle_registration:registration,vehicle_model:vehicleModel.slice(0,100)||null,status:'pending',review_note:null,reviewed_by:null,reviewed_at:null,submitted_at:new Date().toISOString(),updated_at:new Date().toISOString()}).select('user_id,document_type,document_number,document_expires_on,transport_type,vehicle_registration,vehicle_model,status,submitted_at').single();
      if(error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'PATCH') {
      if (ctx.profile.role !== 'admin') return bad(res,'Action réservée à l’administration.',403);
      const b=req.body||{};
      if(!b.user_id||!['approved','rejected','suspended'].includes(b.status)) return bad(res,'Décision invalide.');
      const {data:target}=await supabase.from('driver_verifications').select('document_expires_on').eq('user_id',b.user_id).maybeSingle();
      if(!target) return bad(res,'Dossier introuvable.',404);
      if(b.status==='approved' && target.document_expires_on < new Date().toISOString().slice(0,10)) return bad(res,'Impossible de valider une pièce expirée.',409);
      const {data,error}=await supabase.from('driver_verifications').update({status:b.status,review_note:String(b.review_note||'').slice(0,500)||null,reviewed_by:ctx.user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('user_id',b.user_id).select('user_id,status,review_note,reviewed_at').single();
      if(error) throw error;
      return res.status(200).json(data);
    }
    return bad(res,'Méthode non autorisée.',405);
  } catch(e) { console.error('driver-verification:',e); return bad(res,'Impossible de traiter le dossier d’identité.',500); }
}
function cryptoRandom(){return Math.random().toString(36).slice(2,12);}
