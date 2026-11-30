export type SwarmTrigger='visible'|'mount'|'manual';
export interface SwarmColors{ink:string;paper:string;accent:string}
export interface SwarmOptions{selector?:string;trigger?:SwarmTrigger;speed?:number;theme?:'auto'|'light'|'dark'|Partial<SwarmColors>;labels?:boolean;names?:boolean;namePrefix?:string;scan?:boolean;typing?:boolean;font?:string;respectReducedMotion?:boolean;rootMargin?:string;onStart?:()=>void;onComplete?:()=>void}
export interface SwarmController{play:()=>void;replay:()=>void;reveal:()=>void;destroy:()=>void}
export function createSwarm(root:HTMLElement,options?:SwarmOptions):SwarmController;
export const swarm:typeof createSwarm;
