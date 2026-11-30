import {ArrowUpRight,ChevronRight,Play} from 'lucide-react';
import type {PlaybackStatus} from '../lib/media';
export default function PlaybackNotice({status,error,watchUrl,onNext,onPlay}:{status:PlaybackStatus;error:string;watchUrl?:string;onNext:()=>void;onPlay:()=>void}){
 if(status!=='error'&&status!=='blocked')return null;
 return <div className="s-playback-notice" role="status"><span className="s-status-dot"/><span title={error}>{status==='blocked'?'Press Play to start audio.':'This recording is unavailable from the music source.'}</span>{status==='blocked'?<button onClick={onPlay}><Play size={12}/> Play</button>:<><button onClick={onNext}>Next song <ChevronRight size={12}/></button>{watchUrl&&<a href={watchUrl} target="_blank" rel="noreferrer" title="Open original recording">Open source <ArrowUpRight size={12}/></a>}</>}</div>;
}
