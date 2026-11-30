import supabase from './db-client.js';
import {cors} from './_lib/identity.js';
import {browseClient,musicSearch,songFromItem} from './_lib/innertube.js';
import {saveDiscovered} from './_lib/catalog-store.js';
const active=new Map();
function playlistFromItem(item){const remoteId=String(item.id||item.endpoint?.payload?.browseId||'');const name=String(item.title?.text||item.title||'').trim();if(!/^(?:VL)?(?:PL|RD|OL|UU)[\w-]{8,}$/.test(remoteId)||!name)return null;return {remote_id:remoteId,name,description:'YouTube Music · '+String(item.subtitle?.text||item.subtitle||item.author?.name||'Curated music discovery'),image:item.thumbnail?.[0]?.url||item.thumbnails?.[0]?.url||''};}
async function refreshFeed(language,known={}){
 const [stored,existing]=await Promise.all([supabase.from('lf_tracks').select('*').order('id').limit(1000),supabase.from('lf_playlists').select('*').eq('owner','editorial').order('id')]);if(stored.error||existing.error)throw stored.error||existing.error;
 const client=await browseClient();let candidates=[];
 try{if(language==='English'){const home=await client.music.getHomeFeed();candidates=(home.sections||[]).flatMap(section=>section.contents||[]).map(playlistFromItem).filter(Boolean);}else{const search=await client.music.search(language+' hits',{type:'playlist'});candidates=(search.playlists?.contents||search.contents?.flatMap(section=>section.contents||[])||[]).map(playlistFromItem).filter(Boolean);}}catch(error){console.warn('Music home:',error.message);}
 if(!candidates.length){try{const search=await client.music.search(language+' music playlists',{type:'playlist'});candidates=(search.playlists?.contents||search.contents?.flatMap(section=>section.contents||[])||[]).map(playlistFromItem).filter(Boolean);}catch(error){console.warn('Playlist discovery:',error.message);}}
 candidates=[...new Map(candidates.map(item=>[item.remote_id,item])).values()].slice(0,3);
 const remote=await Promise.all(candidates.map(async playlist=>{try{const page=await client.music.getPlaylist(playlist.remote_id);const songs=(page.items||page.contents||[]).map(songFromItem).filter(Boolean).slice(0,20);return songs.length?{...playlist,songs}:null;}catch(error){console.warn('Playlist items:',error.message);return null;}}));
 const lists=remote.filter(Boolean);let items=lists.flatMap(list=>list.songs);
 if(!items.length)items=await musicSearch(language+' hit songs');
 if(!items.length)throw new Error('No live feed items were returned');
 const tracks=await saveDiscovered([...new Map(items.map(item=>[item.video_id,item])).values()],language,stored.data||[]);
 const trackMap=new Map(tracks.map(track=>[track.source_url,track]));const playlists=[];
 const priorIds=new Map((known.playlists||[]).filter(item=>item.remote_id).map(item=>[item.remote_id,item.id]));
 for(const list of lists){const ids=list.songs.map(song=>trackMap.get(song.source_url)?.id).filter(Boolean);if(!ids.length)continue;const prior=(existing.data||[]).find(row=>row.id===priorIds.get(list.remote_id));const values={name:list.name,description:list.description,image:list.image,owner:'editorial',track_ids:ids};const operation=prior?supabase.from('lf_playlists').update(values).eq('id',prior.id):supabase.from('lf_playlists').insert(values);const {data,error}=await operation.select('*').single();if(error)throw error;playlists.push({...data,remote_id:list.remote_id});}
 const payload={tracks,playlists,track_ids:tracks.map(track=>track.id),provider:'YouTube Music',language,updated_at:new Date().toISOString()};
 const {error}=await supabase.from('lf_feed_cache').upsert({language,payload,fetched_at:payload.updated_at}).select('*');if(error)throw error;return payload;
}
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 const language=['English','Hindi','Telugu','Tamil'].includes(req.query.language)?req.query.language:'English';res.setHeader('Cache-Control','no-store');let previous=null;
 try{const cached=await supabase.from('lf_feed_cache').select('*').eq('language',language).maybeSingle();if(cached.error)throw cached.error;previous=cached.data;
 if(previous&&Date.now()-new Date(previous.fetched_at).getTime()<3600000&&req.query.refresh!=='1')return res.status(200).json({...previous.payload,cached:true});
 if(!active.has(language))active.set(language,refreshFeed(language,previous?.payload).finally(()=>active.delete(language)));
 return res.status(200).json(await active.get(language));
 }catch(error){console.warn('Feed:',error.message);if(previous)return res.status(200).json({...previous.payload,cached:true,stale:true});
 const [tracks,playlists]=await Promise.all([supabase.from('lf_tracks').select('*').eq('language',language).order('id').limit(60),supabase.from('lf_playlists').select('*').eq('owner','editorial').order('id').limit(6)]);
 if(!tracks.error&&tracks.data?.length)return res.status(200).json({tracks:tracks.data,playlists:playlists.data||[],track_ids:tracks.data.map(track=>track.id),provider:'Saved catalog',language,cached:true,stale:true});
 return res.status(503).json({error:'Discovery is temporarily unavailable. Your saved library has not changed.'});}
}
