// Offline elastic rod solve for the Calabrian fruit. No physics dependency at
// runtime. Build command and binary layout in docs/visit-clementine-02.md.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
using namespace std;

constexpr double PI = 3.141592653589793, tau = 2 * PI;
constexpr int density = 60, ribs = 1 + density * 34 / 10, fps = 30, frames = 8 * fps + 1;
double sat(double x) { return clamp(x, 0., 1.); }
double ease(double x, double start, double end) {
  double y = sat((x - start) / (end - start));
  return y * y * (3 - 2 * y);
}
double bell(double x) { return exp(-x * x); }
struct V {
  double x=0, y=0, z=0;
  V operator +(V b) const { return {x+b.x, y+b.y, z+b.z}; }
  V operator -(V b) const { return {x-b.x, y-b.y, z-b.z}; }
  V operator *(double k) const { return {x*k,y*k,z*k}; }
  double dot(V b) const { return x*b.x+y*b.y+z*b.z; }
  V cross(V b) const { return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x}; }
  double len() const { return sqrt(dot(*this)); }
  V unit() const { return *this * (1./max(1.e-9,len())); }
};
const V X={1,0,0}, Y={0,1,0}, Z={0,0,1}, axes[]={X,Y,Z};
struct Rotation {
  V v;
  double w=1;
  Rotation inverse() const { return {v*(-1),w}; }
  Rotation operator *(Rotation q) const {
    return {q.v*w + v*q.w + v.cross(q.v), w*q.w-v.dot(q.v)};
  }
  V operator *(V p) const { return p + v.cross(p*w + v.cross(p))*2; }
  V log() const {
    const double n = v.len();
    return v * ((w<0?-2:2) * atan2(n,abs(w))/max(1.e-9,n));
  }
};
Rotation spin(V axis, double angle) { return {axis*sin(angle/2),cos(angle/2)}; }
struct Pose {
  V p;
  Rotation r;
};
double station(int i) { return 1 + double(i) / density; }
double az(double s) { return (.805-s)*tau+.899; }
V radial(double s) { return {sin(az(s)),0,cos(az(s))}; }
V point(double s, double q) {
  double a = PI*(.432-.882/4.4*(s+q-1));
  return radial(s)*(31.5*cos(a))+Y*(29.3*sin(a));
}
struct Section {
  V c, side[5];
  Pose pose, guide, last;
  double free;
  V at(V p) const { return pose.p+pose.r*(p-c); }
};
array<Section,ribs> strip;

// The longitudinal parameter is a turn, not a clock. Interpolate the
// knots with common tangents to pass the large drop slowly.
double front(double t) {
  constexpr double key[][3]={{0,.942,0},{.42,1.007,.26},{1.25,1.359,.54},
    {2.38,2.045,.48},{3.50,2.426,.41},{4.10,2.79,.77},{5.40,4.045,.89},
    {6.22,4.61,.41},{6.95,4.86,.09},{8,4.9,0}};
  for (int i=0;i<8;i++) {
    auto a=key[i], b=key[i+1];
    if (t>b[0]) continue;
    double h=b[0]-a[0], u=(t-a[0])/h;
    return a[1]+(b[1]-a[1])*u*u*(3-2*u)+h*u*(1-u)*(a[2]*(1-u)-b[2]*u);
  }
  return 4.9;
}

// Art-directed loads in a frame with the hero cheek toward +Z. They
// are soft targets. The solve below enforces the actual contact/strain.
Pose target(double s, double t, V c, double& released) {
  const double d=front(t)-s;
  released=ease(d,0,.205);
  const V n=radial(s), e=Y.cross(n);
  double pull=ease(d,0,.62);
  double down=ease(s,2.18,2.91);
  double wind=ease(t,6.11-.32*ease(s,3.06,4.3),6.76);
  double slack=ease(t,7.41,8);
  double y1=11+12*ease(t,1.5,3.86)+11*ease(t,3.76,5.8)+14*ease(2.48-s,0,1.42);
  double y2=-(.4+wind*(26+24*ease(s,2.91,4.34)));
  double dy=(1-down)*y1+down*y2;
  double bow=(2.2+4.5*bell((d-.32)/.34)+3*bell((s-3.05)/.29)) * ease(s,1,1.24)*ease(4.4-s,0,.5);
  double alpha=-.28*bell((s-1)/.34) + .31*sin(4.6*s-.96*t)*ease(s,1,1.4)
    - .73*bell((s-2.189)/.38)*ease(t,2.12,3.41)
    +.63*bell((s-2.68)/.35)*ease(t,3.6,5.48)+.63*bell((s-3.51)/.43)*ease(t,5.32,6.74);
  dy=dy*(1-.64*slack)+4.15*sin(3.67*s+1.17)*slack;
  const double cap=ease(1.75-s,0,.65)*ease(t,.95,2.7);
  const double lift=ease(t,2.11,3.38)*(1.-ease(t,4.28,5.93));
  V shift=V{-5.8*ease(2.22-s,0,.87)-11*cap,dy+4*cap,-6*cap}+n*bow;
  shift=shift+V{5,-3,9}*(lift*bell((s-2.06)/.28));
  shift=shift+V{-9,5,-5}*(sin(t*3.41-5.1*s)*.54*bell((s-1.6)/.71)*ease(t,.72,2.3));
  shift=shift+V{6*sin(5.7*s),.27,6*cos(2.68*s+1.12)}*(ease(t,3.64,6.03)*ease(3.11-s,0,.55));
  shift=shift + V{-11+16*sin(3.42*s),5*cos(7.21*s),13.31*cos(4.33*s)} * slack;
  const double hinge=ease(d,0,.43);
  pull+=(ease(d,0,.49)-pull)*ease(s,3.84,4.39);
  return {c + shift*pull,spin(Z,.42*cap)*spin(X,-.36*cap)*spin(e,alpha*hinge)};
}

