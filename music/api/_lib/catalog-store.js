import supabase from '../db-client.js';
import {normalize,cleanTitle,cleanArtist} from './media.js';
const signature=(title,artist)=>normalize(cleanTitle(title))+'|'+normalize(cleanArtist(artist));
export async function saveDiscovered(items,language,cached){
 const byUrl=new Map(cached.map(track=>[track.source_url,track])),bySong=new Map(cached.map(track=>[signature(track.title,track.artist),track]));
 const result=new Map(),inserts=[],updates=[];
 for(const item of items){
  if(!item.source_url||!item.title||!item.artist||!Number.isFinite(item.duration)||item.duration<1)continue;
  const existing=byUrl.get(item.source_url)||bySong.get(signature(item.title,item.artist));
  const row={title:item.title,artist:item.artist,image:item.image,audio:'',duration:Math.round(item.duration),source_url:item.source_url,language:existing?.language||language};
  if(existing){if(existing.source_url!==item.source_url||existing.image!==item.image||existing.duration!==row.duration)updates.push({id:existing.id,row});result.set(item.source_url,{...existing,...row});}
  else if(!inserts.some(track=>track.source_url===item.source_url))inserts.push(row);
 }
 await Promise.all(updates.map(async({id,row})=>{const {error}=await supabase.from('lf_tracks').update(row).eq('id',id).select('*');if(error)throw error;}));
 if(inserts.length){const {data,error}=await supabase.from('lf_tracks').insert(inserts).select('*');if(error)throw error;for(const row of data)result.set(row.source_url,row);}
 return items.map(item=>result.get(item.source_url)).filter(Boolean).filter((item,index,all)=>all.findIndex(other=>other.id===item.id)===index);
}
