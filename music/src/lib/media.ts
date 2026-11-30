export type Track={id:number;title:string;artist:string;image:string;audio:string;duration:number;language:string;source_url:string};
export type Playlist={id:number;name:string;description:string;image:string;owner:string;track_ids:number[]};
export type Listener={likes:number[];recent:number[];settings:{quality:string;crossfade:boolean;ambient?:boolean;videoAutoPlay?:boolean}};
export type Modal='playlist'|'settings'|'add'|'about'|null;
export type LyricLine={time:number;text:string};
export type PlaybackStatus='idle'|'resolving'|'ready'|'playing'|'buffering'|'blocked'|'error';
export type FullVideo={status:'found';provider:'youtube';video_id:string;title:string;artist:string;thumbnail:string;watch_url:string;video_duration?:number;full_length:true;media_kind?:'audio'|'video';resolver_version:number;alternatives?:FullVideo[];stream_url?:string;stream_type?:string;extraction?:{status:'verified'|'unavailable';code:string;message:string}};
export const clock=(n:number)=>`${Math.floor((n||0)/60)}:${String(Math.floor((n||0)%60)).padStart(2,'0')}`;
export function parseLrc(text:string):LyricLine[]{
 const offset=Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000;
 const lines:LyricLine[]=[];
 for(const row of text.split(/\r?\n/)){
  const stamps=[...row.matchAll(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
  const words=row.replace(/\[[^\]]*\]/g,'').replace(/<\d{1,3}:\d{2}(?:\.\d{1,3})?>/g,'').trim();
  for(const stamp of stamps)lines.push({time:Math.max(0,Number(stamp[1])*60+Number(stamp[2])+Number('0.'+(stamp[3]||'0'))+offset),text:words||'♪'});
 }
 return lines.sort((a,b)=>a.time-b.time);
}
