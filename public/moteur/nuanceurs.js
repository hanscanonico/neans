// Tous les nuanceurs de la maquette.
const COMMUN = `
uniform mat4 uVP; uniform vec3 uOeil, uSoleil, uSoleilC, uCiel, uBas, uFond; uniform float uAnnee, uNeige, uMois, uNuit, uTemps, uLampe, uVoile; uniform vec4 uBords;`;
const BRUIT = `
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float bruit(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float relief(vec2 p){ return bruit(p)*.55+bruit(p*2.13+7.)*.3+bruit(p*4.7+3.)*.15; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }`;
const LUMIERE = `
uniform sampler2DShadow uOmbre; uniform mat4 uOM; uniform float uBiais, uPasO; uniform sampler2D uLampes;
float ombre(vec3 p, vec3 n){ vec4 q=uOM*vec4(p+n*uBiais,1.); vec3 c=q.xyz*.5+.5; if(c.x<0.||c.y<0.||c.x>1.||c.y>1.||c.z>1.) return 1.; float s=0.; for(int i=0;i<4;i++){ vec2 d=vec2(float(i&1)-.5,float(i>>1)-.5)*1.7; s+=texture(uOmbre,vec3(c.xy+d*uPasO,c.z)); } return s*.25; }
float lampes(vec3 p){ return uLampe>0. ? texture(uLampes,(p.xy-uBords.xy)/uBords.zw).r*uLampe : 0.; }
vec3 eclaire(vec3 a, vec3 n, vec3 p, float ao, float l){ float d=max(dot(n,uSoleil),0.); d*=d>0.?ombre(p,n):0.; vec3 amb=mix(uBas,uCiel,n.z*.5+.5)*ao; return a*(amb+uSoleilC*d+vec3(1.,.66,.32)*l); }
vec4 sortie(vec3 c, float lueur, vec3 p){ float v=1.-exp(-length(p-uOeil)*uVoile*max(0.,1.-(p.z-380.)/170.)); c=mix(c,uFond,v*.85); c=1.-exp(-c*1.25); return vec4(pow(c,vec3(.4545)),lueur); }`;

