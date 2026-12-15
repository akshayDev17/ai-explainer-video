import subprocess, re, json, sys
R='/Users/aprabhak/Documents/my_github/ai-explainer-video/videos/spike2-tracer/render'
def p(a,b):
    r=subprocess.run(['ffmpeg','-hide_banner','-i',a,'-i',b,'-lavfi','psnr','-f','null','-'],capture_output=True,text=True).stderr
    m=re.search(r'average:(\S+) min:(\S+) max:(\S+)',r); return m.groups() if m else r[-200:]
pairs={
 'jpeg q92 vs PNG final (seg2)': (f'{R}/levers/jpeg/m08s3-02/part-m08s3-02.mp4', f'{R}/m08s3-02/part-m08s3-02.mp4'),
 'frame skipping vs final (seg1)': (f'{R}/levers/dedup/m08s3-01/part-m08s3-01.mp4', f'{R}/m08s3-01/part-m08s3-01.mp4'),
 'frame skipping vs final (seg2)': (f'{R}/levers/dedup/m08s3-02/part-m08s3-02.mp4', f'{R}/m08s3-02/part-m08s3-02.mp4'),
 'frame skipping vs final (seg3)': (f'{R}/levers/dedup/m08s3-03/part-m08s3-03.mp4', f'{R}/m08s3-03/part-m08s3-03.mp4'),
 'software vs gpu final (seg2)': (f'{R}/levers/software/m08s3-02/part-m08s3-02.mp4', f'{R}/m08s3-02/part-m08s3-02.mp4'),
 'GPU rerun (serial) vs GPU final (seg1)': (f'{R}/levers/serial/m08s3-01/part-m08s3-01.mp4', f'{R}/m08s3-01/part-m08s3-01.mp4'),
 'GPU rerun (serial) vs GPU final (seg2)': (f'{R}/levers/serial/m08s3-02/part-m08s3-02.mp4', f'{R}/m08s3-02/part-m08s3-02.mp4'),
 'GPU rerun (serial) vs GPU final (seg3)': (f'{R}/levers/serial/m08s3-03/part-m08s3-03.mp4', f'{R}/m08s3-03/part-m08s3-03.mp4'),
}
out={}
for k,(a,b) in pairs.items():
    out[k]=p(a,b); print(k, out[k])
json.dump(out,open(f'{R}/levers/psnr-pairs.json','w'),indent=1)
