import React from 'react';
import {AbsoluteFill,Audio,Sequence,interpolate,staticFile,useCurrentFrame} from 'remotion';
import timings from '../../public/style/timings.json';
import {Caption,Still} from '../stills/stills';
const FPS=30, total=900;
if(timings.length<8) throw new Error('The first 30 seconds did not contain the expected locked narration phrases');
const start=(i:number)=>Math.round(timings[i].start*FPS);
const mid=Math.round((timings[3].start+(timings[3].end-timings[3].start)*.48)*FPS);
const starts=[0,start(1),start(2),start(3),mid,start(4),start(5),start(6),start(7)];
if(starts.some((n,i)=>i>0&&n<=starts[i-1])) throw new Error('Invalid shot boundaries');
const sounds=['sweep','paper','sweep','paper','pulse','tick','pulse','pulse','sweep'];
const Scene:React.FC<{shot:number;first:boolean}>=({shot,first})=>{const frame=useCurrentFrame();const opacity=first?1:interpolate(frame,[0,8],[0,1],{extrapolateRight:'clamp'});return <AbsoluteFill style={{opacity}}><Still shot={shot} showCaption={false}/></AbsoluteFill>;};
export const Video:React.FC=()=>{
 const frame=useCurrentFrame();let active=0;starts.forEach((v,i)=>{if(frame>=v)active=i});
 return <AbsoluteFill style={{background:'#101d2b'}}>
  {starts.map((s,i)=>{const end=i===starts.length-1?total:Math.min(total,starts[i+1]+8);return s>=total?null:<Sequence key={i} from={s} durationInFrames={end-s}><Scene shot={i+1} first={i===0}/></Sequence>})}
  <Caption shot={active+1}/>
  {timings.map((x,i)=><Sequence key={i} from={Math.round(x.start*FPS)}><Audio src={staticFile('style/'+x.file)} volume={1}/></Sequence>)}
  <Audio src={staticFile('music.mp3')} volume={(f)=>timings.some(x=>f/FPS>=x.start&&f/FPS<x.end)?0.025:0.08}/>
  {starts.map((s,i)=>s>=total?null:<Sequence key={i} from={s}><Audio src={staticFile(`style/${sounds[i]}.wav`)} volume={.35}/></Sequence>)}
 </AbsoluteFill>;
};
