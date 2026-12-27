#!/bin/bash
# Simülatörde örnek veriyle ekranları açar, görüntü alır; küçük kopyaları günlüğe base64 yazar.
D=$1; ID=com.hadiamk.mytrack; mkdir -p ekranlar; fail=0
shot() { # ad, bekleme, argümanlar
  local n=$1 w=$2; shift 2
  local pid; pid=$(xcrun simctl launch --terminate-running-process $D $ID "$@" | awk '{print $2}')
  sleep $w
  if ! kill -0 "$pid" 2>/dev/null; then echo "ÇÖKTÜ: $n"; fail=1; fi
  xcrun simctl io $D screenshot ekranlar/$n.png >/dev/null 2>&1
  sips -Z 1100 -s format jpeg -s formatOptions 45 ekranlar/$n.png --out /tmp/$n.jpg >/dev/null
  echo "IMG $n"; base64 -i /tmp/$n.jpg | fold -w 4000 | sed 's/^/B64 /'; echo "END $n"
}
shot ilk-acilis 6
shot bugun 8 -demo -tab 0
shot harita 14 -demo -tab 1 -seek 0.42
# 5 saatlik aralık 1 dakikada bitmeli; süre günlükten ölçülür.
xcrun simctl spawn $D log stream --predicate 'eventMessage CONTAINS "OYNATMA"' > /tmp/oynatma.log 2>/dev/null & LOGPID=$!
sleep 2
shot oynatma 25 -demo -tab 1 -besSaat YES -seek 0 -autoplay
for i in $(seq 1 60); do grep -q "OYNATMA rota" /tmp/oynatma.log && break; sleep 1; done
grep "OYNATMA rota" /tmp/oynatma.log || { echo "ÇÖKTÜ: oynatma tamamlanmadı"; fail=1; }
kill $LOGPID
shot gecmis 7 -demo -tab 2
shot istatistik 7 -demo -tab 3
shot katlar 7 -demo -tab 4 -page floors
shot sorgu 7 -demo -tab 4 -page query
shot saglik 7 -demo -tab 4 -page health
shot ayarlar 6 -demo -tab 4 -page settings
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i mytrack && { head -c 6000 ~/Library/Logs/DiagnosticReports/MyTrack*.ips; fail=1; }
exit $fail
