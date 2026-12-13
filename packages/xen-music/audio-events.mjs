// Boundary adapter: mathematical pitch -> direct Hz audio events. No live audio state.
import {hzToPitch,pitchToHz} from '../xen-math/index.mjs';
import {isAudibleFrequency,MIN_FREQUENCY,MAX_FREQUENCY} from '../xen-math/frequency.mjs';
import {validateProject,slicePitchCurve} from './model.mjs';

function asHz(pitch) {
  // Preserve the exact audio bounds through the logarithmic round trip.
  const hz=pitch===hzToPitch(MIN_FREQUENCY)?MIN_FREQUENCY:pitch===hzToPitch(MAX_FREQUENCY)?MAX_FREQUENCY:pitchToHz(pitch);
  if(!isAudibleFrequency(hz)) throw new RangeError('Event pitch is outside Xen Audio frequency bounds (15–16000 Hz).');
  return hz;
}
function time(n,label) {
  if(!Number.isFinite(n)||n<0) throw new RangeError(label+' must be finite and nonnegative.');
  return n;
}

/**
 * Translate one project pass (or its remainder) to B.01.3 audio-clock events.
 * audioStartSeconds is the audio clock time corresponding to fromSeconds.
 * Already ended events are omitted. Active curves are clipped/interpolated.
 * No scheduling side effects, looping, lookahead or transport state.
 */
export function toAudioEvents(project,{audioStartSeconds=0,fromSeconds=0}={}) {
  const p=validateProject(project);
  time(audioStartSeconds,'Audio start');time(fromSeconds,'Project position');
  const result=[];
  for(const event of p.events) {
    const elapsed=Math.max(0,fromSeconds-event.start);
    if(event.start+event.duration<=fromSeconds || elapsed>=event.duration) continue;
    const onsetAudioSeconds=time(audioStartSeconds+Math.max(0,event.start-fromSeconds),'Audio onset');
    const remaining=event.duration-elapsed;
    const releaseAudioSeconds=time(onsetAudioSeconds+remaining,'Audio release');
    if(releaseAudioSeconds<=onsetAudioSeconds) throw new RangeError('Audio event duration collapses at this clock precision.');
    const points=slicePitchCurve(event,elapsed);
    const duration=releaseAudioSeconds-onsetAudioSeconds;
    const curve=points.map(point=>({
      offsetSeconds:point.offsetSeconds===remaining?duration:point.offsetSeconds,
      hz:asHz(point.pitch)
    }));
    let prior=-Infinity, priorTime=-Infinity;
    for(const point of curve) {
      const absolute=onsetAudioSeconds+point.offsetSeconds;
      if(point.offsetSeconds<=prior||point.offsetSeconds>duration||absolute<=priorTime||absolute>releaseAudioSeconds)
        throw new RangeError('Pitch curve collapses at audio clock precision.');
      prior=point.offsetSeconds;priorTime=absolute;
    }
    const common={voiceId:event.id,onsetAudioSeconds,releaseAudioSeconds,gain:event.amplitude};
    if(curve.length===1) result.push({...common,frequencyHz:curve[0].hz});
    else result.push({...common,pitchCurve:curve});
  }
  return result.sort((a,b)=>a.onsetAudioSeconds-b.onsetAudioSeconds||
    (a.voiceId<b.voiceId?-1:a.voiceId>b.voiceId?1:0));
}