// ——————————————————————————————— le sol
export const SOL_V = `${COMMUN}
in vec2 aZ; in vec4 aN; uniform ivec2 uGrille; uniform float uPas, uTranche; out vec3 vP; out vec3 vN;
void main(){ int i=gl_VertexID%uGrille.x, j=gl_VertexID/uGrille.x; float k=clamp((uAnnee-1882.)/2.,0.,1.); vec3 p=vec3(uBords.x+float(i)*uPas,uBords.y+float(j)*uPas,mix(aZ.x,aZ.y,k)); vec2 n=mix(aN.xy,aN.zw,k); vN=vec3(n,sqrt(max(.02,1.-dot(n,n)))); vP=p; gl_Position=uVP*vec4(p,1.); }`;
export const SOL_F = `${COMMUN}${BRUIT}${LUMIERE}
in vec3 vP; in vec3 vN; out vec4 o; uniform sampler2D uSolN, uSolL, uPlan; uniform float uFin;
float doux(float d){ float w=max(fwidth(d),.05); return clamp(.5-d/w,0.,1.); }
void main(){
  vec3 n=normalize(vN); vec2 uv=(vP.xy-uBords.xy)/uBords.zw, w=vP.xy+(vec2(bruit(vP.xy*.5),bruit(vP.xy*.5+40.))-.5)*3.; vec2 uw=(w-uBords.xy)/uBords.zw;
  vec4 s=texture(uSolN,uw); int c=int(s.r*255./28.+.5); float id=floor(s.g*255.+.5), bord=texture(uSolL,uv).b*25.5, r1=h1(vec2(id,3.)), r2=h1(vec2(id,9.));
  float g=relief(vP.xy*.055), fin=bruit(vP.xy*1.7), px=length(fwidth(vP.xy));
  float ete=smoothstep(3.2,5.2,uMois)*(1.-smoothstep(9.2,11.,uMois)), aut=smoothstep(8.6,10.,uMois)*(1.-smoothstep(10.9,11.9,uMois));
  vec3 pre=mix(lin(vec3(.53,.54,.37)),mix(lin(vec3(.40,.50,.28)),lin(vec3(.52,.575,.34)),r1),.35+.65*ete); pre=mix(pre,lin(vec3(.70,.70,.40)),smoothstep(6.3,8.,uMois)*ete*.35*r2);
  vec3 col;
  if(c==0) col=pre;
  else if(c==1){ // champs : labour, blé, colza, herbe
    float q=uAnnee<1966. ? floor(dot(w,vec2(cos(id*2.4),sin(id*2.4)))/13.) : 0., r=h1(vec2(id*7.+q,uAnnee<1966.?floor(uAnnee/3.):floor(uAnnee))); vec3 lab=lin(vec3(.50,.40,.31)), ble=lin(vec3(.80,.69,.42)), vert=lin(vec3(.43,.55,.29)), colza=lin(vec3(.88,.80,.26));
    float ju=smoothstep(5.6,7.,uMois)*(1.-smoothstep(8.,9.2,uMois)), pr=smoothstep(2.6,4.4,uMois)*(1.-smoothstep(5.8,7.,uMois)); col=mix(lab,vert,max(pr,r>.5?.75:.12)); col=mix(col,ble,ju*step(.25,r)); if(uAnnee>1974.&&r>.78) col=mix(col,colza,smoothstep(3.7,4.4,uMois)*(1.-smoothstep(5.,5.6,uMois))); if(uAnnee>1950.&&r<.3) col=mix(pre,vert,.4);
    float sil=sin(dot(w,vec2(cos(id*2.4),sin(id*2.4)))*2.2); col*=1.+.07*sil*smoothstep(1.2,.3,px); }
  else if(c==2){ float mort=smoothstep(1884.+20.*r1,1896.+20.*r1,uAnnee), b=smoothstep(1905.,1950.,uAnnee), an=(s.a-.5)*1.1, rg=.5+.5*sin(dot(vP.xy,normalize(vec2(-n.y,n.x)+.001)*mat2(cos(an),-sin(an),sin(an),cos(an)))*2.1); vec3 terre=lin(vec3(.62,.53,.40))*(.8+.4*r2), feu=mix(lin(vec3(.45,.36,.26)),mix(lin(vec3(.45,.58,.25)),lin(vec3(.78,.44,.18)),aut),max(ete,aut)); vec3 vig=mix(terre,feu,mix(.55,smoothstep(.35,.65,rg),smoothstep(1.6,.4,px))*.9); vec3 fr=mix(lin(vec3(.58,.58,.38)),lin(vec3(.42,.50,.30)),g); col=mix(vig,mix(fr,lin(vec3(.30,.36,.22)),b),mort); }
  else if(c==3) col=mix(lin(vec3(.40,.36,.26)),lin(vec3(.30,.38,.22)),.3+.7*ete);
  else if(c==4){ float st=.5+.5*sin(vP.z*1.15+3.*bruit(vP.xy*.05)), fi=bruit(vec2(vP.x*.5+vP.y*.5,vP.z*2.4)); col=mix(lin(vec3(.50,.48,.42)),lin(vec3(.76,.73,.65)),st*.45+.55*fi); col*=.62+.55*bruit(vec2((vP.x+vP.y)*.34,vP.z*.07)); col=mix(col,lin(vec3(.36,.41,.26)),smoothstep(.62,.84,n.z+.2*g)*.85); col*=.84+.3*bruit(vP.xy*.7+vP.z); }
  else if(c==5||c==8){ // jardins : des planches en travers de la parcelle, ou de l'herbe
    float an=s.a*3.14159; vec2 e=vec2(cos(an),sin(an)), q=vec2(dot(vP.xy,e),dot(vP.xy,vec2(-e.y,e.x))); bool la=c==5||uAnnee>1880.+id; if(!la) col=pre;
    else { float r=h1(vec2(id*3.,floor(q.y/9.+r1*7.))), y=q.y/1.6+r2*5., k=floor(y), f=abs(fract(y)-.5), pot=c==5?(uAnnee<1965.?.66:.2):.14; vec3 lb=lin(vec3(.47,.39,.30)), vt=mix(lin(vec3(.35,.48,.23)),lin(vec3(.54,.59,.31)),h1(vec2(k,id))), pn=mix(lb,vt,clamp(max(ete,.24)*(.3+1.1*h1(vec2(k*3.,id+2.))),0.,1.)); pn=mix(pn,lin(vec3(.61,.54,.43)),smoothstep(.34,.43,f)*.6*smoothstep(1.1,.35,px)); col=r<pot?pn:pre*(.92+.16*r); col*=1.-.38*smoothstep(.9,.2,bord); } }
  else if(c==6) col=mix(lin(vec3(.66,.64,.55)),pre,.45+.5*g);
  else col=mix(lin(vec3(.55,.56,.36)),lin(vec3(.36,.44,.26)),smoothstep(1890.,1960.,uAnnee)*.8+.2*g);
  col*=.80+.28*g+.16*fin; if(c<2) col*=1.-.24*smoothstep(1.4,.3,bord)*(uAnnee<1966.?1.:.7);
  col=mix(col,lin(vec3(.80,.78,.72)),smoothstep(.80,.62,n.z)*.55*step(vP.z,900.)*(c==3||c==2?.35:.0));
  // rues, chemins, cours
  vec4 pl=texture(uPlan,uv); float rue=(pl.r*255.-128.)*.1, che=(pl.g*255.-128.)*.1, pied=pl.b, t=0.;
  vec3 terre=lin(vec3(.76,.68,.55)), pave=lin(vec3(.62,.59,.54)), bitume=lin(vec3(.50,.50,.52)); float bit=smoothstep(1922.,1938.,uAnnee), ville=smoothstep(620.,420.,length(vP.xy-vec2(30.,0.)));
  float kc=doux(-che); vec3 cc=mix(terre,lin(vec3(.66,.62,.56)),.4*bit)*(.86+.24*fin); col=mix(col,cc,kc*.92); t=max(t,kc);
  float kr=doux(-rue); vec3 cr=mix(mix(terre,pave,ville),bitume,bit); cr*=.88+.2*fin*(1.-.6*bit); float trot=step(1870.,uAnnee)*ville+smoothstep(1950.,1965.,uAnnee)*.7; cr=mix(cr,lin(vec3(.72,.70,.66)),doux(rue-1.25)*min(1.,trot)); cr*=1.-.35*doux(abs(rue-1.25)-.09)*min(1.,trot)*smoothstep(.7,.15,px); col=mix(col,cr,kr); t=max(t,kr);
  float ne=uNeige*smoothstep(.45,.8,n.z+.25*g)*(1.-.8*t*step(1.,uNeige*3.)); ne*=smoothstep(.25,.6,uNeige+.6*g); col=mix(col,vec3(.86,.89,.95),ne*(c==3?.55:.95));
  float ao=(1.-.55*pied)*(c==3?.78:1.); vec3 l=eclaire(col,n,vP,ao,lampes(vP)); o=sortie(l,0.,vP); }`;
