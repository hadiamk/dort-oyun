# Taşıyıcı kartı çizer: python3 kart-uret.py  (KiCad 7). Ölçüler mm, sol üst köşe (0,0).
import os, pcbnew as p
b = p.BOARD(); mm = p.FromMM; OX, OY = 50, 50
V = lambda x, y: p.VECTOR2I(mm(x + OX), mm(y + OY))
F, B, SILK, EDGE = p.F_Cu, p.B_Cu, p.F_SilkS, p.Edge_Cuts
W, H = 91, 30
nets = {}
for n in ('+3V3', 'GND', 'SDA', 'SCL'):
    nets[n] = p.NETINFO_ITEM(b, n); b.Add(nets[n])

def cizgi(x1, y1, x2, y2, katman=SILK, g=0.15):
    s = p.PCB_SHAPE(b, p.SHAPE_T_SEGMENT); s.SetStart(V(x1, y1)); s.SetEnd(V(x2, y2)); s.SetLayer(katman); s.SetWidth(mm(g)); b.Add(s)
def kutu(x1, y1, x2, y2, katman=SILK, g=0.15):
    for a in ((x1, y1, x2, y1), (x2, y1, x2, y2), (x2, y2, x1, y2), (x1, y2, x1, y1)): cizgi(*a, katman, g)
def yazi(s, x, y, boy=1.0, aci=0, katman=SILK):
    t = p.PCB_TEXT(b); t.SetText(s); t.SetPosition(V(x, y)); t.SetTextSize(p.VECTOR2I(mm(boy), mm(boy))); t.SetTextThickness(mm(max(.15, boy * .15)))
    t.SetTextAngle(p.EDA_ANGLE(aci, p.DEGREES_T)); t.SetLayer(katman); b.Add(t)
def yol(net, katman, g, *n):
    for a, c in zip(n, n[1:]):
        t = p.PCB_TRACK(b); t.SetStart(V(*a)); t.SetEnd(V(*c)); t.SetLayer(katman); t.SetWidth(mm(g)); t.SetNet(nets[net]); b.Add(t)
def gecis(net, x, y):
    v = p.PCB_VIA(b); v.SetPosition(V(x, y)); v.SetDrill(mm(.4)); v.SetWidth(mm(.8)); v.SetNet(nets[net]); b.Add(v)
def sira(ref, x, y, ag):
    f = p.FOOTPRINT(b); f.SetReference(ref); f.SetPosition(V(x, y)); f.Reference().SetVisible(False); f.Value().SetVisible(False)
    for i, n in enumerate(ag):
        d = p.PAD(f); d.SetNumber(str(i + 1)); d.SetShape(p.PAD_SHAPE_RECT if i == 0 else p.PAD_SHAPE_CIRCLE); d.SetSize(p.VECTOR2I(mm(1.7), mm(1.7)))
        d.SetAttribute(p.PAD_ATTRIB_PTH); d.SetDrillSize(p.VECTOR2I(mm(1.02), mm(1.02))); d.SetLayerSet(p.PAD.PTHMask()); f.Add(d); d.SetPos0(p.VECTOR2I(mm(2.54 * i), 0)); d.SetPosition(V(x + 2.54 * i, y))
        if n in nets: d.SetNet(nets[n])
    b.Add(f)
def delik(ref, x, y, c):
    f = p.FOOTPRINT(b); f.SetReference(ref); f.SetPosition(V(x, y)); f.Reference().SetVisible(False); f.Value().SetVisible(False)
    d = p.PAD(f); d.SetShape(p.PAD_SHAPE_CIRCLE); d.SetSize(p.VECTOR2I(mm(c), mm(c))); d.SetDrillSize(p.VECTOR2I(mm(c), mm(c))); d.SetAttribute(p.PAD_ATTRIB_NPTH); d.SetLayerSet(p.PAD.UnplatedHoleMask()); d.SetPosition(V(x, y)); f.Add(d); b.Add(f)

# Dış kenar ve ESP32'nin ısısını sensörlerden ayıran yarık
kutu(0, 0, W, H, EDGE, .1); kutu(30, 5, 32, 25, EDGE, .1)
delik('H1', 27, 6.7, 2.7); delik('H2', 27, 23.3, 2.7)

# ESP32-C3 Super Mini: USB solda. Alt sıra iki aralık için: 15,24 ve 17,78 mm.
EX, UST, ALT, ALT2 = 3.4, 7.38, 22.62, 25.16
sira('J1', EX, UST, ['5V', 'GND', '+3V3'] + ['-'] * 5)
for r, y in (('J2', ALT), ('J3', ALT2)): sira(r, EX, y, ['-', 'SDA', 'SCL'] + ['-'] * 5)
for i, (u, a) in enumerate(zip(['5V', 'G', '3V3', '4', '3', '2', '1', '0'], ['5', '6', '7', '8', '9', '10', '20', '21'])):
    yazi(u, EX + 2.54 * i, UST + 1.75, .8); yazi(a, EX + 2.54 * i, ALT - 1.75, .8)
yazi('ESP32-C3', 15, 13.5, 1.5); yazi('< USB', 4.2, 13.5, 1); yazi('Parçalı yüz yukarı', 12.3, 16.3, .9)

