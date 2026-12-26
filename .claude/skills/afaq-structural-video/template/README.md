# Template — «أخطاء تندفن جوّه الكونكريت» (v2)

```bash
cp ../../../../app/src/main/assets/tour/lib/{three.module.js,RoomEnvironment.js,logo.png,tajawal_bold.ttf,tajawal_extrabold.ttf} .
# put voice.mp3 here, update words.js
python3 -m http.server 8790 &
node shots.js 5 15 25            # stills st_<t>.jpg
mkdir -p fr && node render.js 0 945 & node render.js 945 1890 &   # 63 s @ 30 fps
ffmpeg -f lavfi -i "aevalsrc='0.5*(0.3*sin(2*PI*110*t)+0.22*sin(2*PI*164.81*t)+0.18*sin(2*PI*220*t))*min(1,t/2)*min(1,(63-t)/2.5)':s=44100:d=63" -af "lowpass=f=900,aecho=0.8:0.7:350:0.35" pad.wav
ffmpeg -framerate 30 -i fr/%05d.jpg -i voice.mp3 -i pad.wav -filter_complex "[1:a]asplit=2[v1][v2];[2:a]volume=0.22[m];[m][v1]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=400[md];[v2][md]amix=inputs=2:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5[a]" -map 0:v -map "[a]" -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k out.mp4
```
