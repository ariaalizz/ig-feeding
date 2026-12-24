const CT=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xedb88320:n>>>1;return n});
// ZIP sin compresión: los JPG ya vienen comprimidos.
export function zip(F){const out=[],cd=[];let off=0,cs=0;for(const[name,d]of F){const nm=new TextEncoder().encode(name);let c=~0;for(const x of d)c=CT[(c^x)&255]^c>>>8;c=~c>>>0;
 const h=new DataView(new ArrayBuffer(30)),e=new DataView(new ArrayBuffer(46));h.setUint32(0,0x04034b50,true);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint32(42,off,true);
 for(const[v,o]of[[h,4],[e,6]]){v.setUint16(o,20,true);v.setUint16(o+2,2048,true);v.setUint16(o+8,33,true);v.setUint32(o+10,c,true);v.setUint32(o+14,d.length,true);v.setUint32(o+18,d.length,true);v.setUint16(o+22,nm.length,true)}
 out.push(h,nm,d);cd.push(e,nm);off+=30+nm.length+d.length;cs+=46+nm.length}
 const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,F.length,true);z.setUint16(10,F.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);return new Blob([...out,...cd,z])}
