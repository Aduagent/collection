import supabase from './db-client.js';
import {cors} from './_lib/identity.js';
import {musicSearch} from './_lib/innertube.js';
import {normalize} from './_lib/media.js';
import {saveDiscovered} from './_lib/catalog-store.js';
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();
 try{
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 const language=['English','Telugu','Hindi','Tamil'].includes(req.query.language)?req.query.language:'English';
 const query=String(req.query.q||'').trim().slice(0,120);
 const stored=await supabase.from('lf_tracks').select('*').order('id').limit(1000);if(stored.error)throw stored.error;
 const cached=stored.data||[];const words=normalize(query).split(' ').filter(Boolean);
 const matches=cached.filter(track=>words.every(word=>normalize(track.title+' '+track.artist).includes(word)));
 const inLanguage=cached.filter(track=>track.language===language);
 res.setHeader('X-Catalog-Provider','YouTube Music / InnerTube');res.setHeader('Cache-Control','no-store');
 if(req.query.cached==='1')return res.status(200).json(req.query.all==='1'?cached:inLanguage);
 if(query.length>=2||!inLanguage.length){
  try{
   const discovered=await musicSearch(query.length>=2?query:language+' hit songs');
   if(discovered.length){const saved=await saveDiscovered(discovered,language,cached);if(query.length>=2)return res.status(200).json(saved);const refreshed=await supabase.from('lf_tracks').select('*').order('id').limit(1000);if(refreshed.error)throw refreshed.error;return res.status(200).json(req.query.all==='1'?refreshed.data:refreshed.data.filter(track=>track.language===language));}
   if(query.length>=2)return res.status(200).json(matches.slice(0,30));
  }catch(error){
   const fallback=query.length>=2?matches:req.query.all==='1'?cached:inLanguage;
   if(fallback.length){res.setHeader('X-ListenFree-Notice','Live discovery is temporarily unavailable. Your saved catalog is still available.');return res.status(200).json(fallback);}
   return res.status(503).json({error:'YouTube Music discovery is unavailable right now. Please retry shortly.',code:'DISCOVERY_UNAVAILABLE'});
  }
 }
 return res.status(200).json(query.length>=2?matches.slice(0,30):req.query.all==='1'?cached:inLanguage);
 }catch(e){console.error('Catalog:',e.message);return res.status(503).json({error:'The saved music catalog could not be loaded. Please retry shortly.',code:'CATALOG_DATABASE_UNAVAILABLE'});}
}
