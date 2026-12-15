import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {Style} from './Style';
registerRoot(()=> <Composition id="StyleSample" component={Style} width={960} height={540} fps={30} durationInFrames={900}/>);
