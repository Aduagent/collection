import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
type YTPlayer={destroy:()=>void;getCurrentTime:()=>number;getDuration:()=>number;seekTo:(time:number,allowSeekAhead:boolean)=>void;pauseVideo:()=>void;playVideo:()=>void;setVolume:(volume:number)=>void;unMute:()=>void;mute:()=>void};
type PlayerConstructor=new(element:HTMLElement,options:Record<string,unknown>)=>YTPlayer;
declare global{interface Window{YT?:{Player:PlayerConstructor};onYouTubeIframeAPIReady?:()=>void}}
let apiPromise:Promise<void>|undefined;
function ready(){if(window.YT?.Player)return Promise.resolve();if(!apiPromise)apiPromise=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{apiPromise=undefined;reject(new Error('YouTube is taking too long to respond'));},12000);const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);previous?.();resolve();};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{clearTimeout(timeout);apiPromise=undefined;reject(new Error('YouTube could not be reached'));};document.head.appendChild(script);});return apiPromise;}
export type VideoHandle={seek:(seconds:number)=>void;pause:()=>void;play:()=>void;setVolume:(volume:number)=>void};
type Props={id:string;title:string;onTime:(time:number)=>void;onPlay:()=>void;onError:(code:number)=>void;onReady:()=>void;onDuration:(duration:number)=>void;onPause:()=>void;onEnded:()=>void;onBuffering:()=>void;onBlocked:()=>void};
export default forwardRef<VideoHandle,Props>(function YouTubeVideo(props,ref){
 const {id,title}=props;
 const container=useRef<HTMLDivElement>(null),player=useRef<YTPlayer|null>(null),callbacks=useRef(props);
 const [loaded,setLoaded]=useState(false);callbacks.current=props;
 useImperativeHandle(ref,()=>({seek:(seconds)=>player.current?.seekTo(Math.max(0,seconds),true),pause:()=>player.current?.pauseVideo(),play:()=>player.current?.playVideo(),setVolume:(volume)=>{player.current?.setVolume(Math.max(0,Math.min(100,volume*100)));if(volume<=0)player.current?.mute();else player.current?.unMute();}}),[]);
 useEffect(()=>{
  let disposed=false;let timer:ReturnType<typeof setInterval>|undefined;let startup:ReturnType<typeof setTimeout>|undefined;
  setLoaded(false);const host=container.current;
  const fail=(code:number)=>{if(!disposed){if(startup)clearTimeout(startup);callbacks.current.onError(code);}};
  ready().then(()=>{
   if(disposed||!host||!window.YT)return;
   const frame=document.createElement('iframe');frame.id='listenfree-player-'+id;frame.title=title;frame.tabIndex=-1;
   frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;
   frame.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?'+new URLSearchParams({enablejsapi:'1',autoplay:'0',controls:'0',disablekb:'1',fs:'0',playsinline:'1',rel:'0',iv_load_policy:'3',origin:window.location.origin,widget_referrer:window.location.href});
   host.replaceChildren(frame);
   player.current=new window.YT.Player(frame,{events:{
    onReady:()=>{if(disposed)return;if(startup)clearTimeout(startup);setLoaded(true);callbacks.current.onReady();timer=setInterval(()=>{if(disposed||!player.current)return;const now=player.current.getCurrentTime(),duration=player.current.getDuration();if(Number.isFinite(now))callbacks.current.onTime(now);if(Number.isFinite(duration)&&duration>0)callbacks.current.onDuration(duration);},150);},
    onStateChange:(event:{data:number})=>{if(disposed)return;if(event.data===1)callbacks.current.onPlay();else if(event.data===2)callbacks.current.onPause();else if(event.data===0)callbacks.current.onEnded();else if(event.data===3)callbacks.current.onBuffering();},
    onAutoplayBlocked:()=>{if(!disposed)callbacks.current.onBlocked();},
    onError:(event:{data:number})=>fail(event.data),
   }});
   startup=setTimeout(()=>fail(-1),18000);
  }).catch(()=>fail(-2));
  return()=>{disposed=true;if(timer)clearInterval(timer);if(startup)clearTimeout(startup);try{player.current?.destroy();}catch{}player.current=null;host?.replaceChildren();};
 },[id]);
 return <div className="s-youtube" aria-label={title}><div className="s-youtube-mount" ref={container}/>{!loaded&&<div className="s-video-loading"><span className="s-spinner"/>Connecting to the full artist release…</div>}</div>;
});
