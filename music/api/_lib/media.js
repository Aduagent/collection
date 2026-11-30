import supabase from '../db-client.js';
export async function loadTrack(value){const id=Number(value);if(!Number.isSafeInteger(id)||id<1)return null;const {data,error}=await supabase.from('lf_tracks').select('*').eq('id',id).maybeSingle();if(error)throw error;return data;}
export async function cachedMedia(id){const {data,error}=await supabase.from('lf_media').select('*').eq('track_id',id).maybeSingle();if(error)throw error;return data;}
export async function cacheMedia(id,patch){const {data,error}=await supabase.from('lf_media').upsert({track_id:id,...patch}).select('*').single();if(error)throw error;return data;}
export const normalize=(s='')=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
export const cleanTitle=(s='')=>s.replace(/\s*[([](?:feat\.?|ft\.?|official|remaster|radio edit|explicit|clean)[^\])]*[\])]/gi,'').replace(/\s*[-|]\s*(official|lyrics|audio|video).*$/i,'').trim();
export const cleanArtist=(s='')=>s.split(/\s+(?:&|and|feat\.?|ft\.?|featuring|with|x)\s+|,\s*/i)[0].trim();
export function similarity(a,b){a=normalize(a);b=normalize(b);if(a===b)return 1;if(!a||!b)return 0;const aa=new Set(a.split(' ')),bb=new Set(b.split(' '));return [...aa].filter(w=>bb.has(w)).length/Math.max(aa.size,bb.size);}
export async function jsonFetch(url){const response=await fetch(url,{headers:{'User-Agent':'ListenFree/2.0 (music discovery; LRCLIB client)','Accept':'application/json'},signal:AbortSignal.timeout(10000)});if(response.status===404)return null;if(!response.ok)throw new Error('The music source is temporarily unavailable. Please try again.');return response.json();}
