import {forwardRef,useEffect,useImperativeHandle,useRef} from 'react';
import type {VideoHandle} from './YouTubeVideo';
type Props={src:string;title:string;poster?:string;onReady:()=>void;onTime:(time:number)=>void;onDuration:(duration:number)=>void;onPlay:()=>void;onPause:()=>void;onEnded:()=>void;onBuffering:()=>void;onBlocked:()=>void;onError:()=>void};
export default forwardRef<VideoHandle,Props>(function NativeMedia(props,ref){
 const media=useRef<HTMLVideoElement>(null),callbacks=useRef(props);callbacks.current=props;
 useImperativeHandle(ref,()=>({seek:seconds=>{if(media.current)media.current.currentTime=Math.max(0,seconds);},pause:()=>media.current?.pause(),play:()=>{media.current?.play().catch(()=>callbacks.current.onBlocked());},setVolume:volume=>{if(media.current){media.current.volume=Math.max(0,Math.min(1,volume));media.current.muted=volume<=0;}}}),[]);
 useEffect(()=>{const timer=setInterval(()=>{if(media.current&&!media.current.paused)callbacks.current.onTime(media.current.currentTime);},150);return()=>clearInterval(timer);},[]);
 return <video ref={media} src={props.src} poster={props.poster} title={props.title} controls={false} playsInline preload="metadata" onLoadedMetadata={()=>{if(media.current){if(Number.isFinite(media.current.duration))props.onDuration(media.current.duration);props.onReady();}}} onTimeUpdate={()=>media.current&&props.onTime(media.current.currentTime)} onPlay={props.onPlay} onPause={props.onPause} onEnded={props.onEnded} onWaiting={props.onBuffering} onError={props.onError} style={{width:'100%',height:'100%',objectFit:'cover',display:'block',pointerEvents:'none'}}/>;
});