// Banded normal equations for six incremental rigid degrees of freedom
// per rib. Only neighbours couple. The half-bandwidth stays at eleven.
constexpr int variables=ribs*6;
struct System {
  double a[variables][12]{}, b[variables]{};
  void constraint(int i, double residual, double weight, V dp, V dr, V dq={}, V ds={}) {
    if (weight==0) return;
    double g[]={dp.x,dp.y,dp.z,dr.x,dr.y,dr.z,dq.x,dq.y,dq.z,ds.x,ds.y,ds.z};
    int l=i*6;
    for(int j=0;j<12;j++) if(g[j]!=0) {
      double x=weight*g[j];
      b[l+j]-=x*residual;
      for(int k=0;k<=j;k++) a[l+j][j-k]+=x*g[k];
    }
  }
  void solve() {
    for(int i=0;i<variables;i++) {
      const double inv=1./a[i][0];
      for(int j=i+1;j<min(variables,i+12);j++) {
        double scale=a[j][j-i]*inv;
        b[j]-=scale*b[i];
        for(int k=i+1;k<=j;k++) a[j][j-k]-=scale*a[k][k-i];
      }
    }
    for(int i=variables-1;i>=0;i--) {
      for(int j=i+1;j<min(variables,i+12);j++) b[i]-=a[j][j-i]*b[j];
      b[i]/=a[i][0];
    }
  }
};

void encourage(System& m, int i, Pose goal, double weight, double torque) {
  const auto& s=strip[i];
  const V spin=(s.pose.r*goal.r.inverse()).log();
  for(auto a:axes) {
    m.constraint(i,(s.pose.p-goal.p).dot(a),weight,a,{});
    m.constraint(i,spin.dot(a),torque,{},a);
  }
}
void protect(System& m, int i, V p, double time) {
  const auto& s=strip[i];
  const V at=s.at(p), arm=at-s.pose.p;
  // Keep the midwall outside the segments. Open a passage through
  // the central turn before the fruit and peel travel apart.
  const double opening=ease(time,6,6.87)*(1-ease(time,7.39,7.72))*
    (1-ease( i,131,151)*(1-ease(time,5.78,6.39)));
  const double z=at.z-max(0.,at.z)*opening;
  V closest={at.x,at.y*1.072,z};
  const double initial=V{p.x,p.y*1.072,p.z}.len();
  double gap=closest.len()-initial-(.94+.78*bell((station(i)-2.412)/.12)+1.98*opening)*s.free;
  if(gap<0) {
    V grad=closest.unit();grad.y*=1.072; if(at.z>0)grad.z*=1-opening;
    m.constraint(i,gap,(i==0||i==ribs-1?2.06:2.85-2.24*ease(time,4.9,6.41))*sqrt(s.free),grad,arm.cross(grad));
  }
}
// The section at either end carries the entire polar patch. It has
// to clear the pulp on the far side of that patch as well.
void contacts(System& m, double t) {
  for (int j=0; j<=ribs-1+density; j++) {
    const int a=max(0,j-density), b=min(ribs-1,j);
    const auto& up=strip[a];
    const auto& lower=strip[b];
    if(up.free==0) continue;
    const double s=double(j)/density;
    V p=point(s,1);
    if(j<density) protect(m,0,p,t);
    if(j>=ribs && lower.free) protect(m,ribs-1,p,t);
    const V u=up.at(p), v=lower.at(p);
    const double gap=ease(front(t)-station(a),.019,.50)*ease(s,0,.35)*ease(4.4-s,0,.62);
    const double minGap=(1.95+2.15*ease(t,5.77,6.92))*gap;
    const double phi=PI*(.432-.882/4.4*s);
    const V vertical=Y*cos(phi)-radial(s)*sin(phi);
    const double pull=ease(s,3.28,3.93)*(1-ease(t,5.47,6.25));
    const V n=(vertical+p.unit()*(.48+.83*pull)+Y*((.38+1.51*ease(t,5.95,6.61))*(1-pull))).unit();
    const V d=u-v;
    const double normalGap=abs(d.dot(p.unit()));
    const double slide=abs(d.dot(Y.cross(radial(s))));
    const double offset=d.dot(vertical)-min(1.3,.34*slide+.155*normalGap+.60*gap);
    if(offset<0 && normalGap<2.93){
      double load=(1.08+1.38*bell((s-3.59)/.52))*(1-ease(normalGap,2.19,2.93))*ease(s,0,.11)*ease(4.4-s,0,.25);
      m.constraint(a,offset,load,vertical,(u-up.pose.p).cross(vertical));
      if(lower.free) m.constraint(b,offset,load*lower.free*lower.free,vertical*(-1),vertical.cross(v-lower.pose.p));
    }
    const double depth=d.dot(n)-minGap;
    if(depth>=0)continue;
    const double w=.125*ease(s,0,.48)*ease(4.4-s,0,.97);
    m.constraint(a,depth,w,n,(u-up.pose.p).cross(n));
    if (lower.free) m.constraint(b,depth,w*lower.free*lower.free,n*(-1),n.cross(v-lower.pose.p));
  }
}