# Sensör sütunları: aynı sıra üstte ve altta. Modülün gövdesi hangi yöne geliyorsa o sıra kullanılır.
U, D = 3, 27
def sutun(ad, x, etiket, ag):
    for k, y in (('A', U), ('B', D)): sira(f'{ad}{k}', x, y, ag)
S, M, L = 41, 57.5, 76
sutun('SGP', S, None, ['+3V3', 'GND', 'SCL', 'SDA'])
sira('SGPC', S, U + 2.54, ['+3V3', 'GND', 'SDA', 'SCL']); sira('SGPD', S, D - 2.54, ['+3V3', 'GND', 'SDA', 'SCL'])
sutun('BME', M, None, ['+3V3', 'GND', 'SCL', 'SDA', '+3V3', 'GND'])
sutun('BH', L, None, ['+3V3', 'GND', 'SCL', 'SDA', 'GND'])
for x, ad in ((M, ['VCC', 'GND', 'SCL', 'SDA', 'CSB', 'SDO']), (L, ['VCC', 'GND', 'SCL', 'SDA', 'ADR'])):
    for i, s in enumerate(ad): yazi(s, x + 2.54 * i, U + 2.6, .8, 90); yazi(s, x + 2.54 * i, D - 2.6, .8, 90)
for i, s in enumerate(['VCC', 'GND']): yazi(s, S + 2.54 * i, U + 5.1, .8, 90); yazi(s, S + 2.54 * i, D - 5.1, .8, 90)
for y in (U, D): yazi('SCL SDA', S + 11.6, y, .8)
for y in (U + 2.54, D - 2.54): yazi('SDA SCL', S + 11.6, y, .8)
yazi('SGP40', S + 3.81, 18.6, 1.4); yazi('BME280', M + 6.35, 18.6, 1.4); yazi('BH1750', L + 5.08, 18.6, 1.4)

# Veri yolları arka yüzde yatay, sütunlar ön yüzde dikey
YV, YC, YD = 12, 14, 16
G = .3
yol('+3V3', F, .6, (EX + 5.08, UST), (EX + 5.08, 2.9), (34, 2.9), (34, YV)); gecis('+3V3', 34, YV)
yol('GND', F, .6, (EX + 2.54, UST), (EX + 2.54, 1.4), (39.5, 1.4), (S + 2.54, 1.4), (S + 2.54, U))
yol('SDA', F, G, (EX + 2.54, ALT), (EX + 2.54, 28.8), (35, 28.8), (35, YD)); gecis('SDA', 35, YD)
yol('SCL', F, G, (EX + 5.08, ALT), (EX + 5.08, 27.6), (33.6, 27.6), (33.6, YC)); gecis('SCL', 33.6, YC)
yol('+3V3', B, .6, (34, YV), (L, YV)); yol('SCL', B, G, (33.6, YC), (L + 5.08, YC)); yol('SDA', B, G, (35, YD), (L + 7.62, YD))
for x in (S, M, M + 10.16, L): yol('+3V3', F, .5, (x, U), (x, D)); gecis('+3V3', x, YV)
for x in (M, L):
    yol('SCL', F, G, (x + 5.08, U), (x + 5.08, D)); gecis('SCL', x + 5.08, YC)
    yol('SDA', F, G, (x + 7.62, U), (x + 7.62, D)); gecis('SDA', x + 7.62, YD)
c, d = S + 5.08, S + 7.62   # SGP40: dış sıra SCL-SDA, iç sıra SDA-SCL
yol('SCL', F, .25, (c, U), (c - 1.27, U + 1.27), (c - 1.27, D - 1.27), (c, D)); gecis('SCL', c - 1.27, YC)
yol('SDA', F, .25, (d, U), (d + 1.27, U + 1.27), (d + 1.27, D - 1.27), (d, D)); gecis('SDA', d + 1.27, YD)
yol('SDA', F, .25, (c, U + 2.54), (c, D - 2.54)); gecis('SDA', c, YD)
yol('SCL', F, .25, (d, U + 2.54), (d, D - 2.54)); gecis('SCL', d, YC)

# Toprak yüzeyi yalnız sensör tarafında; anten çevresi ve yarık boş kalır
for k in (F, B):
    z = p.ZONE(b); z.SetLayer(k); z.SetNet(nets['GND']); o = z.Outline(); o.NewOutline()
    for x, y in ((36.5, .7), (W - .7, .7), (W - .7, H - .7), (36.5, H - .7)): o.Append(V(x, y))
    z.SetLocalClearance(mm(.25)); z.SetMinThickness(mm(.25)); z.SetPadConnection(p.ZONE_CONNECTION_THERMAL); z.SetThermalReliefGap(mm(.3)); z.SetThermalReliefSpokeWidth(mm(.4)); b.Add(z)
yer = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ortam-izleme.kicad_pcb')
b.Save(yer)
b = p.LoadBoard(yer)   # KiCad 7 yüzeyi yalnız dosyadan açılmış kartta doldurabiliyor
p.ZONE_FILLER(b).Fill(b.Zones())
b.Save(yer)
