import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {Video} from './video';
registerRoot(()=> <Composition id="Voyager30" component={Video} width={1280} height={720} fps={30} durationInFrames={900}/>);
