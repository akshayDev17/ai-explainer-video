import subprocess, sys
R='/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/render'
runs={'m08s3-01':[(15.57,16.87)],'m08s3-02':[(2.67,4.27),(7.27,8.43),(22.43,23.40),(25.47,27.90)],'m08s3-03':[(2.87,3.67),(4.37,5.17),(10.67,11.80),(20.37,22.57),(31.87,32.70)]}
for seg,rs in runs.items():
    cmd=['ffmpeg','-v','error','-y']; parts=[]; n=0
    for (a,b) in rs:
        for k in range(5):
            t=a+(b-a)*k/4
            cmd+=['-ss',f'{t:.3f}','-i',f'{R}/{seg}/part-{seg}.mp4']
            parts.append(f'[{n}:v]trim=end_frame=1,scale=384:216[v{n}]'); n+=1
    rows=[]
    for r in range(len(rs)):
        rows.append(''.join(f'[v{r*5+k}]' for k in range(5))+'hstack=5[r%d]'%r)
    fc=';'.join(parts+rows)+((';'+''.join(f'[r{r}]' for r in range(len(rs)))+f'vstack={len(rs)}') if len(rs)>1 else ';[r0]null')
    cmd+=['-filter_complex',fc,'-frames:v','1',f'{R}/look/{seg}/creep-strips.png']
    subprocess.run(cmd,check=True); print(seg,'ok')
