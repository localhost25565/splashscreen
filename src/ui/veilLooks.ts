// What the loading screen (ui/veil.ts) looks like: three looks, each one fragment shader over the whole screen.
//   mist    the glass fogs up; drops run down it and wipe it clear
//   leaves  dark leaves close over the screen, then open
//   lamp    the light goes out; a warm lamp comes on and lights the scene again
// They all read the same few numbers, so they keep the same timing:
//   R size in pixels · T seconds, for idle movement · C how covered (0..1) · H seconds since it was covered
//   V how far revealed (0..1) · B brightness (it comes up out of the dark page at the start) · S this one's own layout
// At C = 1, V = 0 every pixel is solid, and at V = 1 (or C = 0) nothing is left: the canvas can come and go unseen.

const HEAD = `precision highp float;
uniform vec2 R; uniform float T, C, H, V, B, S;
float h1(float n){ return fract(sin((n+S)*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p+S, vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
`;

const MIST = `
// beads of water: one to a cell at most. (where in the bead, how far out, how much of it)
vec4 beads(vec2 q, float n, float keep){
  vec2 g=q*n, id=floor(g); vec4 o=vec4(0);
  vec2 lump=.12*vec2(ns(g*4.),ns(g*4.+7.))-.06;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c=id+vec2(i,j); if(h2(c+3.7)>keep) continue;
    vec2 at=c+.2+.6*vec2(h2(c),h2(c+9.1));
    vec2 d=(g-at)/(.12+.3*pow(h2(c+5.3),2.5));
    d*=vec2(1.+.22*(h2(c+1.9)-.5),.9+.2*h2(c+8.));
    float l=length(d+lump), a=1.-smoothstep(.86,1.04,l);
    if(a>o.w) o=vec4(d,l,a);
  } return o; }
void main(){
  float m=min(R.x,R.y); vec2 q=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/m, Z=R/m; // y down, the short side is 1
  float f=fbm(q*2.6+vec2(T*.03,-T*.02)), fine=fbm(q*9.);
  float W=.085, col=floor(q.x/W), wet=0., gone=0., headA=0.; vec2 hd=vec2(0);
  float t0=V*1.8;
  for(int i=-3;i<=3;i++){
    float k=col+float(i), a=h1(k+.5), b=h1(k+71.3);
    float x=(k+.5+(a-.5)*.7)*W+.010*sin(q.y*(9.+7.*b)+a*40.)+.005*sin(q.y*31.+b*20.);
    float dx=abs(q.x-x), r=.008+.009*b;
    // a few heavy drops run while it loads. The path one leaves is only darker, wet glass, until the mist lifts from it
    float t=H-.25-a*1.6;
    if(b>.62&&t>0.){
      float from=.1+.45*h1(k+9.), y=from+.05*t+.16*t*t*(.6+a);
      wet=max(wet,(1.-smoothstep(r*.6,r*.95,dx))*smoothstep(from-.01,from+.03,q.y)*(1.-smoothstep(y-.004,y+.004,q.y)));
      vec2 d=vec2(q.x-x,(q.y-y)*(q.y<y?.55:1.))/r; float ha=1.-smoothstep(.88,1.05,length(d)); if(ha>headA){ headA=ha; hd=d; }
    }
    // then one runs down every column. Behind it the mist thins little by little, and the clear path spreads
    float t1=t0-a*.6;
    if(t1>0.){
      float g=Z.y*1.25*(1.1+b), y=-.1+g*t1*t1+.25*t1;
      float age=t1-(sqrt(.0625+4.*g*(q.y+.1))-.25)/(2.*g);    // how long ago it passed this height
      if(age>0.){
        float w=r*.85+age*.06+age*age*.5;
        float path=1.-smoothstep(mix(w*.7,w*.25,min(age*2.,1.)),w,dx);
        wet=max(wet,path*smoothstep(0.,.10,age)); gone=max(gone,path*smoothstep(.02,.55,age));
      }
      vec2 d=vec2(q.x-x,(q.y-y)*(q.y<y?.55:1.))/r; float ha=1.-smoothstep(.88,1.05,length(d)); if(ha>headA){ headA=ha; hd=d; }
    }
  }
  gone=max(gone,wet*smoothstep(.12,.62,V)); 
  // the mist: a cool night green, thicker in places, with a little light through it from above
  float lamp=exp(-1.7*length((q-vec2(Z.x*.5,Z.y*.12))*vec2(.75,1.)));
  vec3 fog=mix(vec3(.045,.085,.082),vec3(.150,.235,.215),clamp(f*.75+lamp*.62,0.,1.))+(fine-.5)*.035;
  vec3 c=mix(fog,vec3(.028,.055,.054)+vec3(.07,.10,.075)*lamp+.02*f,wet*.82);
  // the beads, in three sizes: each a small lens, dark above, bright below, with a glint
  vec4 b=beads(q,13.,.42), b2=beads(q+4.,30.,.55), b3=beads(q+9.,64.,.6);
  if(b2.w>b.w) b=b2; if(b3.w>b.w) b=b3*vec4(1,1,1,.7);
  float ba=b.w*(1.-smoothstep(.1,.7,wet)); if(headA>ba){ b=vec4(hd,length(hd),headA); ba=headA; }
  float up=b.y*.5+.5; vec3 lens=mix(vec3(.025,.05,.048),vec3(.24,.36,.31),smoothstep(.35,1.,up));
  lens*=1.-.55*smoothstep(.72,1.,b.z)*(1.-up); lens+=vec3(.95,.93,.80)*.75*(1.-smoothstep(.08,.24,length(b.xy-vec2(-.34,-.42))));
  c=mix(c,lens,ba*.88);
  // it comes in from the edges, in patches
  vec2 e=min(q,Z-q); float mist=smoothstep(0.,.55,C*2.35-min(min(e.x,e.y)*2.,1.)*.9-f*.75);
  float al=max(mist*(1.-gone),ba*mist*.85)*(1.-smoothstep(.55,1.,V));
  gl_FragColor=vec4(c*al*B,al);
}`;

