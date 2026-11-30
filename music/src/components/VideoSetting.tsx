import {useState} from 'react';
import {Loader2} from 'lucide-react';
export default function VideoSetting({enabled,onChange}:{enabled:boolean;onChange:(enabled:boolean)=>Promise<void>}){
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const change=async()=>{if(saving)return;setSaving(true);setError('');try{await onChange(!enabled);}catch(error){setError((error as Error).message||'Could not save this preference.');}finally{setSaving(false);}};
 return <div className="s-setting"><div><strong>Video while listening</strong><p>Music starts only when you press Play. When this is enabled, an available video can follow your music; changing this setting never starts audio.</p>{error&&<p role="alert" className="s-form-error">{error}</p>}</div><button className={'s-toggle '+(enabled?'on':'')} role="switch" aria-checked={enabled} aria-label="Video while listening" disabled={saving} onClick={change}>{saving?<Loader2 size={11} className="s-spin"/>:<i/>}</button></div>;
}
