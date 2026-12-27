"""Ham GLB -> parcalari adlandirilmis, metre olcekli, onu +Z'ye bakan GLB."""
import json,struct,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4}
class Glb:
    def __init__(s,f):
        b=open(f,"rb").read();L=struct.unpack("<I",b[12:16])[0];s.g=json.loads(b[20:20+L]);s.b=b[28+L:]
    def acc(s,i):
        a=s.g["accessors"][i];v=s.g["bufferViews"][a["bufferView"]];t=CT[a["componentType"]];n=NC[a["type"]];o=v.get("byteOffset",0)+a.get("byteOffset",0);st=v.get("byteStride",0);w=np.dtype(t).itemsize*n
        if st and st!=w:
            r=np.frombuffer(s.b,np.uint8,count=st*(a["count"]-1)+w,offset=o);idx=np.arange(a["count"])[:,None]*st+np.arange(w);d=r[idx].copy().view(t).reshape(-1,n)
        else:d=np.frombuffer(s.b,t,count=a["count"]*n,offset=o).reshape(-1,n)
        d=d.astype(np.float64) if t!=np.uint32 and a["type"]!="SCALAR" else d
        return d
def mat(n):
    if "matrix" in n:return np.array(n["matrix"]).reshape(4,4).T
    m=np.eye(4)
    if "rotation" in n:
        x,y,z,w=n["rotation"];m[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
    m[:3,:3]=m[:3,:3]*np.array(n.get("scale",[1,1,1]));m[:3,3]=n.get("translation",[0,0,0]);return m
def oku(f,atla=()):
    """[(ad, malzeme, P[t,3,3], N, UV)]"""
    G=Glb(f);g=G.g;R=[]
    def w(i,M):
        o=g["nodes"][i];M=M@mat(o)
        if "mesh" in o and o.get("name") not in atla:
            for p in g["meshes"][o["mesh"]]["primitives"]:
                A=p["attributes"];P=G.acc(A["POSITION"]);I=(G.acc(p["indices"]).ravel() if "indices" in p else np.arange(len(P))).astype(np.int64)
                N=G.acc(A["NORMAL"]) if "NORMAL" in A else np.zeros_like(P);U=G.acc(A["TEXCOORD_0"]) if "TEXCOORD_0" in A else np.zeros((len(P),2))
                P=P@M[:3,:3].T+M[:3,3];N=N@np.linalg.inv(M[:3,:3]);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
                R.append((o.get("name",""),g["materials"][p["material"]]["name"],P[I].reshape(-1,3,3),N[I].reshape(-1,3,3),U[I].reshape(-1,3,2)))
        for k in o.get("children",[]):w(k,M)
    for r in g["scenes"][0]["nodes"]:w(r,np.eye(4))
    return G,R
def yerlestir(R,boy,R3=np.eye(3),kutu=None):
    P=np.concatenate([(kutu(r) if kutu else r[2]).reshape(-1,3) for r in R if (kutu(r) if kutu else r[2]) is not None])@R3.T
    lo,hi=P.min(0),P.max(0);s=boy/(hi-lo)[2];o=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])
    return [(a,m,(p@R3.T-o)*s,n@R3.T,u) for a,m,p,n,u in R],s
class Parca:
    __slots__=("ad","mal","P","N","U","lo","hi","rol","grup","t")
def bol(R,eps=2e-4):
    out=[]
    for a,m,P,N,U in R:
        q=np.round(P.reshape(-1,3)/eps).astype(np.int64);_,iv=np.unique(q,axis=0,return_inverse=True);iv=iv.reshape(-1,3);n=iv.max()+1
        C=coo_matrix((np.ones(len(iv)*2),(np.r_[iv[:,0],iv[:,0]],np.r_[iv[:,1],iv[:,2]])),shape=(n,n));_,lab=connected_components(C,directed=False);t=lab[iv[:,0]]
        o=np.argsort(t,kind="stable");ts=t[o];cut=np.flatnonzero(np.diff(ts))+1
        for ix in np.split(o,cut):
            p=Parca();p.ad,p.mal=a,m;p.P,p.N,p.U=P[ix],N[ix],U[ix];p.lo=p.P.reshape(-1,3).min(0);p.hi=p.P.reshape(-1,3).max(0);p.rol=None;p.grup="GOVDE";out.append(p)
    return out
def tekerler(Ps,ipucu=None):
    """Daire bicimli, yere degen parcalardan dort teker merkezi"""
    c=[p for p in Ps if (ipucu is None or ipucu(p)) and .5<(p.hi-p.lo)[1]<.8 and abs((p.hi-p.lo)[1]-(p.hi-p.lo)[2])<.03 and p.lo[1]<.06 and (p.hi-p.lo)[0]<.4]
    T={}
    for ad,sx,sz in(("FL",1,1),("FR",-1,1),("RL",1,-1),("RR",-1,-1)):
        k=[p for p in c if np.sign((p.lo+p.hi)[0])==sx and np.sign((p.lo+p.hi)[2])==sz]
        if not k:print("TEKER YOK",ad);continue
        lo=np.min([p.lo for p in k],0);hi=np.max([p.hi for p in k],0);T[ad]=dict(m=(lo+hi)/2,R=(hi-lo)[1]/2,x0=lo[0],x1=hi[0])
    for p in Ps:
        for ad,t in T.items():
            if p.lo[0]<t["x0"]-.05 or p.hi[0]>t["x1"]+.05:continue
            v=p.P.reshape(-1,3);r=np.hypot(v[:,1]-t["m"][1],v[:,2]-t["m"][2])
            if r.max()<=t["R"]*1.012:p.grup="TEKER_"+ad;break
    return T
