import supabase from './db-client.js';
import {cors} from './_lib/identity.js';
import {loadTrack,cachedMedia,cacheMedia,cleanTitle,cleanArtist,similarity,normalize} from './_lib/media.js';
import {musicSearch,extractFullStream} from './_lib/innertube.js';
const version=6;
export function recordingId(value){try{const url=new URL(value);if(!/^(?:www\.|music\.|m\.)?youtube\.com$/.test(url.hostname)&&url.hostname!=='youtu.be')return null;const id=url.hostname==='youtu.be'?url.pathname.slice(1).split('/')[0]:url.searchParams.get('v')||url.pathname.match(/\/(?:embed|shorts)\/([\w-]{11})/)?.[1];return /^[\w-]{11}$/.test(id||'')?id:null;}catch{return null;}}
function recording(item){return {status:'found',provider:'youtube',video_id:item.video_id,title:item.title,artist:item.artist,thumbnail:item.image||`https://i.ytimg.com/vi/${item.video_id}/hqdefault.jpg`,watch_url:`https://www.youtube.com/watch?v=${item.video_id}`,video_duration:item.duration,full_length:true,media_kind:item.media_kind||'audio',resolver_version:version};}
export async function resolveRecording(track,previous,mode='audio'){
 const known=recordingId(track.source_url);
 if(known&&mode==='audio'){const main=recording({video_id:known,title:track.title,artist:track.artist,image:track.image,duration:track.duration});const alternatives=[previous,...(previous?.alternatives||[])].filter(item=>item?.video_id&&item.video_id!==known).map(item=>({...item,resolver_version:version}));return {...main,alternatives};}
 try{
  const found=await musicSearch(cleanArtist(track.artist)+' '+cleanTitle(track.title)+(mode==='video'?' official video':''),{type:mode==='video'?'video':'song'});
  const artistMatch=(artist)=>{const a=normalize(cleanArtist(artist)).replaceAll(' ',''),b=normalize(cleanArtist(track.artist)).replaceAll(' ','');return a.includes(b)||b.includes(a)?1:similarity(cleanArtist(artist),cleanArtist(track.artist));};
  const score=row=>row.title*5+row.artist*5-Math.min(3,Math.abs(row.item.duration-track.duration)/30)+(mode==='video'&&/official.*video/i.test(row.item.title)?2:0)-(mode==='video'&&/\b(?:lyrics|visualizer|karaoke|cover|audio)\b/i.test(row.item.title)?3:0);
  const ranked=found.map(item=>({item,title:similarity(cleanTitle(item.title),cleanTitle(track.title)),artist:artistMatch(item.artist)})).filter(row=>row.title>=.5&&row.artist>=.45).sort((a,b)=>score(b)-score(a));
  const matches=ranked.map(row=>row.item);
  if(matches.length){const sources=matches.map(recording);const extras=[previous,...(previous?.alternatives||[])].filter(item=>item?.video_id&&!sources.some(source=>source.video_id===item.video_id)).map(item=>({...item,resolver_version:version}));return {...sources[0],alternatives:[...sources.slice(1),...extras].slice(0,4)};}
 }catch(error){console.warn('YouTube Music lookup:',error.message);}
 if(mode==='video')return resolveRecording(track,previous,'audio');
 if(previous?.provider==='youtube'&&/^[\w-]{11}$/.test(previous.video_id||''))return {...previous,resolver_version:version,media_kind:previous.media_kind||'audio'};
 const video=await findYouTube(track);return video?{...video,resolver_version:version,media_kind:'video',alternatives:(video.alternatives||[]).map(item=>({...item,resolver_version:version,media_kind:'video'}))}:null;
}
async function addExtraction(source,track,req){
 if(req.query.extract!=='1'||source?.status!=='found')return source;
 try{const media=await extractFullStream(source.video_id,{refresh:req.query.refresh==='1'});return {...source,stream_url:`/api/stream?id=${track.id}&video=${source.video_id}`,stream_type:media.mime,extraction:{status:'verified',code:'VERIFIED_MEDIA_BYTES',message:'The start and middle of the full recording served media bytes.'}};}
 catch(error){return {...source,extraction:{status:'unavailable',code:error.code||'SOURCE_UNAVAILABLE',message:error.message}};}
}
function renderers(node,found=[]){
 if(!node||typeof node!=='object')return found;
 if(node.videoRenderer)found.push(node.videoRenderer);
 if(node.compactVideoRenderer)found.push(node.compactVideoRenderer);
 const modern=node.lockupViewModel;
 if(modern&&/^[\w-]{11}$/.test(modern.contentId||'')){
  const metadata=modern.metadata?.lockupMetadataViewModel;
  const byline=metadata?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.map(part=>part.text?.content||'').join(' ')||'';
  const duration=JSON.stringify(modern.contentImage||{}).match(/"text":"((?:\d+:)?\d+:\d{2})"/)?.[1]||'';
  found.push({videoId:modern.contentId,title:{simpleText:metadata?.title?.content||''},ownerText:{simpleText:byline},lengthText:{simpleText:duration}});
 }
 for(const [key,value] of Object.entries(node)){if(['videoRenderer','compactVideoRenderer','lockupViewModel'].includes(key))continue;if(Array.isArray(value))value.forEach(item=>renderers(item,found));else if(value&&typeof value==='object')renderers(value,found);}
 return found;
}
export async function findYouTube(track){
 const artist=cleanArtist(track.artist),title=cleanTitle(track.title);
 const deadline=Date.now()+19000;
 for(const query of [artist+' '+title+' official music video',artist+' '+title+' official']){
 let response;try{response=await fetch('https://www.youtube.com/results?search_query='+encodeURIComponent(query),{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'en-US,en;q=0.9'},signal:AbortSignal.timeout(Math.max(1000,Math.min(10000,deadline-Date.now())))});}catch{continue;}
 if(!response.ok)continue;
 const html=await response.text();const match=html.match(/(?:var\s+)?ytInitialData\s*=\s*({[\s\S]*?});\s*<\/script>/);if(!match)continue;
 const candidates=renderers(JSON.parse(match[1])).map(r=>{
  const name=r.title?.simpleText||r.title?.runs?.map(x=>x.text).join('')||'';
  const byline=r.ownerText||r.shortBylineText||r.longBylineText;
  const author=byline?.simpleText||byline?.runs?.map(x=>x.text).join('')||'';
  const normalized=name.toLowerCase();
  const songName=cleanTitle(name.replace(new RegExp(artist.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'ig'),'')).replace(/\b(?:feat|ft)\.?\s+.*$/i,'');
  const channel=author.replace(/\b(?:official|topic)\b|vevo/gi,'').trim();
  const compact=(text)=>text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const artistScore=compact(channel).includes(compact(artist))?1:similarity(artist,channel);
  const titleScore=normalize(songName).includes(normalize(title))?1:similarity(title,songName);
  const videoDuration=String(r.lengthText?.simpleText||'').split(':').reduce((total,part)=>total*60+(Number(part)||0),0);
  const wrongVersion=/cover|reaction|karaoke|extended|trailer|live\b|teaser|shorts|sped up|slowed|8d audio/.test(normalized);
  const score=titleScore*6+artistScore*6+(/official.*video/.test(normalized)?5:/official.*audio/.test(normalized)?2:0)-Math.min(4,Math.abs((videoDuration||track.duration)-track.duration)/10)-(wrongVersion?12:0);
  return {id:r.videoId,title:name,artist:author,score,artistScore,titleScore,videoDuration,wrongVersion};
 }).filter(r=>/^[\w-]{11}$/.test(r.id)&&r.artistScore>=.45&&r.titleScore>=.55&&!r.wrongVersion&&(!r.videoDuration||r.videoDuration>=Math.max(45,track.duration*.65)&&r.videoDuration<=track.duration*1.7+30)).sort((a,b)=>b.score-a.score);
 const unique=[...new Map(candidates.map(r=>[r.id,r])).values()].slice(0,4);
 const sources=unique.map(item=>({status:'found',provider:'youtube',video_id:item.id,title:item.title,artist:item.artist,thumbnail:`https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,watch_url:`https://www.youtube.com/watch?v=${item.id}`,video_duration:item.videoDuration||track.duration,full_length:true,resolver_version:4}));
 if(sources.length)return {...sources[0],alternatives:sources.slice(1)};
 }
 return null;
}
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{const track=await loadTrack(req.query.id);if(!track)return res.status(404).json({error:'Song not found'});const cached=await cachedMedia(track.id);const age=Date.now()-new Date(cached?.video_fetched_at||0).getTime();
 const mode=req.query.mode==='video'?'video':'audio';
 if(req.query.refresh!=='1'&&cached?.video?.resolver_version===version&&cached.video?.mode===mode&&cached.video?.provider==='youtube'&&age<7*86400000)return res.status(200).json(await addExtraction(cached.video,track,req));
 if(req.query.refresh!=='1'&&cached?.video?.resolver_version===version&&cached.video?.mode===mode&&cached.video?.status==='not_found'&&!recordingId(track.source_url)&&age<30000)return res.status(200).json(cached.video);
 const youtube=await resolveRecording(track,cached?.video,mode);
 const video=youtube?{...youtube,mode}:{status:'not_found',resolver_version:version,mode,message:'This recording could not be resolved right now. Try another song or refresh the source.',code:'RECORDING_NOT_RESOLVED'};
 await cacheMedia(track.id,{video,video_fetched_at:new Date().toISOString()});return res.status(200).json(await addExtraction(video,track,req));
 }catch(e){console.error('Full-track source:',e.message);return res.status(502).json({error:'The full-track source could not be loaded. Please retry. Preview clips are not used as a fallback.'});}
}
