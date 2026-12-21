/* 効果音（すべてブラウザ内で合成。音声ファイルは使いません） */
(function(){
  var NAMES = {
    spin: ['風切り音(ヒュッヒュッ)','上昇グリッサンド','オルゴール アルペジオ','ラチェット(ゼンマイ)','びよよ〜ん(バネ)','コインが回る','ハープ グリッサンド','木琴 ぽろろろろ','コマが回る(ブーン)','キラキラ魔法'],
    win:  ['ポン！','ポン！＋シャラーン','ファンファーレ(トランペット)','クラッカー','お祝いチャイム','太鼓ロール＋シンバル','オルゴール祝福メロディ','ゲームクリア風(8bit)','和風(太鼓・拍子木・琴)','盛大フルセット']
  };
  var ctx=null, input=null, unlocked=false, noiseCache=new WeakMap();
  var mtof=function(n){return 440*Math.pow(2,(n-69)/12);};

  function chain(c){
    var comp=c.createDynamicsCompressor();
    comp.threshold.value=-12; comp.knee.value=12; comp.ratio.value=8; comp.attack.value=0.003; comp.release.value=0.2;
    var m=c.createGain(); m.gain.value=0.85; m.connect(comp); comp.connect(c.destination); return m;
  }
  function noiseBuf(c){
    var b=noiseCache.get(c);
    if(!b){ var len=c.sampleRate*2; b=c.createBuffer(1,len,c.sampleRate); var d=b.getChannelData(0); for(var i=0;i<len;i++) d[i]=Math.random()*2-1; noiseCache.set(c,b); }
    return b;
  }
  function env(c,out,t,peak,att,dec,hold){
    var g=c.createGain(); hold=hold||0;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.linearRampToValueAtTime(peak,t+att);
    if(hold) g.gain.setValueAtTime(peak,t+att+hold);
    g.gain.exponentialRampToValueAtTime(0.0001,t+att+hold+dec);
    g.connect(out); return g;
  }
  function osc(c,out,t,type,f,peak,att,dec,f2,hold){
    var o=c.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t);
    if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+att+(hold||0)+dec);
    var g=env(c,out,t,peak,att,dec,hold); o.connect(g); o.start(t); o.stop(t+att+(hold||0)+dec+0.05); return o;
  }
  // o: {type,f,f2,q,peak,att,dec}
  function noise(c,out,t,o){
    var s=c.createBufferSource(); s.buffer=noiseBuf(c); s.loop=true;
    var f=c.createBiquadFilter(); f.type=o.type||'bandpass'; f.frequency.setValueAtTime(o.f||1000,t); f.Q.value=o.q||1;
    var att=o.att||0.005, dec=o.dec||0.1;
    if(o.f2) f.frequency.exponentialRampToValueAtTime(o.f2,t+att+dec);
    var g=env(c,out,t,o.peak||0.2,att,dec); s.connect(f); f.connect(g);
    s.start(t, Math.random()); s.stop(t+att+dec+0.05);
  }
  function bell(c,out,t,midi,peak,dec){
    var f=mtof(midi), P=[[1,1,1],[2.01,0.45,0.6],[2.76,0.3,0.4],[5.4,0.15,0.25]];
    P.forEach(function(p){ osc(c,out,t,'sine',f*p[0],peak*p[1],0.003,dec*p[2]); });
  }
  function pluck(c,out,t,midi,peak,dec){
    var f=mtof(midi); osc(c,out,t,'triangle',f,peak,0.003,dec); osc(c,out,t,'sine',f*2,peak*0.35,0.003,dec*0.5);
  }
  function brass(c,out,t,midi,dur,peak){
    var f=mtof(midi), lp=c.createBiquadFilter(); lp.type='lowpass'; lp.Q.value=1.2;
    lp.frequency.setValueAtTime(700,t); lp.frequency.linearRampToValueAtTime(3200,t+0.06); lp.frequency.linearRampToValueAtTime(2000,t+dur);
    var g=env(c,out,t,peak,0.02,0.12,Math.max(0,dur-0.02)); lp.connect(g);
    [-7,7].forEach(function(d){ var o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=f; o.detune.value=d; o.connect(lp); o.start(t); o.stop(t+dur+0.2); });
  }
  function pop(c,out,t,peak){
    osc(c,out,t,'sine',1000,peak,0.002,0.13,160);
    noise(c,out,t,{type:'bandpass',f:2500,q:1,peak:peak*0.6,att:0.001,dec:0.03});
  }
  function crash(c,out,t,peak,dec){ noise(c,out,t,{type:'highpass',f:4500,peak:peak,att:0.002,dec:dec}); noise(c,out,t,{type:'bandpass',f:8000,q:0.5,peak:peak*0.5,att:0.002,dec:dec*0.7}); }
  var PENT=[0,2,4,7,9];

  var SPIN=[
    function(c,o,t){ [0,0.26,0.5,0.76,1.06,1.4].forEach(function(d,k){ noise(c,o,t+d,{type:'bandpass',f:500,f2:2200,q:2,peak:0.6-k*0.05,att:0.08,dec:0.25}); }); },
    function(c,o,t){
      var x=c.createOscillator(); x.type='sine'; x.frequency.setValueAtTime(350,t);
      x.frequency.exponentialRampToValueAtTime(1500,t+0.55); x.frequency.exponentialRampToValueAtTime(450,t+1.7);
      var l=c.createOscillator(), lg=c.createGain(); l.frequency.value=7; lg.gain.value=25; l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t+2);
      var g=env(c,o,t,0.28,0.05,1.6); x.connect(g); x.start(t); x.stop(t+1.9);
      osc(c,o,t,'sine',700,0.08,0.05,1.5,2400);
    },
    function(c,o,t){ var n=[72,74,76,79,81,84,81,79,76,74,72,67], tt=0,g=0.08; n.forEach(function(m){ bell(c,o,t+tt,m,0.2,0.6); tt+=g; g*=1.1; }); },
    function(c,o,t){ var tt=0,g=0.03; while(tt<1.5){ noise(c,o,t+tt,{type:'highpass',f:3000,peak:0.28,att:0.001,dec:0.02}); osc(c,o,t+tt,'sine',190,0.14,0.001,0.04,90); tt+=g; g*=1.13; } },
    function(c,o,t){
      var x=c.createOscillator(); x.type='sine'; var n=300, a=new Float32Array(n);
      for(var i=0;i<n;i++){ var u=i/(n-1); a[i]=330*Math.pow(2,0.9*Math.exp(-3.2*u)*Math.sin(2*Math.PI*6*u)); }
      x.frequency.setValueCurveAtTime(a,t,1.6);
      var g=env(c,o,t,0.32,0.01,1.55); x.connect(g); x.start(t); x.stop(t+1.8);
      osc(c,o,t,'triangle',165,0.1,0.01,1.4);
    },
    function(c,o,t){ var tt=0,g=0.22; while(g>0.025){ osc(c,o,t+tt,'sine',3100,0.13,0.001,0.14); osc(c,o,t+tt,'sine',4700,0.06,0.001,0.1); tt+=g; g*=0.82; } noise(c,o,t+tt,{type:'bandpass',f:5000,q:2,peak:0.12,att:0.01,dec:0.2}); },
    function(c,o,t){ var i; for(i=0;i<14;i++) pluck(c,o,t+i*0.045,60+12*Math.floor(i/5)+PENT[i%5],0.2,0.55); for(i=0;i<7;i++) pluck(c,o,t+0.7+i*0.09,84-12*Math.floor(i/5)-PENT[i%5],0.16,0.5); },
    function(c,o,t){ var up=[72,74,76,77,79,81,83,84], dn=[83,81,79,77,76,74,72], i; up.forEach(function(m,k){ osc(c,o,t+k*0.07,'triangle',mtof(m),0.24,0.002,0.25); noise(c,o,t+k*0.07,{type:'highpass',f:3000,peak:0.1,att:0.001,dec:0.015}); }); dn.forEach(function(m,k){ osc(c,o,t+0.6+k*0.085,'triangle',mtof(m),0.2,0.002,0.3); }); },
    function(c,o,t){
      var x=c.createOscillator(); x.type='sawtooth'; x.frequency.setValueAtTime(90,t); x.frequency.exponentialRampToValueAtTime(230,t+0.9); x.frequency.exponentialRampToValueAtTime(100,t+1.8);
      var lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=900; lp.Q.value=2;
      var am=c.createGain(); am.gain.value=0.6; var l=c.createOscillator(), lg=c.createGain(); l.frequency.setValueAtTime(14,t); l.frequency.linearRampToValueAtTime(5,t+1.8); lg.gain.value=0.4; l.connect(lg); lg.connect(am.gain); l.start(t); l.stop(t+2);
      var g=env(c,o,t,0.3,0.1,1.6); x.connect(lp); lp.connect(am); am.connect(g); x.start(t); x.stop(t+1.9);
    },
    function(c,o,t){ var i; for(i=0;i<22;i++){ var tt=Math.pow(Math.random(),0.8)*1.2, m=84+PENT[Math.floor(Math.random()*5)]+12*Math.floor(Math.random()*2); osc(c,o,t+tt,'sine',mtof(m),0.1,0.002,0.28); }
      noise(c,o,t,{type:'highpass',f:6500,peak:0.07,att:0.5,dec:0.9}); osc(c,o,t,'sine',900,0.05,0.1,1.0,3500); }
  ];

  var WIN=[
    function(c,o,t){ pop(c,o,t,0.55); },
    function(c,o,t){ pop(c,o,t,0.4); [84,88,91,96,100,103].forEach(function(m,k){ bell(c,o,t+0.12+k*0.07,m,0.13,0.7); }); noise(c,o,t+0.15,{type:'highpass',f:7000,peak:0.05,att:0.3,dec:1.0}); },
    function(c,o,t){
      [[0,0.12],[0.17,0.12],[0.34,0.12]].forEach(function(p){ [67,72,76].forEach(function(m){ brass(c,o,t+p[0],m,p[1],0.09); }); });
      [60,64,67,72,76].forEach(function(m){ brass(c,o,t+0.52,m,0.95,0.085); }); crash(c,o,t+0.52,0.16,1.3);
    },
    function(c,o,t){
      noise(c,o,t,{type:'lowpass',f:9000,peak:0.55,att:0.001,dec:0.07}); osc(c,o,t,'sine',160,0.45,0.001,0.2,50);
      noise(c,o,t+0.04,{type:'highpass',f:4000,peak:0.14,att:0.02,dec:1.0});
      [84,88,91].forEach(function(m,k){ bell(c,o,t+0.25+k*0.15,m,0.13,0.9); });
    },
    function(c,o,t){ [72,76,79,84].forEach(function(m,k){ bell(c,o,t+k*0.22,m,0.22,k===3?2.2:1.2); }); bell(c,o,t+0.66,96,0.08,1.8); },
    function(c,o,t){
      var tt=0,g=0.06,k=0; while(tt<0.9){ noise(c,o,t+tt,{type:'bandpass',f:1800,q:0.8,peak:0.1+0.25*(tt/0.9),att:0.001,dec:0.05}); osc(c,o,t+tt,'triangle',200,0.05+0.1*(tt/0.9),0.001,0.06,120); tt+=g; g=Math.max(0.025,g*0.93); k++; }
      var s=t+0.95; osc(c,o,s,'sine',130,0.5,0.002,0.22,45); crash(c,o,s,0.3,1.7);
    },
    function(c,o,t){
      var m=[72,76,79,84,79,84,88], d=[0,0.14,0.28,0.42,0.7,0.84,0.98]; m.forEach(function(n,i){ pluck(c,o,t+d[i],n,0.17,0.7); bell(c,o,t+d[i],n+12,0.05,0.7); });
      [84,88,91,96].forEach(function(n){ bell(c,o,t+1.2,n,0.14,1.8); });
    },
    function(c,o,t){
      var m=[72,76,79,84,79,84,88,91]; m.forEach(function(n,i){ osc(c,o,t+i*0.08,'square',mtof(n),0.1,0.002,0.1,null,0.02); });
      [84,88,91].forEach(function(n){ osc(c,o,t+0.7,'square',mtof(n),0.08,0.005,0.5,null,0.15); }); osc(c,o,t+0.7,'triangle',mtof(60),0.2,0.005,0.5,null,0.15);
    },
    function(c,o,t){
      osc(c,o,t,'sine',140,0.6,0.002,0.3,55); noise(c,o,t,{type:'bandpass',f:400,q:1,peak:0.25,att:0.002,dec:0.15});
      osc(c,o,t+0.35,'sine',110,0.55,0.002,0.35,45); noise(c,o,t+0.35,{type:'bandpass',f:350,q:1,peak:0.22,att:0.002,dec:0.15});
      [0.75,0.85].forEach(function(d){ noise(c,o,t+d,{type:'bandpass',f:1500,q:8,peak:0.35,att:0.001,dec:0.05}); osc(c,o,t+d,'square',800,0.06,0.001,0.03); });
      [62,69,74,78,81,86].forEach(function(n,i){ pluck(c,o,t+1.0+i*0.09,n,0.2,1.0); });
      for(var i=0;i<6;i++) noise(c,o,t+1.65+i*0.06,{type:'bandpass',f:7000,q:3,peak:0.1,att:0.002,dec:0.08});
    },
    function(c,o,t){
      pop(c,o,t,0.5);
      var b=t+0.15; [[0,0.12],[0.17,0.12],[0.34,0.12]].forEach(function(p){ [67,72,76].forEach(function(m){ brass(c,o,b+p[0],m,p[1],0.08); }); });
      [60,64,67,72,76].forEach(function(m){ brass(c,o,b+0.52,m,1.1,0.075); }); crash(c,o,b+0.52,0.18,1.6);
      [84,88,91,96,100,103,108].forEach(function(m,k){ bell(c,o,b+0.7+k*0.08,m,0.1,0.9); });
      osc(c,o,b+0.52,'triangle',mtof(48),0.2,0.01,1.0,null,0.4);
    }
  ];
  var DUR={spin:2.2,win:3.8};
  var SCALE={spin:[3.82, 1.2, 0.72, 1.43, 1.27, 2.32, 0.78, 1.04, 2.17, 1.35],win:[2.86, 1.76, 0.76, 1.95, 0.97, 1.04, 1.03, 1.27, 1.02, 0.66]};
  var LIB={spin:SPIN,win:WIN};

  function unlock(){
    try{
      if(!ctx){ var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; ctx=new AC(); input=chain(ctx); }
      if(ctx.state!=='running') ctx.resume();
      var b=ctx.createBuffer(1,1,22050), s=ctx.createBufferSource(); s.buffer=b; s.connect(ctx.destination); s.start(0);
      unlocked=true;
    }catch(e){}
  }
  var muted=false; function setMuted(m){ muted=!!m; }
  function play(kind,i){
    if(muted) return;
    if(!unlocked){ unlock(); }
    if(!ctx) return;
    try{ var g=ctx.createGain(); g.gain.value=SCALE[kind][i]; g.connect(input); LIB[kind][i](ctx,g,ctx.currentTime+0.02); }catch(e){}
  }
  function render(kind,i){
    var sr=44100, c=new OfflineAudioContext(1,Math.ceil(sr*DUR[kind]),sr), m=chain(c);
    var g=c.createGain(); g.gain.value=SCALE[kind][i]; g.connect(m); LIB[kind][i](c,g,0.02); return c.startRendering();
  }
  var bufs={};
  function loadBuf(name,url){
    if(!ctx) return; if(bufs[name]) return; bufs[name]=0;
    try{ fetch(url).then(function(r){return r.arrayBuffer();}).then(function(ab){ return new Promise(function(ok,ng){ ctx.decodeAudioData(ab,ok,ng); }); }).then(function(b){ bufs[name]=b; }).catch(function(){ bufs[name]=undefined; }); }catch(e){}
  }
  function playBuf(name,vol){
    if(muted) return;
    if(!ctx||!bufs[name]) return;
    try{ var s=ctx.createBufferSource(); s.buffer=bufs[name]; var g=ctx.createGain(); g.gain.value=vol||1; s.connect(g); g.connect(ctx.destination); s.start(0); }catch(e){}
  }
  function hasBuf(n){ return !!bufs[n]; }
  window.SFX={hasBuf:hasBuf,setMuted:setMuted,loadBuf:loadBuf,playBuf:playBuf,names:NAMES,unlock:unlock,play:play,render:render,isUnlocked:function(){return unlocked;}};
})();
