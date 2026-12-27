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
themes=[
('vallee',78,[38,34,41,36,38,34,36,33],[[62,65,69,67],[65,62,60,None],[57,60,65,69],[67,64,None,60],[62,65,69,72],[74,69,65,62],[67,64,62,60],[61,64,57,None]]),
('refuge',86,[33,29,36,31,33,29,31,28],[[64,60,57,59],[60,57,None,52],[55,60,64,67],[62,None,59,55],[64,69,72,71],[69,64,60,None],[62,67,71,69],[68,64,59,None]]),
('nuit',105,[38,38,34,31,38,36,34,33],[[62,None,65,64],[62,57,60,None],[58,62,65,None],[67,None,62,58],[69,65,62,57],[60,64,67,72],[70,65,62,None],[61,64,69,None]]),
('siege',122,[38,34,31,33,38,41,36,33],[[62,62,69,65],[65,62,58,53],[55,62,67,70],[69,64,61,57],[74,69,65,62],[69,72,77,76],[72,67,64,60],[69,64,61,None]])]
for idx,(name,bpm,bass,phrases) in enumerate(themes):
 beat=60/bpm
 out=np.zeros((round(beat*64*sr),2))
 hot=idx>=2
 for j in range(16):
  b=bass[j%8];at=4*j*beat
  chord=[0,3 if b in ([38,31] if idx!=1 else [33]) else 4,7,14 if b!=33 else 12]
  for k,o in enumerate(chord):
   mix(out,at-.48*beat,note(b+12+o,5*beat,'air'),.095 if k!=3 else .042,[-.6,.24,.63,-.31][k])
  mix(out,at,note(b,beat*4.3,'bow'),.125)
  for k,m in enumerate(phrases[j%8]):
   if m is None:continue
   if idx==2 and j<4 and k>0:continue
   loc=at+beat*[0,1.42,2,3.38][k]
   mix(out,loc,note(m,2.6,'wire' if idx!=1 else 'bell'),(.15 if k>0 else .22)*(.94 if idx<2 else .8),.24)
   if j>=8 and k in [0,2]:mix(out,loc+.48*beat,note(m+12,1.9,'bell'),.052,-.47)
  if idx<2:
   for k in range(8):
    if (k+j)%5==0:continue
    mix(out,at+beat*(.5*k+.022*(k%2)),note(b+12+chord[[0,2,1,2,0,1,2,1][k]],1.95,'wire'),.068,-.36)
   if j>=4:
    mix(out,at,drum('tom'),.105)
    mix(out,at+2*beat,drum('rim'),.059,.28)
  else:
   for k in [0,1.5,2,3.5] if idx==2 else [0,.5,1.5,2,2.5,3.5]:
    mix(out,at+k*beat,note(b+12*(k%1),.6,'pulse'),.205 if k%1==0 else .13)
   for k in ([0,2.5] if idx==2 else [0,1.5,2,2.75]):
    mix(out,at+k*beat,drum('kick'),.34)
   for k in ([2] if idx==2 else [1,3]):mix(out,at+k*beat,drum('snare'),.099)
   for k in range(8):mix(out,at+(k+.04*(k%2))*.5*beat,drum('hat'),.018+.016*(k%2),(-1)**k*.46)
   if j%4==3:
    for k in [2.5,3,3.5,3.75]:mix(out,at+k*beat,drum('tom'),.18,-.34)
   if idx==3 and j>=4:
    for k in [0,1.5,2.5]:mix(out,at+k*beat,note(b+19,.48,'bow'),.12,-.45)
 # Stereo early reflections and feedback delay on the loop boundary.
 for dt,gain in [(.047,.105),(.081,.11),(beat*.75,.195),(beat*1.5,.105)]:
  out+=gain*np.roll(out[:,::-1],round(dt*sr),axis=0)
 master(out,name,.133 if not hot else .155)
# Sound atlas. Cues have identical 1.6 second slots for sample-accurate playback.
Tslot=T(1.6);bank=[]
def put(a,level):
 a=a*np.minimum(1,Tslot*900)*np.minimum(1,(1.6-Tslot)*20)
 bank.append(a/max(abs(a))*level)
def later(a,d):
 i=int(sr*d);return np.pad(a[:-i],(i,0))
t=Tslot
for k in range(3):
 n=noise(t,6000,1000)*np.exp(-t*65)*.78+noise(t,580,80)*np.exp(-t*16)+oscill(110-k*13,t)*np.exp(-t*16)*.65
 n=np.tanh(n*1.4)+later(noise(t,2300,600)*np.exp(-t*6),.059)*.25
 if k==1:n+=later(n,.023)*.75+noise(t,195,34)*np.exp(-t*8)*1.45
 if k==2:n=lp(n,1000)
 put(n+later(n,.17)*.13,.91)
put(noise(t,6100,2000)*env(t,.002,.047)+oscill(420,t+.003*(1-np.exp(-40*t)))*env(t,.002,.083),.64)
put((signal.sawtooth(700*(1-np.exp(-10*t)))+.35*noise(t,9800,3800))*env(t,.002,.085)+later(noise(t,3000)*env(t,.002,.043),.09),.65)
put((noise(t,520,45)*1.3+noise(t,4800,1500)*.5)*env(t,.001,.075),.61)
put(noise(t,180,28)*env(t,.005,.42)+noise(t,3200)*env(t,.002,.09)+later(noise(t,1750)*env(t,.01,.25)*.46,.21),.98)
for k in range(3):
 f=[76,104,57][k];v=t+.004*np.sin(11*t)-.08*t*t
 raw=signal.sawtooth(f*tau*v,.21)+.36*noise(t,1100,110)
 a=sum(signal.lfilter(*signal.iirpeak(freq,5,fs=sr),raw)*g for freq,g in [(369,1.8),(842,1.2),(1900,.74)])
 put(np.tanh(a*2.35)*env(t,.126,.52)*(1+.22*np.sin(t*35)),.53)
for i in [0,1]:
 a=(noise(t,1830 if i else 940)*env(t,.001,.062)+noise(t,470,140)*env(t,.002,.041)*1.6)
 put(a+later(a,.078)*.33,.42)
a=drum('rim');a=np.pad(a,(0,len(t)-len(a)))
put(a+later(a,.076)*.68+noise(t,7800,1600)*env(t,.001,.041),.6)
put(noise(t,210,41)*env(t,.001,.068)+.4*noise(t,1200,380)*env(t,.001,.027),.57)
put(noise(t,3100,225)*env(t,.023,.12)+.5*oscill(112,t)*env(t,.002,.091),.63)
put((noise(t,1100,400)*.2+oscill(172,t+.012*np.sin(4*t))+oscill(345,t+.01*np.sin(4*t))*.45)*env(t,.23,.55),.44)
master(np.concatenate(bank),'bruits',.068)