const LEAVES = `
void main(){
  vec2 A=R/min(R.x,R.y), p=(gl_FragCoord.xy*2.-R)/min(R.x,R.y);
  float open=1.-C+V, big=length(A); vec3 c=vec3(0); float a=0.;
  // three rings of blades round the screen, nearest first: near ones dark and out of focus
  for(int i=0;i<33;i++){
    if(a>.995) break;
    float n=float(i), lay=floor(n/11.), k=mod(n,11.);
    float th=(k+.5*mod(lay,2.)+.5*(h1(n+2.)-.5))/11.*6.2832;
    // each has its own moment. It starts gently and is still moving as it leaves the picture, so nothing hangs at the edge
    float o=pow(clamp(open*1.25-h1(n+31.)*.22-lay*.09,0.,1.),1.6);
    float L=big*.92+.45+.35*h1(n+3.);
    vec2 dir=vec2(cos(th),sin(th)), piv=dir*(A*1.12+.25)+dir*o*(L+.45+.3*big);
    float ang=th+3.14159+(h1(n+5.)-.5)*.75+o*(h1(n+8.)>.5?.5:-.5)+.018*sin(T*.9+n*1.7);
    vec2 d=p-piv, u=vec2(cos(ang),sin(ang)); 
    float s=dot(d,u)/L; if(s<=0.||s>=1.) continue;
    float v=dot(d,vec2(-u.y,u.x))+(h1(n+4.)-.5)*.75*s*s;       // (the blade bends)
    float w=(.30+.13*h1(n+6.)-.04*lay)*pow(max(sin(3.14159*pow(s,.78)),0.),.72);
    float m=smoothstep(0.,lay<.5?.050:(lay<1.5?.014:.008),w-abs(v)); if(m<=0.) continue;
    float x=abs(v)/max(w,.001), side=v>0.?1.:0.;
    float vein=smoothstep(.80,1.,abs(fract((s*L-abs(v)*.75)*9.+side*.5)-.5)*2.)*(1.-x*.6), rib=1.-smoothstep(.004,.018,abs(v));
    float lit=max(.40+.45*dot(vec2(-u.y,u.x)*(side*2.-1.),vec2(-.33,.944))*(.35+.65*x)+.25*ns(vec2(s*5.,v*7.)+n),0.);
    vec3 g=mix(vec3(.030,.075,.048),vec3(.135,.265,.115),h1(n+7.)*.55+.25); g=mix(g,vec3(.20,.24,.09),h1(n+12.)*.22);
    vec3 lc=g*(.35+1.05*lit)+vec3(.05,.075,.03)*vein*max(lit,.15)+vec3(.11,.137,.066)*rib+vec3(.055,.062,.045)*pow(lit,4.)*(1.-x);
    lc*=(lay<.5?.36:(lay<1.5?.95:.62))*(1.-.45*smoothstep(.75,1.,x));
    c+=(1.-a)*m*lc; a+=(1.-a)*m;
  }
  float back=smoothstep(.55,.98,C)*(1.-smoothstep(0.,.45,V)); c+=(1.-a)*back*vec3(.012,.028,.024); a+=(1.-a)*back;
  c*=1.-.28*smoothstep(.5,1.9,length(p));
  gl_FragColor=vec4(c*B,a);
}`;

const LAMP = `
void main(){
  float m=min(R.x,R.y); vec2 q=vec2(gl_FragCoord.x-.5*R.x,R.y-gl_FragCoord.y)/m, Z=R/m;
  // it catches with a flicker, then burns steadily
  float on=smoothstep(0.,1.3,H)*(1.-.12*step(.35,H)*step(H,.42)-.09*step(.6,H)*step(H,.64));
  vec2 l=q+vec2(0.,.03);
  float cone=exp(-pow(abs(l.x)/(.16+.52*max(l.y,0.)),2.)*1.5)*exp(-l.y*1.15), bulb=exp(-length(l*vec2(.8,1.))*7.);
  float mote=0.; for(int i=0;i<3;i++){ float z=float(i); vec2 g=q*(11.+6.*z)+vec2(T*.10,-T*.16)*(1.+z*.3), id=floor(g); float r=h2(id+z*13.);
    mote+=step(.80,r)*(1.-smoothstep(.02,.075,length(g-id-.25-.5*vec2(h2(id+2.),h2(id+5.)))))*(.5+.5*sin(T*1.3+r*40.)); }
  vec3 glow=(vec3(1.,.66,.30)*(cone*.34+bulb*.75)+vec3(1.,.82,.55)*mote*cone*.55)*on+(h2(gl_FragCoord.xy)-.5)*.012;
  // how far from the lamp, 1 in the farthest corner whatever the shape of the screen
  float far=length((q-vec2(0.,.05))*vec2(.62,.80))/length(vec2(Z.x*.5*.62,max(Z.y-.05,.05)*.80));
  float cov=smoothstep(0.,.6,C*1.6-(1.-far));                 // the light goes out from the edges in
  float a=cov*smoothstep(V*1.65-.62,V*1.65,far+.001);          // and comes back from the lamp out
  gl_FragColor=vec4((vec3(.022,.036,.036)*a+max(glow,0.)*cov*(1.-smoothstep(.15,.95,V)))*B,a);
}`;

export const LOOKS = { mist: HEAD + MIST, leaves: HEAD + LEAVES, lamp: HEAD + LAMP };
export type Look = keyof typeof LOOKS;
