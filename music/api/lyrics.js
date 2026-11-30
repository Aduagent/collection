import supabase from './db-client.js';
import {cors} from './_lib/identity.js';
import {loadTrack,cachedMedia,cacheMedia,cleanTitle,cleanArtist,similarity,jsonFetch} from './_lib/media.js';
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{
 const track=await loadTrack(req.query.id);if(!track)return res.status(404).json({error:'Song not found'});
 const cached=await cachedMedia(track.id);const age=Date.now()-new Date(cached?.lyrics_fetched_at||0).getTime();
 if(cached?.lyrics&&age<(cached.lyrics.status==='found'?7*86400000:6*3600000))return res.status(200).json(cached.lyrics);
 const title=cleanTitle(track.title),artist=cleanArtist(track.artist);
 let exact=await jsonFetch('https://lrclib.net/api/get?'+new URLSearchParams({track_name:title,artist_name:artist,duration:String(track.duration)}));
 let candidates=exact?[exact]:[];
 if(!candidates.length){const found=await jsonFetch('https://lrclib.net/api/search?'+new URLSearchParams({track_name:title,artist_name:artist}));candidates=Array.isArray(found)?found:[];}
 if(!candidates.length){const found=await jsonFetch('https://lrclib.net/api/search?'+new URLSearchParams({q:artist+' '+title}));candidates=Array.isArray(found)?found:[];}
 const ranked=candidates.filter(t=>(t.syncedLyrics||t.plainLyrics||t.instrumental)&&similarity(title,t.trackName)>=.55&&similarity(artist,t.artistName)>=.45).map(t=>({track:t,score:similarity(title,t.trackName)*5+similarity(artist,t.artistName)*4+(Math.abs(Number(t.duration)-track.duration)<=6?3:0)+(t.syncedLyrics?.length?1:0)})).sort((a,b)=>b.score-a.score);
 const best=ranked[0]?.track;
 const lyrics=best?{status:'found',synced:best.syncedLyrics||'',plain:best.plainLyrics||'',instrumental:!!best.instrumental,source:'LRCLIB',source_url:'https://lrclib.net',duration:Number(best.duration),track_name:best.trackName,artist_name:best.artistName}:{status:'not_found',synced:'',plain:'',instrumental:false,source:'LRCLIB',source_url:'https://lrclib.net'};
 await cacheMedia(track.id,{lyrics,lyrics_fetched_at:new Date().toISOString()});
 return res.status(200).json(lyrics);
 }catch(e){console.error('Lyrics:',e.message);return res.status(502).json({error:'Lyrics couldn’t be loaded right now. Your music can keep playing. Try again in a moment.'});}
}