// les quatre coupes du bloc et le dessous
export const COUPE_V = `${COMMUN}
in vec4 aP; in vec3 aM; out vec3 vP; flat out vec3 vN; out float vH; void main(){ vP=aP.xyz; vN=aM; vH=aP.w; gl_Position=uVP*vec4(aP.xyz,1.); }`;
export const COUPE_F = `${COMMUN}${BRUIT}${LUMIERE}
in vec3 vP; flat in vec3 vN; in float vH; out vec4 o;
void main(){ float u=vP.x*abs(vN.y)+vP.y*abs(vN.x), z=vP.z+6.*sin(u*.0035+1.)+3.*sin(u*.011), k=z*.16, f=fract(k), b=h1(vec2(floor(k),2.)); vec3 c=mix(lin(vec3(.80,.76,.67)),lin(vec3(.62,.60,.56)),b); c=mix(c,lin(vec3(.52,.53,.55)),step(.72,b)*.8); c*=.86+.18*bruit(vec2(u*.06,z*1.4)); c*=1.-.3*smoothstep(.07,.0,min(f,1.-f)); c=mix(c,lin(vec3(.42,.33,.24)),smoothstep(4.5,1.5,vH)); c=mix(c,lin(vec3(.20,.17,.14)),step(vP.z,344.)); o=sortie(eclaire(c,vN,vP,.9,0.),0.,vP); }`;
export const TABLE_V = `${COMMUN}
in vec2 aP; out vec3 vP; void main(){ vP=vec3(aP*9000.,336.); gl_Position=uVP*vec4(vP,1.); }`;
export const TABLE_F = `${COMMUN}${LUMIERE}
in vec3 vP; out vec4 o; void main(){ vec2 c=uBords.xy+uBords.zw*.5, q=abs(vP.xy-c)-uBords.zw*.5; float d=length(max(q,0.)), a=exp(-d/150.)*.42+exp(-d/600.)*.16; float s=ombre(vP,vec3(0,0,1)); vec3 f=pow(uFond,vec3(1.)); vec3 k=f*(1.-a)*(mix(1.,.80+.20*s,exp(-d/2600.)*(1.-uNuit))); k=mix(k,f,smoothstep(2500.,7200.,d)); k=1.-exp(-k*1.25); o=vec4(pow(k,vec3(.4545)),0.); }`;

// ——————————————————————————————— l'eau
export const EAU_V = `${COMMUN}
in vec3 aP; in vec3 aU; uniform float uCrue; out vec3 vP; out vec3 vU; void main(){ vP=aP+vec3(0,0,aU.z>2.?0.:uCrue); vU=aU; gl_Position=uVP*vec4(vP,1.); }`;
export const EAU_F = `${COMMUN}${BRUIT}${LUMIERE}
in vec3 vP; in vec3 vU; out vec4 o; uniform sampler2D uPlan; uniform float uCrue;
void main(){ if(vP.x<uBords.x||vP.y<uBords.y||vP.x>uBords.x+uBords.z||vP.y>uBords.y+uBords.w) discard; vec2 uv=(vP.xy-uBords.xy)/uBords.zw; float a=(texture(uPlan,uv).a*255.-128.)*.1; float t=uTemps*.8; vec2 q=vec2(vU.x*.18-t*.32,vU.y*.42); float r=bruit(q*2.)+.5*bruit(q*5.3-t*.4); vec3 n=normalize(vec3((bruit(q*3.+3.)-.5)*.22,(bruit(q*3.+13.)-.5)*.22,1.)); vec3 v=normalize(uOeil-vP); float fr=.04+.8*pow(1.-max(dot(n,v),0.),4.); vec3 prof=mix(lin(vec3(.42,.48,.38)),lin(vec3(.17,.27,.23)),smoothstep(.5,6.,a)); prof=mix(prof,lin(vec3(.55,.46,.33)),smoothstep(.6,3.,uCrue)*.85); vec3 c=eclaire(prof,n,vP,1.,lampes(vP)*.6); c=mix(c,uCiel*.9+uFond*.35,fr); vec3 h=normalize(v+uSoleil); c+=uSoleilC*pow(max(dot(n,h),0.),220.)*.7*ombre(vP,n); float ec=smoothstep(.4,1.,vU.z<1.5?vU.z:0.)*smoothstep(.35,.75,r)+smoothstep(.9,.1,a)*.10*r*step(uCrue,.4); c=mix(c,(uCiel+uSoleilC*.6)*.9,clamp(ec,0.,.85)); o=sortie(c,0.,vP); }`;

