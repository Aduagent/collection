let browsePromise;let playerPromise;
export class SourceError extends Error{constructor(message,code='SOURCE_UNAVAILABLE'){super(message);this.code=code;}}
async function sdk(){return import('youtubei.js');}
const limitedFetch=(input,options={})=>fetch(input,{...options,signal:options.signal||AbortSignal.timeout(12000)});
export async function browseClient(){if(!browsePromise)browsePromise=sdk().then(({Innertube})=>Innertube.create({retrieve_player:false,generate_session_locally:true,lang:'en',location:'US',fetch:limitedFetch})).catch(error=>{browsePromise=undefined;throw error;});return browsePromise;}
export function songFromItem(item){
 if(!item||typeof item!=='object')return null;
 const id=item.id||item.video_id||item.endpoint?.payload?.videoId;
 if(!/^[\w-]{11}$/.test(id||''))return null;
 const title=String(item.title?.text||item.title||'').trim();
 const artists=(item.artists||item.authors||[]).map(artist=>artist.name||artist.text||'').filter(Boolean);
 const artist=artists.join(', ')||String(item.author?.name||item.author?.text||item.author||'').trim();
 const duration=Number(item.duration?.seconds||item.duration?.total_seconds||String(item.duration?.text||'').split(':').reduce((total,part)=>total*60+(Number(part)||0),0));
 if(!title||!artist||title==='[object Object]'||artist==='[object Object]'||duration<40)return null;
 return {video_id:id,title,artist,duration,image:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,source_url:`https://www.youtube.com/watch?v=${id}`};
}
export async function musicSearch(query,{type='song'}={}){
 const client=await browseClient();const response=await client.music.search(query,{type});
 const unique=new Map(),seen=new WeakSet();let visited=0;
 const visit=(node)=>{if(!node||typeof node!=='object'||seen.has(node)||++visited>1000)return;seen.add(node);const song=songFromItem(node);if(song){unique.set(song.video_id,{...song,media_kind:type==='video'?'video':'audio'});return;}if(Array.isArray(node)){node.forEach(visit);return;}for(const key of ['contents','items'])if(node[key])visit(node[key]);};
 visit(type==='video'?response.videos?.contents:response.songs?.contents);visit(response.contents);
 return [...unique.values()].slice(0,30);
}
async function playbackClient(){if(!playerPromise)playerPromise=sdk().then(({Innertube})=>Innertube.create({retrieve_player:false,generate_session_locally:true,lang:'en',location:'US',fetch:limitedFetch})).catch(error=>{playerPromise=undefined;throw error;});return playerPromise;}
function allowedUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&(url.hostname==='googlevideo.com'||url.hostname.endsWith('.googlevideo.com'));}catch{return false;}}
function refusal(error){const text=String(error?.message||error);if(/bot|sign.?in|login.required|verification|confirm/i.test(text))return new SourceError('YouTube requires verification for this server. No unrestricted stream was returned.','SOURCE_VERIFICATION_REQUIRED');if(/premium|age.?restrict|private|unavailable|region/i.test(text))return new SourceError('The rights holder or YouTube restricts this recording.','SOURCE_RESTRICTED');return new SourceError('The extractor could not obtain a playable full recording.','SOURCE_UNAVAILABLE');}
const streams=new Map(),failures=new Map();
export async function extractFullStream(videoId,{refresh=false}={}){
 if(!/^[\w-]{11}$/.test(videoId||''))throw new SourceError('Invalid recording identifier.','INVALID_TRACK');
 const cached=streams.get(videoId);if(!refresh&&cached&&cached.expires>Date.now())return cached;
 const failed=failures.get(videoId);if(!refresh&&failed&&failed.expires>Date.now())throw failed.error;
 try{
  // Match Mochy's native client strategy through the maintained JavaScript SDK.
  // Do not rotate identities, forge verification tokens, or retry login-only content.
  const client=await playbackClient();const info=await client.getBasicInfo(videoId,{client:'VISIONOS'});
  const status=info.playability_status?.status;if(status&&status!=='OK')throw new SourceError(info.playability_status.reason||status,'SOURCE_RESTRICTED');
  const formats=info.streaming_data?.formats||[];
  const muxed=formats.filter(item=>item.has_audio&&item.has_video&&String(item.mime_type||'').includes('mp4')&&!item.is_drc).sort((a,b)=>(b.bitrate||0)-(a.bitrate||0));
  const audio=(info.streaming_data?.adaptive_formats||[]).filter(item=>item.has_audio&&!item.has_video&&String(item.mime_type||'').includes('audio/mp4')&&!item.is_drc).sort((a,b)=>(a.itag===140?-1:0)-(b.itag===140?-1:0)||(b.bitrate||0)-(a.bitrate||0));
  const format=muxed[0]||audio[0];
  if(!format)throw new SourceError('No browser-compatible, unencrypted full stream is available.','SOURCE_UNAVAILABLE');
  const url=format.url||await format.decipher(client.session.player);if(!allowedUrl(url))throw new SourceError('The source returned an invalid media host.','SOURCE_UNAVAILABLE');
  const {Constants}=await sdk();const headers={'User-Agent':Constants.CLIENTS.VISIONOS.USER_AGENT,'Accept':'*/*','Origin':'https://www.youtube.com','Referer':'https://www.youtube.com/'};
  const first=await fetch(url,{headers:{...headers,Range:'bytes=0-1023'},signal:AbortSignal.timeout(10000)});
  const range=first.headers.get('content-range')||'';const total=Number(range.split('/')[1]||format.content_length||0);const mime=first.headers.get('content-type')||format.mime_type||'video/mp4';
  if(first.status!==206||!/(?:audio|video)\//.test(mime)||total<1024){await first.body?.cancel();throw new SourceError('The media source refused the stream URL.','STREAM_BYTES_REJECTED');}await first.body?.cancel();
  // Some apparently valid URLs stop after an initial byte window. Probe the middle and final bytes, not just the first segment.
  for(const offset of [Math.floor(total/2),Math.max(0,total-1024)]){
   const part=await fetch(url,{headers:{...headers,Range:`bytes=${offset}-${Math.min(offset+1023,total-1)}`},signal:AbortSignal.timeout(10000)});
   if(part.status!==206||!part.headers.get('content-range')?.startsWith(`bytes ${offset}-`)){await part.body?.cancel();throw new SourceError('The source did not serve the complete recording.','INCOMPLETE_STREAM');}await part.body?.cancel();
  }
  const result={url,headers,mime,total,duration:Number(info.basic_info?.duration||0),expires:Date.now()+120000,client:'InnerTube · verified media bytes'};
  if(streams.size>60)streams.delete(streams.keys().next().value);streams.set(videoId,result);return result;
 }catch(error){const issue=error instanceof SourceError&&error.code!=='SOURCE_RESTRICTED'?error:refusal(error);if(failures.size>60)failures.delete(failures.keys().next().value);failures.set(videoId,{error:issue,expires:Date.now()+180000});throw issue;}
}
