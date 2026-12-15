#!/usr/bin/env python3
# PROTOTYPE - throwaway (stage 9b). GPU vs software stills of the same 12 times: per-frame PSNR (ffmpeg) and two sheets,
# each row = GPU | software | |difference| x16 (all three scaled to 512x288). No drawtext on this ffmpeg: order is fixed and stated in the note.
import subprocess, sys, json, re, glob, os
base = sys.argv[1]
gpu = sorted(glob.glob(f'{base}/gpu/t*.png')); sw = sorted(glob.glob(f'{base}/software/t*.png'))
assert len(gpu) == len(sw) == 12, (len(gpu), len(sw))
rows = []
for g, s in zip(gpu, sw):
    r = subprocess.run(['ffmpeg','-hide_banner','-i',g,'-i',s,'-lavfi','psnr','-f','null','-'],capture_output=True,text=True).stderr
    m = re.search(r'average:(\S+)', r); psnr = float(m.group(1)) if m and m.group(1)!='inf' else float('inf')
    mad = subprocess.run(['ffmpeg','-hide_banner','-i',g,'-i',s,'-lavfi','blend=all_mode=difference,signalstats,metadata=print:file=-','-f','null','-'],capture_output=True,text=True)
    mm = re.search(r'lavfi.signalstats.YAVG=(\S+)', mad.stdout + mad.stderr)
    rows.append({'t': os.path.basename(g)[1:-4], 'psnr_db': psnr, 'mean_abs_diff_Y': float(mm.group(1)) if mm else None, 'gpu': g, 'software': s})
for k in (0, 1):
    cmd = ['ffmpeg','-y','-v','error']
    chunk = rows[k*6:(k+1)*6]
    for r in chunk: cmd += ['-i', r['gpu'], '-i', r['software']]
    parts = []
    for i in range(len(chunk)):
        parts.append(f'[{2*i}:v]scale=512:288[g{i}];[{2*i+1}:v]scale=512:288[s{i}];'
                     f'[{2*i}:v][{2*i+1}:v]blend=all_mode=difference,lutyuv=y=clip(val*16\\,0\\,255):u=128:v=128,scale=512:288[d{i}];'
                     f'[g{i}][s{i}][d{i}]hstack=3[row{i}]')
    fc = ';'.join(parts) + ';' + ''.join(f'[row{i}]' for i in range(len(chunk))) + f'vstack={len(chunk)}'
    cmd += ['-filter_complex', fc, '-frames:v', '1', f'{base}/ab-sheet-{k+1}.png']
    subprocess.run(cmd, check=True)
# 1:1 crop of the worst frame, 4x nearest neighbour, GPU above software
worst = min(rows, key=lambda r: r['psnr_db'])
for name in ('gpu', 'software'):
    subprocess.run(['ffmpeg','-y','-v','error','-i',worst[name],'-vf','crop=300:170:810:455,scale=1200:680:flags=neighbor','-frames:v','1',f'{base}/crop-{name}.png'],check=True)
json.dump({'rows': rows, 'worst_t': worst['t']}, open(f'{base}/psnr.json','w'), indent=1)
ps = [r['psnr_db'] for r in rows]
print('PSNR dB per frame:', [round(p,1) for p in ps], 'min', round(min(ps),1), 'mean', round(sum(ps)/len(ps),1), 'max', round(max(ps),1))