// ——————————————————————————————— les bâtiments
export const BATI_V = `${COMMUN}
in vec4 aP; in vec3 aN; in uint aM; in vec2 aU; in uvec4 aI; in uvec2 aS; out vec3 vP; out vec3 vN; out vec2 vU; flat out int vM; flat out vec4 vB; flat out ivec2 vI; flat out vec4 vE; uniform highp sampler2D uEtat;
void main(){ float de=float(aI.y)/16., a=float(aI.z)/16., k=smoothstep(de,de+.9,uAnnee)*(1.-smoothstep(a-.6,a+.2,uAnnee)); vec3 p=aP.xyz; p.z-=max(0.,aP.w)*(1.-k); vP=p; vN=aN; vU=aU; vM=int(aM); vB=vec4(float(aI.w)*.01,float(aS.y),float(aS.x)/255.,k); vI=ivec2(int(aI.x),int(aS.x)); vE=aI.x<16384u?texelFetch(uEtat,ivec2(int(aI.x)&63,int(aI.x)>>6),0):vec4(0.); gl_Position=k<.004?vec4(2.,2.,2.,1.):uVP*vec4(p,1.); }`;
export const BATI_F = `${COMMUN}${BRUIT}${LUMIERE}
in vec3 vP; in vec3 vN; in vec2 vU; flat in int vM; flat in vec4 vB; flat in ivec2 vI; flat in vec4 vE; out vec4 o; uniform float uHeure;
float px; float plein(float d){ return clamp(.5-d/max(px,.03),0.,1.); } float rect(vec2 p, vec2 c, vec2 t){ vec2 q=abs(p-c)-t; return max(q.x,q.y); }
vec3 pal(float r){ vec3 A[10]=vec3[10](vec3(.86,.80,.69),vec3(.90,.85,.76),vec3(.80,.73,.61),vec3(.92,.88,.81),vec3(.84,.74,.58),vec3(.76,.71,.62),vec3(.88,.78,.64),vec3(.83,.77,.70),vec3(.90,.81,.62),vec3(.82,.68,.55)); return lin(A[int(r*9.99)]); }
vec3 neuf(float r){ vec3 A[8]=vec3[8](vec3(.95,.93,.88),vec3(.93,.88,.78),vec3(.96,.95,.93),vec3(.92,.84,.70),vec3(.89,.86,.82),vec3(.94,.86,.76),vec3(.86,.83,.78),vec3(.95,.90,.82)); return lin(A[int(r*7.99)]); }
vec3 volet(float r){ vec3 A[9]=vec3[9](vec3(.42,.53,.55),vec3(.58,.33,.27),vec3(.36,.47,.38),vec3(.55,.48,.40),vec3(.62,.67,.68),vec3(.30,.38,.47),vec3(.68,.62,.52),vec3(.45,.30,.24),vec3(.40,.50,.42)); return lin(A[int(r*8.99)]); }
vec3 devanture(float r){ vec3 A[7]=vec3[7](vec3(.16,.34,.30),vec3(.55,.16,.14),vec3(.14,.22,.40),vec3(.72,.56,.22),vec3(.36,.20,.14),vec3(.22,.24,.22),vec3(.48,.56,.50)); return lin(A[int(r*6.99)]); }
void main(){
  vec3 n=normalize(vN); vec2 u=vU; float L=vB.x, niv=vB.y, sd=vB.z, lum=0., ao=1.; px=max(length(fwidth(u)),.001); vec3 c; int m=vM; float id=float(vI.x), loin=smoothstep(.5,1.7,px), f1=bruit(u*1.9+id), f2=bruit(u*.35+id*3.); vec3 feu=uAnnee<1893.?vec3(1.,.50,.18)*.55:uAnnee<1950.?vec3(1.,.62,.28)*.85:vec3(1.,.74,.42);
  if(m<=2||m==5||m==6||m==7){
    bool vieux=m<=2, us=m==7, bl=m==6; vec3 mur=vieux?pal(sd):bl?mix(lin(vec3(.88,.86,.82)),lin(vec3(.80,.74,.66)),sd):us?lin(vec3(.80,.74,.64)):neuf(sd); float vieil=vieux?1.:smoothstep(0.,60.,uAnnee-1930.)*.4; if(m==1||m==2) mur=mix(mur,lin(vec3(.70,.67,.60)),.45); mur*=.86+.16*f1+.10*f2*vieil; mur*=mix(1.,.80,smoothstep(1.3,0.,u.y)*vieil);
    float h0=vieux?3.3:us?4.2:2.8, he=vieux?2.95:us?3.6:2.8, pas0=vieux?2.7:us?3.7:bl?3.1:3.3, nb=max(1.,floor((L-.4)/pas0)), pas=L/nb, ix=floor(u.x/pas), x=u.x-(ix+.5)*pas, et=u.y<h0?0.:1.+floor((u.y-h0)/he), y=et<.5?u.y:u.y-h0-(et-1.)*he; vec2 q=vec2(x,y); float r=h1(vec3(ix,et,id*1.7)), rb=h1(vec2(id,7.));
    c=mur; bool ok=et<niv+(m==2?.0:.0)&&u.x>0.&&u.x<L; if(m==2) ok=ok&&r<.38&&nb>1.5; if(m==1) ok=ok&&r<.78; float allume=step(h1(vec3(ix+.5,et+floor(uTemps/40.+r*9.)*.0,id)),vE.r)*uNuit;
    if(vieux&&niv>0.){ float ch=plein(abs(abs(u.x-L*.5)-(L*.5-.22))-.2)*step(m==0?.0:2.,1.); c=mix(c,lin(vec3(.80,.77,.70)),ch*.55*step(.35,rb)); float co=plein(abs(u.y-h0+.12)-.09); c=mix(c,lin(vec3(.82,.79,.72)),co*.5*step(.5,rb)*float(m==0)); }
    if(ok){
      float hw=vieux?.47:us?1.25:bl?.85:.70+.3*step(.6,r), y0=vieux?.95:us?1.:bl?.75:.9, y1=vieux?2.45:us?3.2:2.15; bool porte=et<.5&&m!=1&&abs(ix-floor(nb*fract(rb*7.3)))<.5&&!us; if(porte){ y0=.02; y1=vieux?2.3:2.1; hw=.52; } bool bou=et<.5&&m==0&&vE.g>0.&&vieux;
      if(bou){ vec3 dv=devanture(fract(vE.g*37.)); float z=plein(rect(u,vec2(L*.5,1.55),vec2(L*.5-.35,1.5))); c=mix(c,dv*(.85+.2*f1),z); float vt=plein(rect(q,vec2(0.,1.35),vec2(pas*.5-.22,.88))); float ouv=step(8.,uHeure)*step(uHeure,19.); vec3 vi=mix(lin(vec3(.30,.36,.38)),feu*1.3,uNuit*ouv); c=mix(c,vi,vt); lum=max(lum,vt*uNuit*ouv*.8); float en=plein(rect(u,vec2(L*.5,2.72),vec2(L*.5-.5,.2))); c=mix(c,dv*1.5+.03,en); }
      else { float ca=plein(rect(q,vec2(0.,(y0+y1)*.5),vec2(hw+.17,(y1-y0)*.5+.17))); c=mix(c,vieux?lin(vec3(.83,.80,.73)):us?lin(vec3(.62,.36,.26)):mur*1.08,ca*(vieux?.8:.9)*(1.-.3*loin));
        float vt=plein(rect(q,vec2(0.,(y0+y1)*.5),vec2(hw,(y1-y0)*.5))); bool ferme=vieux&&uNuit>.3&&h1(vec3(ix,et,id+5.))<.42&&!porte; vec3 vi=lin(vec3(.21,.23,.25))*(.7+.5*r)+uCiel*.045; if(porte) vi=volet(h1(vec2(id,21.)))*.8; vec3 li=feu; if(uAnnee>1965.&&r>.80&&allume>0.) li=vec3(.55,.72,1.)*.8; float al=porte?0.:allume*(ferme?.16:1.); vi=mix(vi,li*(.75+.5*r),al); if(ferme) vi=mix(volet(h1(vec2(id,21.))),li*.5,al); c=mix(c,vi,vt); lum=max(lum,vt*al*.95);
        if(!ferme&&!porte){ float cr=max(plein(abs(q.x)-.035),max(plein(abs(q.y-y0-(y1-y0)*.35)-.03),plein(abs(q.y-y0-(y1-y0)*.7)-.03))); c=mix(c,lin(vec3(.90,.89,.86))*mix(1.,.45,uNuit*.8),cr*vt*(1.-loin)*(vieux?1.:.6)); }
        if(vieux&&!porte&&!ferme&&rb<.86&&m==0){ float vo=plein(rect(vec2(abs(q.x),q.y),vec2(hw+.28,(y0+y1)*.5),vec2(.23,(y1-y0)*.5))); c=mix(c,volet(h1(vec2(id,21.)))*(.9+.15*step(.5,fract(q.y*7.))*(1.-loin)),vo); }
        if(bl&&et>.5&&mod(ix,3.)<1.){ float ba=plein(rect(q,vec2(0.,.5),vec2(pas*.45,.5))); c=mix(c,mix(lin(vec3(.70,.76,.78)),lin(vec3(.85,.70,.52)),step(.5,sd)),ba); } }
      ao=mix(1.,.86,plein(rect(q,vec2(0.,y1-.08),vec2(hw,.12)))); } }
  else if(m==3||m==9){ vec3 A=m==9?mix(lin(vec3(.40,.43,.48)),lin(vec3(.48,.50,.53)),sd):mix(mix(lin(vec3(.47,.31,.24)),lin(vec3(.57,.39,.29)),sd),lin(vec3(.42,.32,.27)),step(.66,fract(sd*7.))); if(m==3&&uAnnee>1955.&&fract(sd*13.)>.72) A=lin(vec3(.62,.37,.27)); float rg=fract(u.y/.33), co=fract(u.x/.22+.5*mod(floor(u.y/.33),2.)); c=A*(.80+.22*f1+.18*f2); c*=1.-.28*smoothstep(.22,.0,rg)*(1.-smoothstep(.12,.4,px)); c*=1.-.14*smoothstep(.12,.0,co)*(1.-smoothstep(.06,.2,px)); c=mix(c,lin(vec3(.42,.45,.28)),smoothstep(.62,.9,f2+.15*f1)*.35*(m==3?1.:.3)); }
  else if(m==4){ vec2 k=vec2(u.x*.9+.5*mod(floor(u.y*2.1),2.),u.y*2.1); vec2 f=fract(k); c=lin(vec3(.74,.71,.63))*(.78+.3*h1(floor(k)+id)+.12*f1); c*=1.-.25*max(smoothstep(.1,.0,min(f.x,1.-f.x)*1.1),smoothstep(.14,.0,min(f.y,1.-f.y)))*(1.-smoothstep(.1,.4,px)); }
  else if(m==8){ vec2 k=vec2(abs(u.x),u.y)*vec2(.62,.5); vec2 g=vec2(k.x+k.y,k.x-k.y), f=abs(fract(g)-.5); float t=mod(floor(g.x)+floor(g.y),3.); vec3 A=t<1.?lin(vec3(.80,.60,.24)):t<2.?lin(vec3(.52,.20,.16)):lin(vec3(.24,.38,.30)); c=mix(A,lin(vec3(.20,.17,.15)),smoothstep(.40,.48,max(f.x,f.y))); c*=.85+.3*f1; }
  else if(m==10) c=mix(lin(vec3(.48,.38,.29)),lin(vec3(.60,.52,.43)),sd)*(.78+.3*bruit(vec2(u.x*5.,u.y*.6)+id))*(1.-.2*smoothstep(.12,0.,fract(u.x/.24))*(1.-smoothstep(.08,.3,px)));
  else if(m==11) c=mix(lin(vec3(.66,.70,.72)),lin(vec3(.52,.60,.56)),sd)*(.92+.08*step(.5,fract(u.x*1.4))*(1.-loin)+.1*f2);
  else if(m==12) c=lin(vec3(.60,.59,.57))*(.85+.25*f1);
  else if(m==13){ vec2 k=vec2(u.x*3.2+.5*mod(floor(u.y*8.),2.),u.y*8.); vec2 f=fract(k); c=lin(vec3(.66,.38,.28))*(.82+.25*h1(floor(k))); c=mix(c,lin(vec3(.72,.66,.58)),max(smoothstep(.1,0.,f.x),smoothstep(.16,0.,f.y))*(1.-smoothstep(.04,.14,px))*.6); }
  else if(m==14||m==16){ float r=h1(floor(u/vec2(1.6,1.3))+id); c=lin(vec3(.34,.42,.47))*(.75+.4*r)+uCiel*.12; float al=step(r,.15+vE.r)*uNuit; if(m==16) al=uNuit*step(8.,uHeure)*step(uHeure,20.)*step(u.y,4.2); c=mix(c,feu*1.1,al*.8); lum=al*.7; c=mix(c,vec3(.45),max(plein(abs(fract(u.x/1.6)-.5)*-1.6+.76),0.)*.4*(1.-loin)); if(m==16&&u.y>4.4) c=lin(vec3(.80,.25,.18)); }
  else if(m==15) c=mix(pal(sd),lin(vec3(.86,.83,.77)),.5)*(.84+.2*f1+.1*f2);
  else if(m==17) c=vec3(.03,.028,.026);
  else if(m==18) c=lin(vec3(.93,.92,.88))*(.92+.1*f1);
  else if(m==19){ vec2 k=(u/vec2(L,L)-.5)*2.; float R=length(k), H=uHeure/12.*6.2832, M=fract(uHeure)*6.2832; vec2 a=vec2(sin(H),cos(H)), b=vec2(sin(M),cos(M)); c=lin(vec3(.95,.93,.86)); float gr=step(.72,R)*step(R,.9)*step(.75,abs(cos(atan(k.y,k.x)*6.))); float ai=step(abs(dot(k,vec2(-a.y,a.x))),.07)*step(0.,dot(k,a))*step(dot(k,a),.5)+step(abs(dot(k,vec2(-b.y,b.x))),.05)*step(0.,dot(k,b))*step(dot(k,b),.76); c=mix(c,vec3(.02),clamp(gr+ai,0.,1.)); if(R>1.) c=lin(vec3(.75,.72,.65)); lum=uNuit*.5*step(R,1.)*step(1893.,uAnnee); c+=c*lum; }
  else if(m==20) c=lin(vec3(.22,.36,.30));
  else if(m==22){ float a=abs(abs(u.x)-.74); c=lin(vec3(.60,.56,.51))*(.75+.4*bruit(u*6.)); c=mix(c,lin(vec3(.38,.30,.24)),step(fract(u.y/.62),.4)*step(abs(u.x),1.3)*(1.-smoothstep(.15,.4,px))); c=mix(c,lin(vec3(.66,.64,.62)),plein(a-.07)); }
  else if(m==23){ vec3 A[8]=vec3[8](vec3(.88,.88,.87),vec3(.25,.27,.30),vec3(.60,.62,.65),vec3(.62,.14,.13),vec3(.18,.30,.52),vec3(.92,.90,.82),vec3(.36,.42,.36),vec3(.82,.66,.25)); c=lin(A[vI.y&7]); }
  else c=lin(vec3(.58,.48,.36))*(.8+.3*f1);
  float ne=uNeige*smoothstep(.25,.62,n.z)*smoothstep(.15,.5,uNeige+.5*f2-.1); c=mix(c,vec3(.88,.91,.97),ne*.96*step(lum,.01)); if(m<=2||m>=4&&m<=7) ao*=mix(.72,1.,clamp(u.y/2.4,0.,1.));
  vec3 l=eclaire(c,n,vP,ao,lampes(vP)*clamp(1.-u.y*.09,.1,1.)*(m==3?.15:1.)); l=mix(l,c*1.4,lum); l+=vE.b*(vec3(.75,.16,.10)*.55+l*.8); o=sortie(l,lum*.85,vP); }`;
