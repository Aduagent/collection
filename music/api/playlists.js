import supabase from './db-client.js';
import {identity,cors} from './_lib/identity.js';
export default async function handler(req,res){
 if(cors(req,res))return res.status(204).end();
 try{const owner=await identity(req);
 if(req.method==='GET'){const {data,error}=await supabase.from('lf_playlists').select('*').or(`owner.eq.${owner},owner.eq.editorial`).order('id');if(error)throw error;return res.status(200).json(data);}
 if(req.method==='POST'){const name=String(req.body.name||'').trim();if(!name||name.length>80)return res.status(400).json({error:'Enter a playlist name (1–80 characters).'});const {data,error}=await supabase.from('lf_playlists').insert({name,owner,description:req.body.description||'Your music. Your way.',track_ids:[],image:''}).select('*').single();if(error)throw error;return res.status(201).json(data);}
 if(req.method==='PUT'){const {id,name,track_ids}=req.body;const changes={};if(typeof name==='string'&&name.trim())changes.name=name.trim().slice(0,80);if(Array.isArray(track_ids))changes.track_ids=track_ids;const {data,error}=await supabase.from('lf_playlists').update(changes).eq('id',id).eq('owner',owner).select('*').single();if(error)throw error;return res.status(200).json(data);}
 if(req.method==='DELETE'){const {error}=await supabase.from('lf_playlists').delete().eq('id',req.body.id).eq('owner',owner);if(error)throw error;return res.status(200).json({ok:true});}
 return res.status(405).json({error:'Method not allowed'});
 }catch(e){return res.status(500).json({error:e.message});}
}
