import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Still} from './stills';
const Root: React.FC=()=> <>{Array.from({length:9},(_,i)=><Composition key={i} id={`Shot${String(i+1).padStart(2,'0')}`} component={Still} width={1280} height={720} fps={30} durationInFrames={90} defaultProps={{shot:i+1}} />)}</>;
registerRoot(Root);