export const OMBRE_BATI_V = `
uniform mat4 uVP; uniform float uAnnee; in vec4 aP; in vec3 aN; in uint aM; in vec2 aU; in uvec4 aI; in uvec2 aS; void main(){ float de=float(aI.y)/16., a=float(aI.z)/16., k=smoothstep(de,de+.9,uAnnee)*(1.-smoothstep(a-.6,a+.2,uAnnee)); vec3 p=aP.xyz; p.z-=max(0.,aP.w)*(1.-k); gl_Position=k<.004?vec4(2.,2.,2.,1.):uVP*vec4(p,1.); }`;
export const RIEN_F = `void main(){}`;

// ——————————————————————————————— les arbres
export const ARBRE_V = `${COMMUN}
in vec4 aP; in vec3 aN; in vec4 iA; in vec4 iB; out vec3 vP; out vec3 vN; out vec3 vL; flat out vec4 vT; uniform float uType, uHiver;
void main(){ float ag=uAnnee-iB.x, k=iB.x<1500.?1.:smoothstep(-1.,32.,ag); k*=iB.y>0.?1.-smoothstep(iB.y-1.,iB.y+1.,uAnnee):1.; float s=iA.w*mix(.25,1.,k)*step(.02,k), a=iB.z*6.283, c=cos(a), d=sin(a); vec3 p=aP.xyz; p.xy*=.86+.28*fract(iB.z*7.); p.z*=.84+.32*fract(iB.z*13.); vL=p; vec3 q=vec3(p.x*c-p.y*d,p.x*d+p.y*c,p.z)*s; vN=vec3(aN.x*c-aN.y*d,aN.x*d+aN.y*c,aN.z); vP=iA.xyz+q; vT=vec4(aP.w,iB.z,uType,k); gl_Position=k<.02?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.); }`;
export const ARBRE_F = `${COMMUN}${BRUIT}${LUMIERE}
in vec3 vP; in vec3 vN; in vec3 vL; flat in vec4 vT; out vec4 o; uniform float uHiver;
void main(){ int t=int(vT.z+.5); float r=vT.y, px=length(fwidth(vP)); vec3 n=normalize(vN); float g=h1(floor(vP*2.6)), g2=bruit(vP.xy*.8+vP.z*.7); bool cad=t!=1&&t!=5; vec3 c;
  if(vT.x>.5) c=lin(vec3(.40,.33,.26));
  else { float aut=smoothstep(8.4+r,9.8+r,uMois)*(1.-smoothstep(10.7,11.5,uMois)), pri=smoothstep(3.1,4.,uMois)*(1.-smoothstep(4.6,5.8,uMois)); vec3 v=t==1?mix(lin(vec3(.20,.32,.24)),lin(vec3(.27,.38,.26)),r):t==5?lin(vec3(.20,.30,.20)):t==2?mix(lin(vec3(.52,.60,.40)),lin(vec3(.58,.66,.46)),r):mix(lin(vec3(.30,.44,.20)),lin(vec3(.47,.56,.26)),r); if(cad){ v=mix(v,lin(vec3(.60,.72,.34)),pri*.7); v=mix(v,mix(lin(vec3(.72,.48,.18)),lin(vec3(.56,.28,.16)),fract(r*5.)),aut); if(t==3) v=mix(v,lin(vec3(.95,.90,.90)),smoothstep(3.3,3.8,uMois)*(1.-smoothstep(4.4,4.8,uMois))*.8); float nu=uHiver; v=mix(v,mix(lin(vec3(.45,.39,.34)),lin(vec3(.53,.46,.39)),r),nu); if(nu>.4&&px<.9&&h1(floor(vP*(px<.25?6.:3.)))<.42*nu) discard; } c=v*(.66+.5*g*(1.-smoothstep(.25,.9,px))+.25*g2); n=normalize(n+(vec3(g,g2,h1(floor(vP*3.1)))-.5)*.5); }
  float ne=uNeige*smoothstep(.05,.6,n.z)*(cad?.45*(1.-uHiver)+.35:.85); c=mix(c,vec3(.86,.89,.95),ne); float ao=mix(.55,1.,clamp(vL.z/7.,0.,1.)); vec3 l=eclaire(c,n,vP,ao,lampes(vP)*.5); if(cad||t==1) l+=c*uSoleilC*.10*max(0.,.5-.5*dot(n,uSoleil)); o=sortie(l,0.,vP); }`;
