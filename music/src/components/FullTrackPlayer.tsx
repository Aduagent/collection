import {forwardRef,useEffect,useLayoutEffect,useState} from 'react';
import type {CSSProperties} from 'react';
import {ArrowUpRight,AudioLines} from 'lucide-react';
import YouTubeVideo from './YouTubeVideo';
import NativeMedia from './NativeMedia';
import type {VideoHandle} from './YouTubeVideo';
import type {Track,FullVideo,PlaybackStatus} from '../lib/media';
type Props={track:Track|null;source:FullVideo|null;presentation:'mini'|'lyrics'|'video';status:PlaybackStatus;error:string;onReady:()=>void;onTime:(time:number)=>void;onDuration:(duration:number)=>void;onPlay:()=>void;onPause:()=>void;onEnded:()=>void;onError:(code:number)=>void;onBuffering:()=>void;onBlocked:()=>void;onRetry:()=>void;onOpen:()=>void;onBeforeFallback:()=>void};
export default forwardRef<VideoHandle,Props>(function FullTrackPlayer({track,source,presentation,status,error,onReady,onTime,onDuration,onPlay,onPause,onEnded,onError,onBuffering,onBlocked,onRetry,onOpen,onBeforeFallback},ref){
 const [placement,setPlacement]=useState<CSSProperties>({});
 const [nativeFailed,setNativeFailed]=useState(false);
 useEffect(()=>{setNativeFailed(false);},[source?.video_id,source?.stream_url]);
 useLayoutEffect(()=>{
  if(presentation!=='lyrics'){setPlacement({});return;}
  const slot=document.querySelector<HTMLElement>('[data-fulltrack-slot]');if(!slot)return;
  const measure=()=>{const r=slot.getBoundingClientRect();if(r.bottom<100||r.top>innerHeight-120){setPlacement({right:20,bottom:innerWidth<=480?150:100,width:Math.min(300,innerWidth-40),height:200});return;}setPlacement({left:r.left,top:r.top,width:r.width,height:r.height});};
  measure();const observer=new ResizeObserver(measure);observer.observe(slot);window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);
  let animation=0;const end=performance.now()+500;const settle=()=>{measure();if(performance.now()<end)animation=requestAnimationFrame(settle);};animation=requestAnimationFrame(settle);
  return()=>{observer.disconnect();cancelAnimationFrame(animation);window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true);};
 },[presentation,track?.id]);
 if(!track||status==='error'||status==='blocked')return null;
 const watchUrl=source?.watch_url||'https://www.youtube.com/results?search_query='+encodeURIComponent(track.artist+' '+track.title+' official');
 return <div className={`s-full-player s-full-player-${presentation}`} style={presentation==='lyrics'?placement:undefined} role="region" aria-label="Full-track YouTube player">
  <div className="s-full-player-picture">{source?.stream_url?.startsWith('/api/stream?')&&source.extraction?.status==='verified'&&!nativeFailed?<NativeMedia ref={ref} src={source.stream_url} poster={track.image} title={track.artist+' — '+track.title} onReady={onReady} onTime={onTime} onDuration={onDuration} onPlay={onPlay} onPause={onPause} onEnded={onEnded} onBuffering={onBuffering} onBlocked={onBlocked} onError={()=>{onBeforeFallback();setNativeFailed(true);}}/>:source?.video_id&&<YouTubeVideo ref={ref} id={source.video_id} title={track.artist+' — '+track.title} onReady={onReady} onTime={onTime} onDuration={onDuration} onPlay={onPlay} onPause={onPause} onEnded={onEnded} onError={onError} onBuffering={onBuffering} onBlocked={onBlocked}/>}</div>
  {status==='resolving'&&<div className="s-full-player-message"><span className="s-spinner"/><span>Finding the full artist release…</span></div>}
  {presentation!=='video'&&<div className="s-full-player-caption"><button onClick={onOpen}><AudioLines size={11}/><span>{status==='buffering'?'BUFFERING…':source?.stream_url&&!nativeFailed?'FULL TRACK · INNERTUBE':'FULL TRACK · YOUTUBE'}</span></button><a href={watchUrl} target="_blank" rel="noreferrer" aria-label="Open artist release on YouTube"><ArrowUpRight size={14}/></a></div>}
 </div>;
});
