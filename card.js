/* ハガキの縁（白い紙と背景の境目）を使って、ARマーカーの位置を確かめる・安定させる。
   - マーカーの4隅から「ハガキの縁はこのあたり」と予想し、縁の線が本当にあるかを調べる（まわりの別の四角を見分ける）
   - ハガキの4辺がすべて見えている時は、長い辺から求めたマーカー位置をまぜて、ふるえを減らす
   ハガキの縁が見えない時（近づいた時・白い机など）は何もせず、今までどおりマーカーだけで動く。 */
(function(){
  var CW=100, CH=148;                                    // ハガキの大きさ(mm)
  var CARD=[[0,0],[CW,0],[CW,CH],[0,CH]];
  var MK0=[[8.7,107.8],[30.7,107.8],[30.7,130.4],[8.7,130.4]];   // マーカー四隅のハガキ上の位置(mm)の初期値
  var MK=MK0.map(function(p){return p.slice();});
  var lastShift=0, nCal=0;

  function solveH(src,dst){
    var A=[],i; for(i=0;i<4;i++){ var x=src[i][0],y=src[i][1],u=dst[i][0],v=dst[i][1];
      A.push([x,y,1,0,0,0,-u*x,-u*y,u]); A.push([0,0,0,x,y,1,-v*x,-v*y,v]); }
    var n=8,c,r,k;
    for(c=0;c<n;c++){ var p=c; for(r=c+1;r<n;r++) if(Math.abs(A[r][c])>Math.abs(A[p][c])) p=r;
      var tmp=A[c]; A[c]=A[p]; A[p]=tmp; var d=A[c][c]; if(Math.abs(d)<1e-12) return null;
      for(k=c;k<=n;k++) A[c][k]/=d;
      for(r=0;r<n;r++){ if(r===c) continue; var f=A[r][c]; if(!f) continue; for(k=c;k<=n;k++) A[r][k]-=f*A[c][k]; } }
    var h=A.map(function(r){return r[n];}); return [[h[0],h[1],h[2]],[h[3],h[4],h[5]],[h[6],h[7],1]];
  }
  function apply(H,p){ var d=H[2][0]*p[0]+H[2][1]*p[1]+H[2][2]; return [(H[0][0]*p[0]+H[0][1]*p[1]+H[0][2])/d,(H[1][0]*p[0]+H[1][1]*p[1]+H[1][2])/d]; }

  function minc(d,w,h,x,y){
    if(x<0||y<0||x>=w-1||y>=h-1) return null;
    var x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=(y0*w+x0)*4,o=w*4;
    var a=Math.min(d[i],d[i+1],d[i+2]), b=Math.min(d[i+4],d[i+5],d[i+6]), c=Math.min(d[i+o],d[i+o+1],d[i+o+2]), e=Math.min(d[i+o+4],d[i+o+5],d[i+o+6]);
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy;
  }

  // 予想した4隅Pの各辺について、紙の縁(明→暗)の線を探す。
  // 辺の近くの「明→暗」の境目をすべて集め、いちばん多くの点を通る直線を選ぶ（草原や文字の境目より、紙の縁が長く続くことを使う）
  function fitEdges(P,d,w,h){
    var cx=(P[0][0]+P[1][0]+P[2][0]+P[3][0])/4, cy=(P[0][1]+P[1][1]+P[2][1]+P[3][1])/4;
    var out=[], validAll=0, inAll=0, ne=0, e;
    for(e=0;e<4;e++){
      var A=P[e], B=P[(e+1)%4], tx=B[0]-A[0], ty=B[1]-A[1], L=Math.hypot(tx,ty);
      if(L<24) return null;
      tx/=L; ty/=L; var nx=ty, ny=-tx;
      if(((A[0]+B[0])/2-cx)*nx+((A[1]+B[1])/2-cy)*ny<0){ nx=-nx; ny=-ny; }
      var NB=Math.round(Math.max(6,Math.min(60,0.09*L))), S=[], k, K=24;
      for(k=0;k<K;k++){
        var u=0.06+0.88*k/(K-1), px=A[0]+tx*L*u, py=A[1]+ty*L*u;
        var prof=[], bad=false, i;
        for(i=0;i<=2*NB;i++){ var t=NB-i, g=minc(d,w,h,px+nx*t,py+ny*t); if(g===null){bad=true;break;} prof.push(g); }
        if(bad) continue;
        var dr=new Float32Array(2*NB+1);
        for(i=2;i<=2*NB-3;i++){ var o=(prof[i-2]+prof[i-1]+prof[i])/3, n2=(prof[i+1]+prof[i+2]+prof[i+3])/3, v=n2-o-12; dr[i]=v>0?Math.min(v,70):0; }
        S.push({u:u,dr:dr});
      }
      var valid=S.length, rec={n:0,valid:valid,inl:0,ok:false,a:0,b:0,nx:nx,ny:ny,A:A,B:B,L:L};
      validAll+=valid;
      if(valid>=8){
        var bmax=Math.max(2,0.07*L), bestV=-1, ba=0, bb=0, aa, bq, j;
        var ev=function(sm,t,bo){ var f=NB-t-0.5, i0=Math.round(f), m=0, jj; for(jj=-1;jj<=1;jj++){ var ii=i0+jj; if(ii>=2&&ii<=2*NB-3){ var vv=sm.dr[ii]; if(vv>m) m=vv; } } return m; };
        for(aa=-(NB-3);aa<=NB-3;aa+=1){ for(bq=-bmax;bq<=bmax;bq+=2){
          var sum=0; for(j=0;j<S.length;j++){ sum+=ev(S[j],aa+bq*(S[j].u-0.5)); }
          if(sum>bestV){ bestV=sum; ba=aa; bb=bq; } } }
        // 最良の直線のまわりで、実際の境目の位置を拾いなおして当てはめる
        var pts=[]; S.forEach(function(sm){ var tl=ba+bb*(sm.u-0.5), bestT=null, bv=0, tt;
          for(tt=tl-1.5;tt<=tl+1.5;tt+=0.5){ var f=NB-tt-0.5, ii=Math.round(f); if(ii>=2&&ii<=2*NB-3&&sm.dr[ii]>bv){ bv=sm.dr[ii]; bestT=tt; } }
          if(bestT!==null&&bv>=10) pts.push([sm.u,bestT]); });
        rec.n=pts.length;
        if(pts.length>=4){
          var su=0,sv=0,suu=0,suv=0,m=pts.length; pts.forEach(function(q){ var uu=q[0]-0.5; su+=uu; sv+=q[1]; suu+=uu*uu; suv+=uu*q[1]; });
          var den=m*suu-su*su; if(den>1e-9){ var b2=(m*suv-su*sv)/den, a2=(sv-b2*su)/m;
            var inl=pts.filter(function(q){ return Math.abs(q[1]-(a2+b2*(q[0]-0.5)))<1.6; }); rec.inl=inl.length; rec.a=a2; rec.b=b2; } }
        if(rec.inl>=8 && rec.inl>=0.5*valid) { rec.ok=true; ne++; }
      }
      inAll+=rec.ok?rec.inl:0; out.push(rec);
    }
    return {edges:out, valid:validAll, inl:inAll, ne:ne, score:validAll>0?inAll/validAll:0};
  }

  function lineOf(r){ return {p:[r.A[0]+r.nx*(r.a-0.5*r.b), r.A[1]+r.ny*(r.a-0.5*r.b)], q:[r.B[0]+r.nx*(r.a+0.5*r.b), r.B[1]+r.ny*(r.a+0.5*r.b)]}; }
  function inter(l1,l2){
    var d1x=l1.q[0]-l1.p[0], d1y=l1.q[1]-l1.p[1], d2x=l2.q[0]-l2.p[0], d2y=l2.q[1]-l2.p[1], den=d1x*d2y-d1y*d2x;
    if(Math.abs(den)<1e-6*Math.hypot(d1x,d1y)*Math.hypot(d2x,d2y)) return null;
    var t=((l2.p[0]-l1.p[0])*d2y-(l2.p[1]-l1.p[1])*d2x)/den; return [l1.p[0]+d1x*t,l1.p[1]+d1y*t];
  }
  function convex(P){ var s=0,i; for(i=0;i<4;i++){ var a=P[i],b=P[(i+1)%4],c=P[(i+2)%4], z=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]); if(i===0) s=z>0?1:-1; else if((z>0?1:-1)!==s) return false; } return true; }

  // C: マーカーの4隅 [{x,y}…](左上,右上,右下,左下の順) / d,w,h: 同じ大きさの画像(RGBA)
  // 戻り値 {score,valid,ne,shift,fused}  score: 縁の線が見つかった割合(0〜1)  valid: 調べられた点の数(少ないと信用できない)
  function evaluate(C,d,w,h,opt){
    opt=opt||{}; var best=null, order=[lastShift,0,1,2,3].filter(function(v,i,a){return a.indexOf(v)===i;}), oi;
    for(oi=0;oi<order.length;oi++){
      var s=order[oi], Cs=[0,1,2,3].map(function(i){ var q=C[(i+s)%4]; return [q.x,q.y]; });
      var Hm=solveH(MK,Cs); if(!Hm) continue;
      var P=CARD.map(function(p){return apply(Hm,p);});
      if(!convex(P)) continue;
      var f=fitEdges(P,d,w,h); if(!f) continue;
      f.shift=s; f.Cs=Cs; f.P=P;
      if(!best||f.inl>best.inl) best=f;
      if(f.valid>=24&&f.score>=0.6&&f.ne>=2) break;
      if(opt.firstOnly) break;
    }
    if(!best) return {score:0,valid:0,ne:0,shift:0,fused:null};
    var res={score:best.score,valid:best.valid,ne:best.ne,shift:best.shift,fused:null,edges:opt.debug?best.edges:undefined};
    if(best.valid>=24&&best.score>=0.6) lastShift=best.shift;
    // 4辺そろった時だけ、ハガキの角を求めて、マーカー位置をまぜる
    if(best.ne===4&&best.score>=0.65&&!opt.noFuse){
      var ls=best.edges.map(lineOf), cor=[inter(ls[3],ls[0]),inter(ls[0],ls[1]),inter(ls[1],ls[2]),inter(ls[2],ls[3])];
      if(cor.every(function(c){return c;})){
        var Hc=solveH(CARD,cor), Hi=Hc&&solveH(cor,CARD);
        if(Hc&&Hi){
          var Cd=MK.map(function(p){return apply(Hc,p);}), side=0, i;
          for(i=0;i<4;i++) side+=Math.hypot(best.Cs[(i+1)%4][0]-best.Cs[i][0],best.Cs[(i+1)%4][1]-best.Cs[i][1]); side/=4;
          var dist=0; for(i=0;i<4;i++) dist+=Math.hypot(Cd[i][0]-best.Cs[i][0],Cd[i][1]-best.Cs[i][1]); dist/=4;
          res.dist=dist/side;
          if(dist<0.10*side){
            // マーカーのハガキ上の位置を、少しずつ実物に合わせる
            var al=nCal<30?0.08:0.03; nCal++;
            for(i=0;i<4;i++){ var rel=apply(Hi,best.Cs[i]);
              MK[i][0]=Math.max(MK0[i][0]-1.5,Math.min(MK0[i][0]+1.5,MK[i][0]*(1-al)+rel[0]*al));
              MK[i][1]=Math.max(MK0[i][1]-1.5,Math.min(MK0[i][1]+1.5,MK[i][1]*(1-al)+rel[1]*al)); }
            var wC=0.6, out=[0,1,2,3].map(function(i){ return [0,0]; });
            for(i=0;i<4;i++){ var f2=[Cd[i][0]*wC+best.Cs[i][0]*(1-wC), Cd[i][1]*wC+best.Cs[i][1]*(1-wC)]; out[(i+best.shift)%4]=f2; }
            res.fused=out.map(function(p){return {x:p[0],y:p[1]};});
            res.card=cor;
          }
        }
      }
    }
    return res;
  }
  window.CardAssist={evaluate:evaluate, reset:function(){ MK=MK0.map(function(p){return p.slice();}); nCal=0; lastShift=0; }, getMK:function(){return MK;}};
})();