export const OMBRE_ARBRE_V = `
uniform mat4 uVP; uniform float uAnnee, uType; in vec4 aP; in vec3 aN; in vec4 iA; in vec4 iB; void main(){ float ag=uAnnee-iB.x, k=iB.x<1500.?1.:smoothstep(-1.,32.,ag); k*=iB.y>0.?1.-smoothstep(iB.y-1.,iB.y+1.,uAnnee):1.; float s=iA.w*mix(.25,1.,k)*step(.02,k), a=iB.z*6.283, c=cos(a), d=sin(a); vec3 p=aP.xyz; p.xy*=.86+.28*fract(iB.z*7.); p.z*=.84+.32*fract(iB.z*13.); vec3 q=vec3(p.x*c-p.y*d,p.x*d+p.y*c,p.z)*s; gl_Position=k<.02?vec4(2.,2.,2.,1.):uVP*vec4(iA.xyz+q,1.); }`;

// ——————————————————————————————— les gens, les bêtes, les voitures, les trains : de petites boîtes articulées
export const GENS_V = `${COMMUN}
in vec4 aP; in vec3 aN; in vec4 iA; in vec4 iB; in vec4 iC; out vec3 vP; out vec3 vN; flat out vec3 vC; flat out float vL; uniform float uGrand;
void main(){ float c=cos(iB.x), d=sin(iB.x), pas=sin(uTemps*7.+iB.y*6.28)*iB.w; vec3 p=aP.xyz*vec3(iC.w,iC.w,1.); float part=aP.w; if(part<1.5) p.x+=(part<.5?1.:-1.)*pas*.34*(1.-clamp(p.z/.85,0.,1.)); p*=iB.z*uGrand; vec3 q=vec3(p.x*c-p.y*d,p.x*d+p.y*c,p.z); vN=vec3(aN.x*c-aN.y*d,aN.x*d+aN.y*c,aN.z); vP=iA.xyz+q; vC=part>3.5?vec3(.74,.56,.44):part>2.5?iC.xyz*.7:part<1.5?iC.xyz*.45:iC.xyz; vL=iA.w; gl_Position=uVP*vec4(vP,1.); }`;
export const GENS_F = `${COMMUN}${LUMIERE}
in vec3 vP; in vec3 vN; flat in vec3 vC; flat in float vL; out vec4 o; void main(){ vec3 l=eclaire(vC,normalize(vN),vP,.95,lampes(vP)); l=mix(l,vec3(1.,.25,.12)*1.6,vL*.75); o=sortie(l,vL*.4,vP); }`;
export const BOITE_V = `${COMMUN}
in vec3 aP; in vec3 aN; in vec4 iA; in vec4 iB; in vec4 iC; out vec3 vP; out vec3 vN; flat out vec4 vC; out vec3 vL;
void main(){ float c=cos(iB.x), d=sin(iB.x); vL=aP*iB.yzw; vec3 p=vL; float t=iA.w; vec3 q=vec3(p.x*c-p.y*d,p.x*d+p.y*c,p.z+p.x*t); vN=vec3(aN.x*c-aN.y*d,aN.x*d+aN.y*c,aN.z); vP=iA.xyz+q; vC=iC; gl_Position=uVP*vec4(vP,1.); }`;
export const BOITE_F = `${COMMUN}${LUMIERE}
in vec3 vP; in vec3 vN; flat in vec4 vC; in vec3 vL; out vec4 o; void main(){ vec3 c=vC.rgb; float l=0.; if(vC.a>.5&&vC.a<1.5){ float v=step(1.7,vL.z)*step(vL.z,2.7)*step(.25,abs(fract(vL.x*.5)-.5)*1.4)*step(abs(vN.z),.5); c=mix(c,vec3(.10,.13,.16),v); l=v*uNuit; c=mix(c,vec3(1.,.8,.5),l); } else if(vC.a>1.5){ float s=sin(vL.x*3.1+vL.y*2.3)*sin(vL.z*4.+vL.x); c=mix(c,vec3(.80,.77,.72),step(.12,s)); } vec3 e=eclaire(c,normalize(vN),vP,.9,lampes(vP)); o=sortie(mix(e,c,l),l*.7,vP); }`;
// ——————————————————————————————— fumées, réverbères, pluie et neige
export const PUFF_V = `${COMMUN}
in vec4 iA; in vec4 iB; uniform float uEch; out float vA; flat out vec3 vC; flat out float vG; void main(){ float t=fract(uTemps*iB.x+iB.y); vec3 p=iA.xyz; if(iB.w<.5) p+=vec3(t*7.+sin(t*5.+iB.y*20.)*.7,t*3.,t*15.); vC=iB.w<.5?vec3(.86,.87,.90):vec3(1.,.74,.40); vG=iB.w; vA=iB.w<.5?iB.z*sin(t*3.1416)*.34:iB.z; gl_Position=uVP*vec4(p,1.); gl_PointSize=clamp((iB.w<.5?1.+t*5.:1.5)*iA.w*uEch/gl_Position.w,iB.w<.5?1.:2.2,140.); }`;
export const PUFF_F = `${COMMUN}
in float vA; flat in vec3 vC; flat in float vG; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); if(d>1.) discard; float a=vA*(vG<.5?(1.-d)*(1.-d*.4):exp(-d*3.)); vec3 c=vG<.5?vC*(uCiel*.55+uSoleilC*.18):vC*1.5; c=1.-exp(-c*1.25); o=vec4(pow(c,vec3(.4545))*a,vG<.5?0.:a); }`;
export const FLOCON_V = `${COMMUN}
uniform vec3 uCentre; uniform float uRayon, uEch, uChute; out float vA; float h(float n){ return fract(sin(n*127.1)*43758.5453); } void main(){ float i=float(gl_VertexID); vec3 q=vec3(h(i),h(i+.5),h(i+.25)); float v=uChute>1.5?2.6:.32; q.z=fract(q.z-uTemps*v*(.8+.4*h(i+.7))*.35); q.x=fract(q.x+uTemps*.015+.01*sin(uTemps+i)); vec3 p=uCentre+(q-vec3(.5,.5,.0))*uRayon*vec3(2.,2.,1.); vA=sin(q.z*3.1416); gl_Position=uVP*vec4(p,1.); gl_PointSize=clamp(uRayon*.006*uEch/gl_Position.w,1.2,5.); }`;
export const FLOCON_F = `
in float vA; out vec4 o; uniform float uChute; void main(){ vec2 p=gl_PointCoord*2.-1.; if(uChute>1.5?abs(p.x)>.35:dot(p,p)>1.) discard; float a=vA*(uChute>1.5?.35:.8); o=vec4(vec3(uChute>1.5?.7:.96)*a,0.); }`;

