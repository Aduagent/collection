import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Sparkles,ArrowUpRight} from 'lucide-react';
import AduLogo from './AduLogo';
import type {SwarmController,SwarmOptions} from '../lib/flock-core';
import '../experience-motion.css';

const SESSION_KEY='adu-opening-v5';
const REPLAY_EVENT='adu:replay-opening';
type FlockEngine=typeof import('../lib/flock-core');
type Stage='logo'|'docking'|'settling';
const theme={ink:'#c5a6e0',paper:'#17111e',accent:'#c5a6e0'};
const tagFont='500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function firstVisit(){try{return !sessionStorage.getItem(SESSION_KEY)&&!reducedMotion();}catch{return !reducedMotion();}}
function rememberVisit(){try{sessionStorage.setItem(SESSION_KEY,'seen');}catch{}}
function visibleHome(){return Array.from(document.querySelectorAll<HTMLButtonElement>('[aria-label="adu home"]')).find(element=>element.getBoundingClientRect().width>0);}

export function MotionReplayButton(){
 const [reduced,setReduced]=useState(reducedMotion);
 useEffect(()=>{const preference=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(preference.matches);preference.addEventListener('change',change);return()=>preference.removeEventListener('change',change);},[]);
 if(reduced)return null;
 return <button type="button" className="s-icon s-motion-replay" aria-label="Replay opening animation" title="Replay adu's build animation" onClick={()=>window.dispatchEvent(new Event(REPLAY_EVENT))}><Sparkles size={18}/></button>;
}

