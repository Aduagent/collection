import supabase from './db-client.js';
import {identity,cors} from './_lib/identity.js';
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();
 try{const owner=await identity(req);
 if(req.method==='GET'){let {data,error}=await supabase.from('lf_listeners').select('*').eq('owner',owner).maybeSingle();if(error)throw error;if(!data){const result=await supabase.from('lf_listeners').upsert({owner,likes:[],recent:[],settings:{quality:'Auto',crossfade:false}}).select('*').single();if(result.error)throw result.error;data=result.data;}return res.status(200).json(data);}
 if(req.method==='PUT'){const {likes,recent,settings}=req.body;const changes={owner};if(Array.isArray(likes))changes.likes=likes.slice(0,2000);if(Array.isArray(recent))changes.recent=recent.slice(0,100);if(settings&&typeof settings==='object')changes.settings=settings;const {data,error}=await supabase.from('lf_listeners').upsert(changes).select('*').single();if(error)throw error;return res.status(200).json(data);}
 return res.status(405).json({error:'Method not allowed'});
 }catch(e){return res.status(500).json({error:e.message});}
}
