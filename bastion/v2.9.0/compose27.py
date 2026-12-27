"""Original score and foley bank. All audio synthesized from oscillators, resonant noise and envelopes."""
import numpy as np
from scipy import signal
from pathlib import Path
import subprocess
sr=32000
rng=np.random.default_rng(7468)
tau=2*np.pi
def T(d):return np.arange(int(d*sr))/sr
def lp(a,f,kind='low'):return signal.sosfilt(signal.butter(2,f,kind,fs=sr,output='sos'),a)
def noise(t,f=7000,h=80):
 a=lp(lp(rng.normal(size=len(t)),f),h,'high')
 return a/max(.0001,a.std())
def oscill(f,t):return np.sin(tau*f*t)
def env(t,atk,dec):return (1-np.exp(-t/atk))*np.exp(-t/dec)*np.minimum(1,(t[-1]-t)/.036)
def mix(out,when,y,vol,pan=0):
 i=int(when*sr)%len(out)
 src=y[:,None]*vol*np.sqrt([1-pan,1+pan])
 n=min(len(y),len(out)-i)
 out[i:i+n]+=src[:n]
 if n<len(y):out[:len(src)-n]+=src[n:]
def note(m,d,style):
 t=T(d);f=440*2**((m-69)/12)
 if style=='air':
  a=sum(oscill(f*k,t+.00032*np.sin((3+k)*t))*(k**-1.6) for k in [1,2.002,3,4.006])
  return (a*.6+oscill(f*.996,t)*.42+oscill(f*1.003,t)*.4)*np.sin(np.pi*t/d)**1.4
 if style=='wire':
  a=sum(np.sin(tau*f*t*k*(1+k*k*.00003)+.23*k)*np.exp(-t*(1+.33*k))/k**1.25 for k in range(1,10))
  return (a+oscill(1.002*f,t)*.34*np.exp(-t*1.6)+noise(t,2400,600)*.068*np.exp(-t*64))*env(t,.003,2.2)
 if style=='bell':
  return (oscill(f,t)+.34*oscill(f*2.005,t)*np.exp(-t*2)+.18*oscill(f*4.11,t)*np.exp(-t*6))*env(t,.008,.91)
 if style=='bow':
  v=t+.00048*np.sin(29*t)*np.minimum(1,t)
  return sum(oscill(f*k,v)*k**-1.12 for k in range(1,7))*env(t,.073,d*.7)
 if style=='pulse':
  return np.tanh(oscill(f,t)*1.48+oscill(f*2,t)*.43+oscill(f*3,t)*.29)*env(t,.009,.155)
def drum(name):
 t=T(.85)
 if name=='hat':return noise(t,12500,5700)*env(t,.002,.037)
 if name=='snare':return (noise(t,6400,700)+.8*oscill(177,t))*env(t,.003,.085)
 if name=='rim':return (noise(t,3600,1100)*.32+oscill(596,t)+.5*oscill(825,t))*env(t,.001,.031)
 f=48 if name=='kick' else 84
 return (np.sin(tau*(f*t+1.5*(1-np.exp(-64*t))))+.3*oscill(f*1.52,t)+noise(t,1900)*.21*np.exp(-30*t))*env(t,.001,.24)
def master(y,name,rms):
 y=y-np.mean(y,axis=0)
 y=.92*np.tanh(y*rms/np.sqrt((y*y).mean()))
 ch=y.shape[1] if y.ndim>1 else 1
 print(name,len(y)/sr,np.std(y),np.max(np.abs(y)),flush=True)
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac',str(ch),'-i','-','-c:a','libvorbis','-q:a','3','assets/public/audio/'+name+'.ogg'],input=y.astype('<f4').tobytes(),check=True)
# Les derniers feux. 32 bars, D minor. Alternating low strings, antiphonal horns and floor drums.
beat=60/128
out=np.zeros((sr*60,2))
def brass(m,beats,high=False):
 f=440*2**((m-69)/12)
 t=T(beats*beat+.25)
 a=np.zeros_like(t)
 for det in [-.003,.002,.005]:
  phase=tau*f*((1+det)*t-.0007*(1-np.exp(-t*42))+.00009*np.sin(29*t+det*230))
  for k in range(1,10):
   a+=np.sin(phase*k+det*470)/(k**1.19)*(1+1.6*np.exp(-t*7)*(k>2))
 return np.tanh(.43*a)*(1-np.exp(-35*t))*(.81+.24*np.exp(-t*7))*np.exp(-np.maximum(0,t-beats*beat)*18)*np.minimum(1,(t[-1]-t)*35)
