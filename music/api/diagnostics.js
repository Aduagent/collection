import supabase from './db-client.js';
import {cors} from './_lib/identity.js';
import {loadTrack,cachedMedia} from './_lib/media.js';
import {extractFullStream} from './_lib/innertube.js';
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 res.setHeader('Cache-Control','no-store');
 try{const [catalog,cache]=await Promise.all([supabase.from('lf_tracks').select('id',{count:'exact',head:true}),supabase.from('lf_media').select('track_id',{count:'exact',head:true})]);if(catalog.error||cache.error)throw catalog.error||cache.error;
 let probe={status:'not_requested'};
 if(req.query.probe==='1'){
  const track=await loadTrack(req.query.id||1);const media=track?await cachedMedia(track.id):null;const videoId=track?.source_url?.match(/[?&]v=([\w-]{11})/)?.[1]||media?.video?.video_id;
  if(!videoId)probe={status:'not_resolved',message:'Select a recording before probing its media source.'};
  else try{const stream=await extractFullStream(videoId);probe={status:'verified',mediaType:stream.mime,totalBytes:stream.total,duration:stream.duration};}catch(error){probe={status:'blocked',code:error.code||'SOURCE_UNAVAILABLE',message:error.message};}
 }
 return res.status(200).json({database:{status:'ok',tracks:catalog.count||0,cachedSources:cache.count||0},discovery:{provider:'YouTube Music / InnerTube',appleRequests:false},playback:{provider:'YouTube',client:'InnerTube VISIONOS',directStream:'Only selected after start and middle byte-range checks pass',probe,restriction:'Verification, geographic, age, and rights-holder restrictions are not bypassed'},checkedAt:new Date().toISOString()});
 }catch(error){return res.status(503).json({database:{status:'unavailable'},error:'The catalog database could not be reached. Please retry shortly.'});}
}
