from ortak import *
import sys
H="../glb/"
def ters(Ps):
    b=0
    for p in Ps:
        f=np.cross(p.P[:,1]-p.P[:,0],p.P[:,2]-p.P[:,0]);d=(f*p.N.sum(1)).sum(1)<0;b+=d.sum()
        if d.any():
            for A in("P","N","U"):
                a=getattr(p,A).copy();a[d]=a[d][:,[0,2,1]];setattr(p,A,a)
    return b
def koltuk(p):
    c=(p.lo+p.hi)/2;s=p.hi-p.lo
    return .3<c[1]<1.3 and -1.25<c[2]<.35 and p.hi[2]<.55 and p.lo[2]>-1.6 and s[1]>.12 and s[2]>.08 and s[0]>.12 and s[2]<1.1 and p.hi[1]<1.4
def kabin(p,x=.78,z0=-1.7,z1=1.0,y0=.25):
    return abs(p.lo[0])<x and abs(p.hi[0])<x and p.lo[2]>z0 and p.hi[2]<z1 and p.lo[1]>y0
def m_juke(p):
    m=p.mal.replace("M_2020_Nissan_Juke_","")
    return dict(Badges="krom",Black="parlak",BlackTrims="siyah",BlackTrims1="parlak",BrakeLights1="stop",BrakeLightsBase="farzemin",BrakeLightsGlass="stopcam",BrakeRotors="disk",BrakeRotors2="disk",Calipers="kaliper",ChromeTrims="krom",DRLs="far",DarkRed="stop",Default_Material="siyah",Exhausts="krom",FogLights="far",Grille1="parlak",HeadLightsBase="farzemin",HeadLightsGlass="farcam",Mirrors="ayna",Pearl_White="boya",Rims1="jant2",Rims2="jant",SignalLights="turuncu",SilverSkid="gumus",ThirdBrakeLights="stop",Tires="lastik",UnderCarrier="alt",Windows="cam").get(m,"plaka")
def m_cor(p):
    r=dict(Pintura="boya",Interno="ic",Vidros="cam",Vidros_Vermelhos="stopcam",Espelhos="ayna",Metal_Farol="farzemin",Metal_Farol_1="farzemin",Metal_Laranja="turuncu",Metal_Laranja_1="turuncu",Metal_Lanterna_Traseira="gumus",Metal_Preto="siyah",Metal_Preto_1="parlak",Metal_Vermelho="stop",Plastico="siyah",Plastico_1="ic",Pneu="lastik",Roda="jant",Roda_1="siyah",Cromado="krom",Freio="kaliper",Freio_Disco="disk").get(p.mal.replace("Carro_",""),"far")
    if p.grup!="GOVDE":return "jant2" if r=="krom" else r
    if r=="ic" and koltuk(p):r="doseme"
    return r
def m_i30(p):
    if p.grup!="GOVDE":
        if p.t[0]>.97:return None
        if p.t[0]>.68:return "lastik"
        if p.mal=="silver":return "jant" if p.t[1]>.6 else "disk"
        return "jant2" if p.t[1]<.12 else "kaliper"
    r=dict(Body="boya",glass="cam",chrome="krom",black="parlak",Material_0="siyah",material="siyah",grey="siyah",d_glass="farcam",light="far",r_glass="stopcam",interior="ic",plate="plaka",silver="gumus")[p.mal]
    if r in("ic","siyah") and kabin(p):r="doseme" if koltuk(p) else "ic"
    return r
def m_kia(p):
    if p.grup!="GOVDE":
        if p.mal=="auto_38":return "lastik" if p.t[0]>.6 else "jant2"
        return dict(sportagenq5_int3_014="jant" if p.t[1]>.7 else "jant2",sportagenq5_metallic_015="jant2",white_plastic="disk").get(p.mal,"kaliper")
    r=dict(FrontColor="far",M_0040_Peru="turuncu",M_0132_LightGray="boya",Translucent_Glass_Gray="farcam",auto_26="siyah",auto_3="siyah",auto_31="stop",auto_38="siyah",auto_41="farcam",red_glass="stopcam",sportagenq5_chassic_005="gumus",sportagenq5_int3_014="siyah",sportagenq5_lowbeamlx_001="far",sportagenq5_metallic_015="krom",sportagenq5_signal_Rlx_001="far",white_plastic="siyah",window="cam")[p.mal]
    if r=="siyah" and kabin(p,.82,-1.9,1.1,.3):r="doseme" if koltuk(p) else "ic"
    return r
Y=np.array([[0,0,1],[0,1,0],[-1,0,0.]])
A=dict(
 juke=("juke_hafif",(),4.21,np.eye(3),lambda p:"Tires" in p.mal,m_juke),
 corolla=("cor_us23",(),4.63,np.eye(3),lambda p:"Pneu" in p.mal,m_cor),
 i30=("i30",(),4.30,Y,None,m_i30),
 sportage=("sportage",("Object_119","Object_123","Object_132","Object_135"),4.54,np.eye(3),lambda p:p.mal=="auto_38",m_kia))
def bbs():
    G,R=oku(H+"bbs.glb");Ps=[]
    rol={"MainColor":"jant","SeconadryColor":"jant2"};k=[r for r in R if r[1]=="MainColor"][0][2].reshape(-1,3);lo,hi=k.min(0),k.max(0);c=(lo+hi)/2;c[0]=hi[0];s=2/(hi-lo)[1]
    for p in bol([(a,m,(P-c)*s,N,U) for a,m,P,N,U in R if m in rol]):p.rol=rol[p.mal];p.grup="JANT";Ps.append(p)
    ters(Ps);yaz("ham_bbs.glb",Ps,{},dict(asset=G.g["asset"]["extras"],tur="jant",kimlik="bbs"))
if __name__=="__main__":
    for k in sys.argv[1:]:
        if k=="bbs":bbs();continue
        f,at,boy,Q,ip,mm=A[k];G,R=oku(H+f+".glb",at);R,s=yerlestir(R,boy,Q);Ps=bol(R);T=tekerler(Ps,ip);t=ters(Ps)
        for p in Ps:
            if p.grup!="GOVDE":r=yarim(p,T[p.grup[6:]]);p.t=(r.min(),r.max())
            p.rol=mm(p)
        Ps=[p for p in Ps if p.rol]
        for p in Ps:
            c=(p.lo+p.hi)/2
            if p.rol=='cam' and abs(c[0])<.12 and c[2]>.15 and p.hi[0]-p.lo[0]>.9:p.rol='oncam'
        lo=np.min([p.lo for p in Ps],0);hi=np.max([p.hi for p in Ps],0)
        for ad,t_ in T.items():
            q=[p for p in Ps if p.grup=="TEKER_"+ad and p.rol=="jant"];t_["Rj"]=max(p.t[1] for p in q)*t_["R"]
        yaz(f"ham_{k}.glb",Ps,T,dict(asset=G.g["asset"]["extras"],tur="arac",kimlik=k,kutu=[lo.tolist(),hi.tolist()],teker={a:dict(m=t["m"].tolist(),R=float(t["R"]),x0=float(t["x0"]),x1=float(t["x1"]),Rj=float(t["Rj"])) for a,t in T.items()}));print("  ters",t)
