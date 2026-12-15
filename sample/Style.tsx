import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import timings from '../public/style/timings.json';

const FPS=30, navy='#101c2b', cream='#f3f0e7', yellow='#f4cf4b';
const shotImages=['record.jpg','record.jpg','record.jpg','record.jpg','voyager.jpg','voyager.jpg','voyager.jpg','launch.jpg'];
const effects=['paper','sweep','pulse','tick','sweep','pulse','paper','sweep'];
const Noise=()=> <svg width="960" height="540" style={{position:'absolute',inset:0,opacity:.11,pointerEvents:'none'}}><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="13"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg>;
const Draw: React.FC<{f:number; scene:number}>=({f,scene})=>{
 const progress=Math.min(1,Math.max(0,f/28));
 return <svg width="960" height="540" style={{position:'absolute',inset:0,pointerEvents:'none'}} viewBox="0 0 960 540">
   {scene===0||scene===3||scene===6 ? <path d="M 315 126 C 438 80 696 89 742 181 C 789 278 638 339 481 331 C 335 325 244 262 280 181 C 286 166 298 146 315 126" fill="none" stroke={yellow} strokeWidth="5" strokeLinecap="round" strokeDasharray="1100" strokeDashoffset={1100*(1-progress)} /> : <><path d={scene===5?'M 705 200 C 630 105 404 115 244 241':'M 190 298 C 345 360 615 319 768 132'} fill="none" stroke={yellow} strokeWidth="4" strokeLinecap="round" strokeDasharray="850" strokeDashoffset={850*(1-progress)}/><path d={scene===5?'M 257 216 L 242 242 L 273 242':'M 742 142 L 769 130 L 764 160'} fill="none" stroke={yellow} strokeWidth="4" opacity={progress}/></>}
 </svg>
};
export const Style: React.FC=()=>{
 const frame=useCurrentFrame(), slot=Math.floor(frame/112.5), f=frame-slot*112.5;
 const spoken=timings.findIndex(x=>frame/FPS>=x.start && frame/FPS<x.end);
 const scene=spoken<0 ? 0 : spoken<4 ? slot%3 : spoken===4 ? 3 : spoken===5 ? 4 : spoken===6 ? 5 : spoken===7 ? 6 : 7;
 const drift=interpolate(f,[0,112],[0,18],{extrapolateRight:'clamp'});
 const shot=shotImages[scene];
 const left=scene===1?430:scene===2?95:scene%2?300:280;
 const clip=scene===1?'ellipse(49% 49% at 50% 50%)':scene===2?'polygon(0 4%,100% 0,98% 96%,2% 100%)':'polygon(1% 1%,99% 0,100% 99%,0 100%)';
 const caption=timings.find(x=>frame/FPS>=x.start && frame/FPS<x.end)?.caption || '';
 return <AbsoluteFill style={{backgroundColor:navy,color:cream,fontFamily:'DejaVu Sans, Arial, sans-serif',overflow:'hidden'}}>
  <AbsoluteFill style={{opacity:.36,transform:`scale(1.12) translateX(${-drift/3}px)`}}><Img src={staticFile('style/stars.jpg')} style={{width:'100%',height:'100%',objectFit:'cover',filter:'saturate(.25) brightness(.43)'}}/></AbsoluteFill>
  <div style={{position:'absolute',left:0,top:0,width:960,height:540,background:'linear-gradient(90deg, rgba(16,28,43,.65),transparent 50%,rgba(16,28,43,.3))'}}/>
  <div style={{position:'absolute',left:left-10,top:68,width:420,height:270,background:cream,transform:`rotate(${scene%2?2:-2}deg) translateX(${drift/2}px)`,boxShadow:'0 14px 35px #0008'}}/>
  <div style={{position:'absolute',left,top:78,width:400,height:250,overflow:'hidden',transform:`rotate(${scene%2?2:-2}deg) translateX(${drift}px)`,background:'#263444',clipPath:clip}}><Img src={staticFile('style/'+shot)} style={{width:'100%',height:'100%',objectFit:'cover',transform:`scale(${1+f/2200})`}}/></div>
  {scene===5&&<div style={{position:"absolute",left:86,top:230,width:125,height:125,borderRadius:"50%",overflow:"hidden",border:`3px solid ${cream}`,boxShadow:"0 8px 24px #0008"}}><Img src={staticFile("style/earth.jpg")} style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>}
  <Draw f={f} scene={scene}/>
  {scene===3&&<div style={{position:'absolute',left:765,top:130,fontSize:86,fontWeight:900,color:yellow,letterSpacing:-4}}>49</div>}
  {scene===5&&<div style={{position:'absolute',left:70,top:112,fontSize:48,fontWeight:900,color:yellow}}>1 DAY</div>}
  {scene===6&&<div style={{position:'absolute',left:60,top:105,fontSize:26,fontWeight:900,color:cream}}>VOYAGER 1</div>}
  {scene===7&&<div style={{position:'absolute',left:65,top:105,fontSize:34,fontWeight:900,color:yellow}}>5 SEP 1977</div>}
  <Noise/>
  <div style={{position:'absolute',left:65,right:65,bottom:34,height:94,display:'flex',justifyContent:'center',alignItems:'center',textAlign:'center',fontWeight:700,fontSize:25,lineHeight:1.25,textShadow:'0 2px 6px #000, 0 1px 2px #000',background:'linear-gradient(90deg,transparent,rgba(8,16,26,.88) 12%,rgba(8,16,26,.88) 88%,transparent)',padding:'0 18px',boxSizing:'border-box'}}>{caption}</div>
  {timings.map((x,i)=><Sequence key={i} from={Math.round(x.start*FPS)}><Audio src={staticFile('style/'+x.file)} volume={1}/></Sequence>)}
  <Audio src={staticFile('music.mp3')} volume={0.025}/>
  {effects.map((x,i)=><Sequence key={i} from={Math.round(i*112.5)}><Audio src={staticFile('style/'+x+'.wav')} volume={.32}/></Sequence>)}
 </AbsoluteFill>
};
