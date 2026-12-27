import json,struct,os
L=[];B=b""
for k in["sportage","corolla","juke","i30","bbs"]:d=open(k+".glb","rb").read();L.append(dict(ad=k,kutu="model",boy=len(d)));B+=d
for k in["sportage","corolla","juke","i30"]:
    f=f"resim/{k}.png"
    if os.path.exists(f):d=open(f,"rb").read();L.append(dict(ad=k,kutu="resim",boy=len(d)));B+=d
j=json.dumps(L).encode();open("galerim.paket","wb").write(b"GALERI1\n"+struct.pack("<I",len(j))+j+B);print(len(B)/1e6,"MB",len(L))