export default function ExperienceMotion(){
 const [opening,setOpening]=useState(firstVisit),[cycle,setCycle]=useState(0),[stage,setStage]=useState<Stage>('logo'),[assemble,setAssemble]=useState(false),[scrollReady,setScrollReady]=useState(false);
 const skipRef=useRef<HTMLButtonElement>(null),brandRef=useRef<HTMLDivElement>(null),cleanupRef=useRef<()=>void>(()=>{}),engineRef=useRef<FlockEngine|null>(null);
 const finish=useCallback(()=>{cleanupRef.current();rememberVisit();setOpening(false);},[]);
 useEffect(()=>{
  const replay=()=>{if(reducedMotion())return;cleanupRef.current();setAssemble(false);setScrollReady(false);setStage('logo');setCycle(value=>value+1);setOpening(true);};
  const preference=matchMedia('(prefers-reduced-motion: reduce)');const changed=()=>{if(preference.matches){finish();setAssemble(false);setScrollReady(false);}};
  window.addEventListener(REPLAY_EVENT,replay);preference.addEventListener('change',changed);
  return()=>{window.removeEventListener(REPLAY_EVENT,replay);preference.removeEventListener('change',changed);cleanupRef.current();};
 },[finish]);
 useLayoutEffect(()=>{
  if(!opening)return;
  if(reducedMotion()){setOpening(false);return;}
  const surface=document.querySelector<HTMLElement>('.studio'),brand=brandRef.current;
  if(!surface||!brand){setOpening(false);return;}
  rememberVisit();setStage('logo');
  let cancelled=false,keyboardUsed=false;
  const timers=new Set<ReturnType<typeof setTimeout>>(),animations=new Set<Animation>(),controllers=new Set<SwarmController>();
  const originalZ=surface.style.zIndex,originalInert=surface.inert,originalOverflow=document.body.style.overflow,originalGutter=document.documentElement.style.scrollbarGutter;
  const originalScroll={x:scrollX,y:scrollY},previousFocus=document.activeElement as HTMLElement|null;
  if(innerWidth-document.documentElement.clientWidth>0)document.documentElement.style.scrollbarGutter='stable';
  surface.style.zIndex='215';surface.inert=true;document.body.style.overflow='hidden';
  document.documentElement.dataset.aduIntro='true';document.documentElement.dataset.aduStage='logo';
  window.scrollTo({left:0,top:0,behavior:'instant'});skipRef.current?.focus({preventScroll:true});
  const later=(callback:()=>void,ms:number)=>{const timer=setTimeout(()=>{timers.delete(timer);if(!cancelled)callback();},ms);timers.add(timer);return timer;};
  const wait=(ms:number)=>new Promise<void>(resolve=>later(resolve,ms));
  const phase=(next:Stage)=>{if(cancelled)return;document.documentElement.dataset.aduStage=next;setStage(next);};
  const cleanup=()=>{
   if(cancelled)return;cancelled=true;
   for(const timer of timers)clearTimeout(timer);for(const controller of controllers)controller.destroy();for(const animation of animations)animation.cancel();timers.clear();controllers.clear();animations.clear();
   surface.style.zIndex=originalZ;if(!surface.getAttribute('style')?.trim())surface.removeAttribute('style');surface.inert=originalInert;
   document.body.style.overflow=originalOverflow;document.documentElement.style.scrollbarGutter=originalGutter;window.scrollTo({left:originalScroll.x,top:originalScroll.y,behavior:'instant'});
   delete document.documentElement.dataset.aduIntro;delete document.documentElement.dataset.aduStage;
   document.removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',finish);modalObserver.disconnect();
   if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true});else if(keyboardUsed)visibleHome()?.focus({preventScroll:true});
  };
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){keyboardUsed=true;event.preventDefault();event.stopPropagation();finish();}else if(event.key==='Tab'){keyboardUsed=true;event.preventDefault();skipRef.current?.focus();}else if((event.ctrlKey||event.metaKey)&&event.key==='k')finish();};
  const visibility=()=>{if(document.hidden)finish();};
  const modalObserver=new MutationObserver(()=>{if(document.querySelector('.s-experience,.s-modal-backdrop'))finish();});
  cleanupRef.current=cleanup;document.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',finish);modalObserver.observe(document.body,{childList:true,subtree:true});
  later(finish,4200);
  const run=async()=>{
   try{
    const loaded=import('../lib/flock-core').catch(()=>null);await Promise.race([document.fonts?.load('128px Allura').catch(()=>[]),wait(300)]);if(cancelled)return;
    const engine=await loaded;if(cancelled)return;if(!engine){finish();return;}engineRef.current=engine;
    const word=brand.querySelector<HTMLElement>('[data-adu-brand-word]');if(!word){finish();return;}
    const size=word.getBoundingClientRect();brand.style.transform=`translate(${(innerWidth-size.width)/2}px,${(innerHeight-size.height)/2-15}px)`;brand.style.visibility='visible';
    word.dataset.swarmLabel='adu';
    await new Promise<void>(resolve=>{const controller=engine.createSwarm(brand,{selector:'[data-adu-brand-word]',trigger:'mount',speed:2.7,typing:false,labels:true,names:true,namePrefix:'agent',scan:true,theme,font:tagFont,respectReducedMotion:true,onComplete:resolve});controllers.add(controller);});
    if(cancelled)return;window.dispatchEvent(new Event('adu:logo-built'));
    for(const controller of controllers)controller.destroy();controllers.clear();
    const target=Array.from(surface.querySelectorAll<HTMLElement>('[data-adu-dock]')).find(element=>{const r=element.getBoundingClientRect();return r.width>0&&r.height>0;});if(!target){finish();return;}
    const from=word.getBoundingClientRect(),destination=target.getBoundingClientRect();phase('docking');
    const animation=brand.animate([{transform:`translate(${from.left}px,${from.top}px) scale(1)`},{transform:`translate(${destination.left}px,${destination.top}px) scale(${destination.width/from.width})`}],{duration:380,easing:'cubic-bezier(.45,0,.15,1)',fill:'forwards'});animations.add(animation);
    await animation.finished.catch(()=>{});if(cancelled)return;phase('settling');await wait(90);if(cancelled)return;
    setAssemble(true);finish();
   }catch{if(!cancelled)finish();}
  };
  void run();return cleanup;
 },[opening,cycle,finish]);

 // Native Flock owns the frame, scan, text caret, and departure timing here.
 // Only stable headings are typed; song metadata and controls are left alone.
 useLayoutEffect(()=>{
  const engine=engineRef.current;if(!assemble||opening||reducedMotion()||!engine)return;
  let stopped=false,remaining=0,departure:ReturnType<typeof setTimeout>|undefined;
  const controllers:SwarmController[]=[],targets:HTMLElement[]=[],labels=new Map<HTMLElement,string|undefined>();
  const stop=(completed=false)=>{if(stopped)return;stopped=true;clearTimeout(safety);if(departure)clearTimeout(departure);for(const controller of controllers)controller.destroy();for(const target of targets){delete target.dataset.aduFlock;delete target.dataset.swarmState;delete target.dataset.swarmText;const label=labels.get(target);if(label===undefined)delete target.dataset.swarmLabel;else target.dataset.swarmLabel=label;}document.removeEventListener('pointerdown',interact,true);document.removeEventListener('keydown',interact,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);preference.removeEventListener('change',motion);if(completed)setScrollReady(true);};
  const interact=(event:Event)=>{if(event.type==='keydown'){if(!['Shift','Control','Alt','Meta'].includes((event as KeyboardEvent).key))stop();return;}if(event.target instanceof Element&&event.target.closest('button,a,input,select,textarea,[role="dialog"]'))stop();};
  const visibility=()=>{if(document.hidden)stop();},resize=()=>stop(),preference=matchMedia('(prefers-reduced-motion: reduce)'),motion=()=>{if(preference.matches)stop();};
  const safety=setTimeout(()=>stop(),4500);
  document.addEventListener('pointerdown',interact,true);document.addEventListener('keydown',interact,true);document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);preference.addEventListener('change',motion);
  if(document.querySelector('.s-experience,.s-modal-backdrop,.s-queue')){stop();return;}
  const jobs:{selector:string;label:string;options:SwarmOptions}[]=[
   {selector:'.s-hero-grid',label:'listening room',options:{typing:false,scan:true,labels:true,speed:2.5}},
   {selector:'.s-page-header h1',label:'welcome',options:{typing:false,scan:false,labels:false,speed:2.6}},
   {selector:'.s-daily-copy h2',label:'daily mix',options:{typing:true,scan:false,labels:false,speed:1.8}},
  ];
  const available=jobs.map(job=>({...job,element:document.querySelector<HTMLElement>(job.selector)})).filter(job=>job.element&&job.element.getBoundingClientRect().width>0);
  remaining=available.length;if(!remaining){stop(true);return;}
  const completed=()=>{if(stopped)return;remaining-=1;if(remaining===0){window.dispatchEvent(new Event('adu:flock-complete'));departure=setTimeout(()=>stop(true),700);}};
  try{available.forEach((job,index)=>{const element=job.element!,root=element.parentElement;if(!root){completed();return;}targets.push(element);labels.set(element,element.dataset.swarmLabel);element.dataset.aduFlock=String(index);element.dataset.swarmLabel=job.label;controllers.push(engine.createSwarm(root,{selector:`[data-adu-flock="${index}"]`,trigger:'mount',theme,font:tagFont,names:true,namePrefix:'agent',respectReducedMotion:true,...job.options,onComplete:completed}));});}catch{stop();}
  return()=>stop();
 },[assemble,opening,cycle]);

 useEffect(()=>{
  const engine=engineRef.current;if(!scrollReady||opening||reducedMotion()||!engine)return;
  let stopped=false;const controllers:SwarmController[]=[],timers:ReturnType<typeof setTimeout>[]=[];
  const headings=Array.from(document.querySelectorAll<HTMLElement>('.s-main .s-section-heading h2')).filter(element=>element.getBoundingClientRect().top>innerHeight-30);
  const stop=()=>{if(stopped)return;stopped=true;for(const timer of timers)clearTimeout(timer);for(const controller of controllers)controller.destroy();for(const element of headings){delete element.dataset.aduScrollFlock;delete element.dataset.swarmState;delete element.dataset.swarmText;}document.removeEventListener('pointerdown',interact,true);document.removeEventListener('keydown',interact,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);preference.removeEventListener('change',motion);};
  const interact=(event:Event)=>{if(event.type==='keydown'){if(!['Shift','Control','Alt','Meta'].includes((event as KeyboardEvent).key))stop();return;}if(event.target instanceof Element&&event.target.closest('button,a,input,select,textarea,[role="dialog"]'))stop();};
  const visibility=()=>{if(document.hidden)stop();},resize=()=>stop(),preference=matchMedia('(prefers-reduced-motion: reduce)'),motion=()=>{if(preference.matches)stop();};
  if(!headings.length)return;
  document.addEventListener('pointerdown',interact,true);document.addEventListener('keydown',interact,true);document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);preference.addEventListener('change',motion);
  let remaining=headings.length;
  try{headings.forEach((element,index)=>{const root=element.parentElement;if(!root){remaining-=1;return;}element.dataset.aduScrollFlock=String(index);const controller=engine.createSwarm(root,{selector:`[data-adu-scroll-flock="${index}"]`,trigger:'visible',speed:1.8,typing:true,scan:false,labels:false,names:true,namePrefix:'agent',theme,font:tagFont,respectReducedMotion:true,rootMargin:'0px 0px -5% 0px',onComplete:()=>{if(stopped)return;timers.push(setTimeout(()=>{if(stopped)return;controller.destroy();delete element.dataset.aduScrollFlock;remaining-=1;if(!remaining)stop();},700));}});controllers.push(controller);});}catch{stop();}
  return stop;
 },[scrollReady,opening,cycle]);

 if(!opening)return null;
 return <><div className="adu-opening-backdrop" aria-hidden="true"/><div key={cycle} className={'adu-opening adu-stage-'+stage} role="dialog" aria-modal="true" aria-label="Welcome to adu">
  <div className="adu-opening-top"><button ref={skipRef} type="button" onClick={finish} aria-label="Skip opening animation">Skip intro <ArrowUpRight size={13}/></button></div>
  <div ref={brandRef} className="adu-logo-origin"><AduLogo build/></div>
  <div className="adu-opening-caption" aria-hidden="true"><p>Your music. Your pace.</p></div>
  <p className="sr-only">A cursor agent opens adu, then builds the hero and types its static heading. Skip at any time. Music never starts automatically.</p>
 </div></>;
}
