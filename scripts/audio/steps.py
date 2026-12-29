"""Join the game's hero and water footsteps into one clip: eight steps, one per 0.75 s.

  python scripts/audio/steps.py <Sound/Units/Footsteps> public/steps.mp3
Needs numpy and ffmpeg.
"""
import subprocess
import sys
import numpy as np

R,SLOT=44100,.75
out=np.zeros(int(R*SLOT*8),'f4')
for i,name in enumerate([k+str(n) for k in ('HeroStep','WaterStep') for n in (1,2,3,4)]):
    a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{sys.argv[1]}/{name}.wav','-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').copy()
    # Start with the foot, not the silence before it, and level the takes.
    a=a[max(0,int(np.argmax(np.abs(a)>.12*np.abs(a).max()))-int(.004*R)):][:int(.62*R)]
    n=int(.12*R);a[-n:]*=np.linspace(1,0,n)
    env=np.sqrt(np.convolve(a*a,np.ones(2205)/2205,'same'));a*=.24/env.max()
    p=np.abs(a).max();a=np.clip(a,-.95,.95) if p>.95 else a
    at=int((i*SLOT+.05)*R);out[at:at+len(a)]+=a
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a','96k',sys.argv[2]],input=out.tobytes(),check=True)