// ——————————————————————————————— la mise au point
export const PLEIN_V = `out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
export const REDUIT_F = `in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uP; void main(){ o=(texture(uT,vU+uP*vec2(-1,-1))+texture(uT,vU+uP*vec2(1,-1))+texture(uT,vU+uP*vec2(-1,1))+texture(uT,vU+uP*vec2(1,1)))*.25; }`;
export const FLOU_F = `in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uP; void main(){ vec4 s=texture(uT,vU)*.2270270; s+=(texture(uT,vU+uP*1.3846)+texture(uT,vU-uP*1.3846))*.3162162; s+=(texture(uT,vU+uP*3.2308)+texture(uT,vU-uP*3.2308))*.0702703; o=s; }`;
export const FINAL_F = `in vec2 vU; out vec4 o; uniform sampler2D uT, uM, uQ; uniform highp sampler2D uZ; uniform vec2 uTaille, uPN; uniform float uPoint, uForce, uNuit, uFlouMax;
float dist(vec2 u){ float z=texture(uZ,u).r*2.-1.; return 2.*uPN.x*uPN.y/(uPN.y+uPN.x-z*(uPN.y-uPN.x)); }
float coc(float d){ return clamp(abs(d-uPoint)/uPoint*uForce-.05,0.,1.); }
void main(){ vec4 net=texture(uT,vU); float d=dist(vU), k=coc(d); vec3 c=net.rgb; float a=net.a; if(uFlouMax>0.&&k>.01){ vec3 s=c; float w=1.; float R=k*uFlouMax; for(int i=1;i<TAPS;i++){ float f=float(i), r=sqrt(f/float(TAPS))*R, t=f*2.39996; vec2 q=vU+vec2(cos(t),sin(t))*r/uTaille; float e=dist(q), kk=coc(e); float p=e<d-uPoint*.02?kk:1.; p*=smoothstep(0.,1.,kk*uFlouMax/max(r,.5)+.15); s+=texture(uM,q).rgb*p; w+=p; } c=s/w; }
  vec4 q=texture(uQ,vU), h=texture(uM,vU); c+=(vec3(1.,.66,.34)*q.a*1.15+vec3(1.,.75,.45)*h.a*.35)*(1.-c*.6); float lu=dot(c,vec3(.3,.59,.11)); c=max(vec3(0.),mix(vec3(lu),c,1.18)); c=mix(c,c*c*(3.-2.*c),.42); vec2 v=vU-.5; c*=1.-dot(v,v)*.12; float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); o=vec4(c+(g-.5)/255.,1.); }`;
