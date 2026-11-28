"""Rebuild the six small, silent instructional films. Optional authoring tools: Pillow, imageio-ffmpeg.
Each progressive diagram has an equivalent three-step text in the classroom player. No external footage.
"""
import json, math, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from imageio_ffmpeg import get_ffmpeg_exe

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/filmes'
OUT.mkdir(exist_ok=True)
films = json.loads((ROOT / 'src/school/study-films.json').read_text())
ink, green, ochre, blue = '#263d36', '#497465', '#9a582b', '#476675'
paper, faint, wash = '#f7f3e8', '#dfdac9', '#d6e4d1'
font_file = ROOT / 'node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2'
fonts = {n: ImageFont.truetype(font_file, n) for n in (14, 17, 19, 24, 30)}
W,H,FPS,DUR = 736,416,10,18

def frame(key, info, n, number):
    phase = min(2, n//(FPS*6)); part = min(1, (n%(FPS*6))/(FPS*4)); t=phase+part
    im=Image.new('RGB',(W,H),paper); d=ImageDraw.Draw(im)
    def line(points,col=ink,w=3): d.line(points, fill=col,width=w,joint='curve')
    def label(x,y,text,size=19,color=ink,anchor='lm'): d.text((x,y),text,font=fonts[size],fill=color,anchor=anchor)
    def dot(x,y,r=5,col=ochre): d.ellipse((x-r,y-r,x+r,y+r),fill=col)
    def rect(x,y,xx,yy,col=wash): d.rectangle((x,y,xx,yy),fill=col,outline=ink,width=2)
    def walk(vertices,amount,col,w=5):
        lengths=[math.dist(a,b) for a,b in zip(vertices,vertices[1:])]; rem=sum(lengths)*amount
        for (a,b),dist in zip(zip(vertices,vertices[1:]),lengths):
            r=min(1,max(0,rem/dist)); end=(a[0]+(b[0]-a[0])*r,a[1]+(b[1]-a[1])*r);line([a,end],col,w);rem-=dist
            if r<1:break
        return end
    label(24,26,f'SISTEMA PRISMA   /   FILME DE CADERNO   ·   {number:02d}',14,green);label(24,62,info['title'],30)
    line([(24,91),(712,91)],faint,2);label(710,29,f'{phase+1} / 3',17,blue,'rm')
    if key=='medidas':
        x,y=253,135; size=43; verts=[(x,y),(x+5*size,y),(x+5*size,y+3*size),(x,y+3*size),(x,y)]
        for j in range(3):
            for i in range(5):
                d.rectangle((x+i*size,y+j*size,x+(i+1)*size,y+(j+1)*size), fill=wash if phase==2 and j*5+i < max(1,part*15) else paper,outline=faint,width=2)
        line(verts,ink,3);pt=walk(verts,min(1,t/2),ochre,5);dot(*pt)
        label(x+2.5*size,y-16,'5',19,ink,'mm');label(x+5*size+20,y+1.5*size,'3');
        label(368,307,['comprimento da borda','5 + 3 + 5 + 3 = 16','3 × 5 = 15 quadrados'][phase],24,green,'mm')
    elif key=='folhas':
        x0,x1,y=173,513,185
        outline=[(x0+i*3.4, y-math.sin(i*math.pi/100)*47*(1+.04*math.sin(i))) for i in range(101)]+[(x0+i*3.4,y+math.sin(i*math.pi/100)*41) for i in range(100,-1,-1)]
        d.polygon(outline,fill=wash,outline=ink,width=2);line([(x0-22,y+8),(x0,y),(x1,y)],green);
        for i in range(1,7):
            x=x0+i*42;v=math.sin(i*42/340*math.pi);line([(x-8,y),(x+20,y-37*v)],green,2);line([(x-8,y),(x+14,y+32*v)],green,2)
        rect(105,239,588,267,'#eeddb6');
        for i in range(71):
            x=105+i*6.8;line([(x,239),(x,251 if i%10==0 else 244)],ink,1)
            if i%10==0:label(x,284,str(i//10),17,ink,'mm')
        if phase>0:
            for x in (x0,x1):walk([(x,y),(x,238)],part if phase==1 else 1,ochre,3)
        label(368,314,'6 − 1 = 5 cm' if phase==2 else 'base                         ponta',19,green,'mm')
    elif key=='asas':
        for sign in (-1,1):
            pts=[(368+sign*x,y) for x,y in [(0,176),(42,146),(99,123),(134,135),(137,158),(108,187),(76,205),(112,211),(119,239),(94,269),(65,270),(31,245),(0,205)]];d.polygon(pts,fill=wash,outline=green,width=3)
        for y in range(112,288,10):line([(368,y),(368,y+5)],blue,2)
        dot(287,163,10);label(368,309,'linha da dobra',19,green,'mm')
        if phase>0: walk([(287,163),(368,163)],part if phase==1 else 1,ochre,2)
        if phase==2: pt=walk([(368,163),(449,163)],part,ochre,2);dot(*pt,10)
    elif key=='terra':
        cx,cy,r=380,205,85
        d.ellipse((cx-r,cy-r,cx+r,cy+r),fill='#40596a',outline=ink,width=3);d.pieslice((cx-r,cy-r,cx+r,cy+r),90,270,fill='#e5ca89',outline=ink,width=2)
        for y in (159,202,247):
            line([(106,y),(254,y)],ochre,3);line([(244,y-6),(254,y),(244,y+6)],ochre,3)
        label(176,281,'luz fixa',17,ochre,'mm');angle=math.pi+(0 if phase==0 else (phase-1+part)*math.pi/2)
        px,py=cx+(r-13)*math.cos(angle),cy+(r-13)*math.sin(angle);dot(px,py,9,'#742e23');dot(px,py,4,'#ffffff');label(380,317,['0°  ·  início','90°  ·  6 horas','180°  ·  12 horas'][phase],19,ink,'mm')
    elif key=='luz':
        d.polygon([(370,111),(275,279),(463,279)],fill='#e2e9e6',outline=blue,width=3);walk([(74,191),(325,191)],part if phase==0 else 1,ink,5)
        if phase>=1:
            for delta,c in ((0,'#9b3e30'),(5,'#82632d'),(10,'#3d7061'),(15,'#574c89')):
                endpoint=(422+delta*.55,205+delta);walk([(325,191),endpoint],part if phase==1 else 1,c,2)
                if phase==2:walk([endpoint,(625,235+delta*3.3)],part,c,3)
        label(368,315,'Representação esquemática · fora de escala',17,blue,'mm')
    elif key=='coluna':
        def facade(x,year,porch):
            rect(x,137,x+208,259,'#efe8d5');line([(x+20,185),(x+101,153),(x+187,185),(x+20,185)]);rect(x+32,185,x+176,246,'#dedace');rect(x+89,205,x+113,246,paper)
            for a in (49,135): rect(x+a,199,x+a+18,215,paper)
            if porch:
                line([(x+23,223),(x+185,223)],ochre,5)
                for a in (35,88,169):line([(x+a,224),(x+a,249)],ochre,4)
            label(x+104,277,str(year),19,ink,'mm')
        facade(124,1904,False)
        if phase>0:facade(405,1921,True)
        if phase==2:walk([(228,302),(509,302)],part,ochre,3);dot(228,302);dot(509,302)
    line([(24,337),(712,337)],faint,2)
    lines=[];words=info['steps'][phase].split();cur=''
    for word in words:
        test=(cur+' '+word).strip()
        if d.textlength(test,font=fonts[19])>681:lines.append(cur);cur=word
        else:cur=test
    lines.append(cur)
    for i,l in enumerate(lines):label(26,357+24*i,l,19)
    return im

for number,(key,info) in enumerate(films.items(),1):
    cues=[f'00:00:{i*6:02d}.000 --> 00:00:{(i+1)*6:02d}.000\n{step}' for i,step in enumerate(info['steps'])]
    (OUT / (key+'.vtt')).write_text('WEBVTT\n\n'+'\n\n'.join(cues)+'\n')
    proc=subprocess.Popen([get_ffmpeg_exe(),'-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-deadline','realtime','-cpu-used','7','-threads','2','-crf','34','-b:v','0',str(OUT/(key+'.webm'))],stdin=subprocess.PIPE)
    for n in range(FPS*DUR):
        img=frame(key,info,n,number);proc.stdin.write(img.tobytes())
        if n==int(1.7*FPS): img.save(OUT/(key+'.webp'),quality=84)
    proc.stdin.close()
    if proc.wait():raise RuntimeError(key)
    print(key,(OUT/(key+'.webm')).stat().st_size)