void frame(double t) {
  for(int i=0;i<ribs;i++) {
    auto& s=strip[i];
    s.guide=target(station(i),t,s.c,s.free);
    if(s.free==0) s.pose={s.c,{}};
    s.last=s.pose;
  }
  for(int pass=0;pass<42;pass++) {
    System m;
    for(int i=0;i<ribs;i++){
      const auto& s=strip[i];
      if(s.free==0) encourage(m,i,{s.c,{}},1.e7,1.e8);
      else {
        const double anchor=3*pow(1.-s.free,3);
        const double follow=(i==0||i==ribs-1)?.043:.006;
        const double twist=1.35+3*bell((station(i)-2.14)/.38)+7*bell((station(i)-1)/.42)*ease(t,1,2.36);
        encourage(m,i,s.guide,follow,twist);
        encourage(m,i,{s.c,{}},anchor,40*anchor);
        encourage(m,i,s.last,.012,.4);
        encourage(m,i,s.pose,.005,.72);
        for(V p:s.side) protect(m,i,p,t);
      }
      if(i==0)continue;
      const auto& b=strip[i-1];
      if(b.free==0 && s.free==0)continue;
      V turn=(s.pose.r*b.pose.r.inverse()).log();
      for(auto axis:axes) m.constraint(i-1,turn.dot(axis),71+106*ease(station(i),3.84,4.4)+29*ease(1.31-station(i),0,.31),{},axis*(-1),{},axis);
      // Mid-surface transport and lengths of the two margins, the
      // neutral fibre and diagonals resolve bending and shear separately.
      const V half=(s.c+b.c)*.5;
      V l=b.pose.r*(half-b.c),r=s.pose.r*(half-s.c);
      for(auto a:axes)m.constraint(i-1,(b.pose.p+l-s.pose.p-r).dot(a),59,a,l.cross(a),a*(-1),a.cross(r));
      for(int j=0;j<5;j++){
        for(int k=max(0,j-1);k<min(5,j+2);k++) {
          V p=b.side[j],q=s.side[k],u=b.at(p),v=s.at(q),a=(u-v).unit();
          const double e=(u-v).len()-(p-q).len();
          m.constraint(i-1,e,j==k?28.:9.,a,(u-b.pose.p).cross(a),a*(-1),a.cross(v-s.pose.p));
        }
      }
    }
    contacts(m,t);
    m.solve();
    for(int i=0;i<ribs;i++){
      auto& s=strip[i];
      if(s.free==0)continue;
      const auto d=m.b+6*i;
      V w={d[3],d[4],d[5]};
      const double step=min(.72,.15/max(1.e-7,w.len()));
      s.pose.p=s.pose.p+V{d[0],d[1],d[2]}*step;
      s.pose.r=spin(w.unit(),w.len()*step)*s.pose.r;
    }
  }
}

int main(int argc, char** argv) {
  if(argc!=2)return 1;
  FILE* file=fopen(argv[1],"wb");
  if(!file)return 2;
  for(int i=0;i<ribs;i++) {
    auto& s=strip[i];
    s.c=point(station(i),.5);
    for(int j=0;j<5;j++)s.side[j]=point(station(i),j*.25);
    s.pose={s.c,{}};
  }
  for(int f=0;f<frames;f++) {
    frame(double(f)/fps);
    for(int i=0;i<ribs;i++){
      const auto& s=strip[i];
      const V arm=s.pose.p-s.c, angle=s.pose.r.log();
      const double a[]={arm.x,arm.y,arm.z,angle.x*200,angle.y*200,angle.z*200};
      for(double x:a){
        int v=lround(x*100);
        if(abs(v)>32767)return 3;
        fputc(v&255,file);fputc((v>>8)&255,file);
      }
    }
  }
  return fclose(file);
}
