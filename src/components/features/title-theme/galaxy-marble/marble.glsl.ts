/**
 * One heavy glass ball with a galaxy in its depth. Space: right, down, to us; the ball's radius is 1. The galaxy is a thin
 * disc of stars, met slice by slice along the bent line of sight, so it has depth when the ball turns.
 */
export const MARBLE = `
/** Points of light, one in some cells. */
float points(vec2 p,float some,float big){vec2 i=floor(p),f=fract(p)-.5-(vec2(hash(i),hash(i+9.3))-.5)*.75;return step(1.-some,hash(i+3.7))*exp(-dot(f,f)/(big*big))*(.35+.65*hash(i+21.));}

/** o where the look enters, d its way on; g turns glass to galaxy (y = its axis). */
vec3 depths(vec3 o,vec3 d,mat3 g,float spin,vec3 arm,vec3 core,vec4 star,vec2 blast){
  vec3 a=g*o,b=g*d,sum=vec3(0.); float far=-2.*dot(o,d),c=cos(spin),s=sin(spin);
  vec3 e=a+b*far*.97;
  sum+=vec3(.55,.62,1.)*points(e.xy*7.5+sign(e.z)*31.,.30,.075)*.9+vec3(1.,.85,.7)*points(e.yz*11.+7.,.24,.07)*.6;
  float by=abs(b.y)<.06?(b.y<0.?-.06:.06):b.y,steep=min(2.6,1./max(.3,abs(b.y)));
  for(int i=ZERO;i<7;i++){
    float h=(float(i)-3.+(i==3?0.:hash(gl_FragCoord.xy+float(i)*7.)-.5))*.026,t=(h-a.y)/by; if(t<0.||t>far) continue;
    vec2 p=(a+b*t).xz; float r=length(p); if(r>.94) continue;
    p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
    float w=atan(p.y,p.x),rag=noise(p*7.+h*9.)-.5,fine=noise(p*21.+h*30.);
    float ph=2.*w+5.4*log(r+.05)+rag*1.5,ar=pow(.5+.5*cos(ph),3.2);
    float dust=smoothstep(.45,.80,(.5+.5*cos(ph+1.15))*.62+fine*.42)*smoothstep(.09,.22,r);
    float thin=exp(-h*h/(.0011+.012*exp(-r*r*26.)));
    float light=exp(-r*2.7)*(.07+1.7*ar)*smoothstep(.94,.55,r)*(.45+1.1*fine);
    vec3 tone=mix(arm,core,exp(-r*r*17.));
    // Young stars in blue knots, glowing gas in rose.
    float knot=pow(noise(p*17.+3.),5.)*ar*smoothstep(.12,.3,r);
    vec3 lit_=tone*light*(1.-.90*dust)+(vec3(.55,.75,1.)*2.2*pow(noise(p*31.+40.),7.)+vec3(1.,.24,.40)*knot*1.8)*exp(-r*1.5)*ar*1.8;
    lit_+=vec3(.9,.93,1.)*points(p*30.,.26,.13)*(i==3?1.:0.)*(.12+1.*ar)*exp(-r*1.7)*3.2;
    sum+=lit_*thin*steep*.62;
  }
  // The heart, a ball of old gold stars.
  float t=clamp(-dot(a,b),0.,far); vec3 q=a+b*t; q.y*=1.55; float m=dot(q,q);
  sum+=core*(1.25*exp(-m*95.)+.26*exp(-m*20.))+arm*.035*exp(-m*3.2);
  // A star that dies.
  t=clamp(dot(star.xyz-a,b),0.,far); m=length(a+b*t-star.xyz);
  sum+=star.w*(vec3(.75,.86,1.)*(.0030/(m*m+.0007))+vec3(.45,.6,1.)*.5*exp(-m*3.5));
  float shell=(m-blast.x)/(.018+.05*blast.x); sum+=blast.y*(vec3(.4,.75,1.)*exp(-shell*shell)+vec3(1.,.35,.5)*.45*exp(-pow(shell+1.3,2.)))*smoothstep(.0,.05,blast.x);
  return sum;
}

/** Old scratches and nicks in the skin of the glass; l is fixed to the glass. */
float scars(vec3 l,float px){
  float o=0.;
  for(int i=ZERO;i<9;i++){
    float f=float(i); vec3 v=normalize(vec3(hash(vec2(f,1.)),hash(vec2(f,2.)),hash(vec2(f,3.)))-.5);
    float d=abs(dot(l,v)-(hash(vec2(f,4.))-.5)*1.3+.012*(noise(l.xy*5.+f)-.5)); vec3 u=l.yzx-v*dot(l,v);
    o+=smoothstep(.003+px*.9,0.,d)*smoothstep(.45,.68,noise(u.xy*2.7+f*7.))*(.35+.65*hash(vec2(f,6.)));
  }
  vec2 g=l.xy*8.+sign(l.z)*20.,i=floor(g),f=fract(g)-.5-(vec2(hash(i),hash(i+4.))-.5)*.7; float r=length(f)/(.05+.09*hash(i+8.));
  return o+step(.80,hash(i+15.))*smoothstep(1.,.55,r)*(.4+.6*noise(g*9.));
}`;
