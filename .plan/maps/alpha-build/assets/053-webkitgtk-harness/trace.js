(()=>{const v=__V(),s=v.scrollDOM,d=Object.getOwnPropertyDescriptor(Element.prototype,"scrollTop");window.__w=[];window.__back=0;
Object.defineProperty(s,"scrollTop",{configurable:true,get(){return d.get.call(this)},set(x){const o=d.get.call(this);d.set.call(this,x);window.__w.push(Math.round(x-o)); if(Math.abs(x-o)>150){const b=v.viewState.scrollAnchorAt?v.viewState.heightMap.height:0; __log({t:"WRITE",from:Math.round(o),to:Math.round(x),got:Math.round(d.get.call(this)),hm:Math.round(b),sh:s.scrollHeight,vp:[v.viewport.from,v.viewport.to],now:Math.round(performance.now())})}}});
})()