def yarim(p,t):
    v=p.P.reshape(-1,3);return np.hypot(v[:,1]-t["m"][1],v[:,2]-t["m"][2])/t["R"]
def yaz(f,Ps,T,ek,dokular=None,G=None):
    """grup/rol bazinda birlestir; dokular: {rol: kaynak malzeme adi}"""
    dokular=dokular or {};g=dict(asset=dict(version="2.0",generator="galeri-hazirlik",extras=ek.pop("asset")),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name="ARAC",children=[],extras=dict(galeri=ek))],meshes=[],materials=[],accessors=[],bufferViews=[],buffers=[{}]);B=bytearray();mi={}
    def bv(d,t=None):
        while len(B)%4:B.append(0)
        v=dict(buffer=0,byteOffset=len(B),byteLength=len(d));B.extend(d)
        if t:v["target"]=t
        g["bufferViews"].append(v);return len(g["bufferViews"])-1
    im={}
    def doku(i):
        t=G.g["textures"][i];s=t["source"]
        if s not in im:
            v=G.g["bufferViews"][G.g["images"][s]["bufferView"]];o=v.get("byteOffset",0);g.setdefault("images",[]).append(dict(mimeType=G.g["images"][s]["mimeType"],bufferView=bv(G.b[o:o+v["byteLength"]])));g.setdefault("textures",[]).append(dict(source=len(g["images"])-1));im[s]=len(g["textures"])-1
        return im[s]
    def malz(r):
        if r not in mi:
            m=dict(name=r)
            if r in dokular:
                k=json.loads(json.dumps(next(x for x in G.g["materials"] if x["name"]==dokular[r])));k["name"]=r;k.pop("extensions",None);k.pop("extras",None)
                for q in(k,k.get("pbrMetallicRoughness",{})):
                    for z,v in q.items():
                        if isinstance(v,dict) and "index" in v:v["index"]=doku(v["index"]);v.pop("extensions",None)
                m=k
            m["doubleSided"]=True
            g["materials"].append(m);mi[r]=len(g["materials"])-1
        return mi[r]
    K={}
    for p in Ps:K.setdefault(p.grup,{}).setdefault(p.rol,[]).append(p)
    say=0
    for gr,rs in sorted(K.items()):
        t=T.get(gr[6:]) if gr.startswith("TEKER_") else None;c=t["m"] if t else np.zeros(3);ch=[]
        g["nodes"].append(dict(name=gr,translation=[float(x) for x in c],children=ch));g["nodes"][0]["children"].append(len(g["nodes"])-1)
        if t:g["nodes"][-1]["extras"]=dict(R=float(t["R"]),en=float(t["x1"]-t["x0"]))
        for r,ps in sorted(rs.items()):
            P=np.concatenate([p.P for p in ps]).reshape(-1,3)-c;N=np.concatenate([p.N for p in ps]).reshape(-1,3);uv=r in dokular;V=np.c_[P,N].astype(np.float32)
            if uv:V=np.c_[V,np.concatenate([p.U for p in ps]).reshape(-1,2).astype(np.float32)]
            q,iv=np.unique(np.round(V,5),axis=0,return_inverse=True);q=q.astype(np.float32);I=iv.ravel().astype(np.uint32);t3=I.reshape(-1,3);ok=(t3[:,0]!=t3[:,1])&(t3[:,1]!=t3[:,2])&(t3[:,0]!=t3[:,2]);t3=t3[ok]
            _,u=np.unique(np.sort(t3,1),axis=0,return_index=True);t3=t3[np.sort(u)];say+=len(t3)
            def ac(d,ty,ct,**k):g["accessors"].append(dict(bufferView=bv(d.tobytes(),34963 if ct==5125 else 34962),componentType=ct,count=len(d) if d.ndim>1 else d.size,type=ty,**k));return len(g["accessors"])-1
            A=dict(POSITION=ac(q[:,:3],"VEC3",5126,min=q[:,:3].min(0).tolist(),max=q[:,:3].max(0).tolist()),NORMAL=ac(q[:,3:6],"VEC3",5126))
            if uv:A["TEXCOORD_0"]=ac(q[:,6:8],"VEC2",5126)
            g["meshes"].append(dict(name=gr+"."+r,primitives=[dict(attributes=A,indices=ac(t3.ravel(),"SCALAR",5125),material=malz(r))]));g["nodes"].append(dict(name=gr+"."+r,mesh=len(g["meshes"])-1));ch.append(len(g["nodes"])-1)
    while len(B)%4:B.append(0)
    g["buffers"][0]["byteLength"]=len(B);j=json.dumps(g).encode();j+=b" "*(-len(j)%4)
    open(f,"wb").write(struct.pack("<4sII",b"glTF",2,28+len(j)+len(B))+struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(B),b"BIN\0")+B)
    print(f,"ucgen",say,"grup",{k:{r:sum(len(p.P) for p in v) for r,v in rs.items()} for k,rs in K.items()})