def section(m,d):
 t=T(d)
 f=440*2**((m-69)/12)
 a=sum(signal.sawtooth(tau*f*(t*(1+j*.0024)+.00013*np.sin(31*t+j))+j) for j in [-3,-1,1,2,4])
 return lp(a,2300)*env(t,.037,d*.85)
def boom(f):
 t=T(1.34)
 return (np.sin(tau*(f*t+1.4*(1-np.exp(-55*t))))+.56*oscill(f*1.52,t)+.27*oscill(f*2.35,t)+noise(t,1400,130)*.56*np.exp(-t*18))*env(t,.002,.34)
melodies=[
 [(62,1.35),(69,.45),(74,1.95)],[(72,1.45),(69,.45),(65,1.9)],[(67,1),(70,.5),(69,1.45),(67,1)],[(64,2.4),(61,.5),(57,1)],
 [(62,1.5),(65,.5),(69,1),(74,1)],[(77,2.5),(76,.5),(72,1)],[(74,1),(72,.5),(70,1.5),(67,1)],[(69,2),(64,1),(61,.5),(64,.5)]]
for bar in range(32):
 root=[38,34,31,33,38,29,34,33][bar%8]
 third=3 if root in [31,38] else 4
 base=bar*4
 def add(q,a,v,p=0):mix(out,(base+q)*beat,a,v,p)
 lift=bar>=16
 for j,offset in enumerate([0,7,12+third,19]):
  add(-.12,section(root+offset,beat*4.75),[.16,.1,.085,.06][j],[-.17,.35,-.67,.6][j])
 add(0,note(root,2.35,'bow'),.14)
 for j,offset in enumerate([0,7,12,0,7,12,third+12,7]):
  add(.5*j,section(root+offset,.245),.25 if j in [0,3,6] else .15,(-1)**j*.48)
  if lift or bar%8>3:add(.5*j+.22,section(root+offset+12,.145),.095,(-1)**(j+1)*.52)
 if bar<4 or 12<=bar<16:
  for q in [0,1.5,2.5]:
   add(q,brass(root+12,.82),.19,.15);add(q,brass(root+19,.74),.13,-.23)
 else:
  q=0
  for m,d in melodies[bar%8]:
   add(q,brass(m,d*.88),.19,.19);add(q+.019,brass(m-12,d*.94),.2,-.25)
   if lift:add(q,section(m+12,d*beat+.16),.067,-.39)
   q+=d
 for q in [0,1.5,2.5]+([3.5] if lift else []):
  add(q,boom(56 if q<1 else 74),.47 if q==0 else .31)
  add(q+.025,drum('kick'),.24)
 for q in ([1,3] if bar%4!=3 else [1,2.5,3,3.25,3.5,3.75]):
  add(q,drum('snare'),.155,.24);add(q-.046,drum('tom'),.17,-.41)
 if bar%4==0:
  t=T(2.5);a=noise(t,11800,3600)*env(t,.003,.55)
  add(0,a,.088,-.36);add(-3,a[::-1],.07,.33)
 if bar%4==3:
  for j in range(8):add(2+j*.25,boom(94-3*j),.11+.018*j,(-1)**j*.5)
for dt,gain in [(.041,.125),(.085,.123),(.147,.08),(.235,.08),(.347,.065),(.471,.043),(.705,.038)]:
 out+=gain*np.roll(out[:,::-1],round(dt*sr),axis=0)
master(out,'bataille',.186)
