/* ===== PENGENALAN WAJAH (dipakai halaman absen & halaman admin) ===== */
const FA='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/';
let modelJanji=null;
function muatModel(){
  if(modelJanji)return modelJanji;
  modelJanji=new Promise(res=>{
    const s=document.createElement('script');s.src=FA+'dist/face-api.js';
    s.onload=async()=>{
      try{const u=FA+'model/';
        await Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(u),faceapi.nets.faceLandmark68Net.loadFromUri(u),faceapi.nets.faceRecognitionNet.loadFromUri(u)]);
        res(true)}catch(e){res(false)}
    };
    s.onerror=()=>res(false);document.head.appendChild(s);
  });
  return modelJanji;
}
/* hasil: {desk:[128 angka]} | {gagal:'wajah'} | {gagal:'model'} */
async function deskriptor(el){
  if(!await muatModel())return{gagal:'model'};
  try{
    const d=await faceapi.detectSingleFace(el,new faceapi.TinyFaceDetectorOptions({inputSize:416,scoreThreshold:.5})).withFaceLandmarks().withFaceDescriptor();
    return d?{desk:Array.from(d.descriptor,v=>Math.round(v*1e4)/1e4)}:{gagal:'wajah'};
  }catch(e){return{gagal:'model'}}
}

/* ===== HALAMAN ADMIN: KELOLA WAJAH ===== */
async function runWajah(){
  $('v-wajah').hidden=false;idleText('Kelola wajah');muatModel();
  let data=null,target=null;
  const kunci=(p,k,n)=>p+'|'+k+'|'+n;
  async function muat(){
    const d=await(await fetch(API+'?action=wajah&sesi='+encodeURIComponent(sesiToken()))).json();
    if(d.status==='sesi'){sesiHabis();return}
    if(!d.ok){$('wList').innerHTML='<p class="ket kiri">'+esc(d.message||'Gagal memuat')+'</p>';return}
    data=d;data.ada=new Set(d.acuan.map(a=>a.kunci));
  }
  document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===t));
    $('t-daftar').hidden=t.dataset.t!=='daftar';$('t-periksa').hidden=t.dataset.t!=='periksa';
    if(t.dataset.t==='periksa')muat().then(periksa);
  });

  /* --- daftarkan --- */
  function daftar(){
    const k=data.kategori.find(x=>x.nama===$('wKat').value),j=$('wKel').value;
    if(!k||!j){$('wList').innerHTML='';$('wProg').textContent='';return}
    const nama=k.daftar[j].nama,sudah=nama.filter(n=>data.ada.has(kunci(k.nama,j,n))).length;
    $('wProg').innerHTML='<b>'+sudah+' dari '+nama.length+'</b> sudah punya foto acuan<div class="bar"><i style="width:'+(nama.length?sudah/nama.length*100:0)+'%"></i></div>';
    $('wList').innerHTML=nama.map((n,i)=>{
      const ok=data.ada.has(kunci(k.nama,j,n));
      return '<div class="rw wr" id="wr'+i+'"><div class="av">'+esc(n.charAt(0))+'</div><div style="min-width:0;flex:1"><div class="nm">'+esc(n)+'</div>'+
        '<div class="sb '+(ok?'ya':'')+'">'+(ok?'Foto acuan tersimpan':'Belum ada foto acuan')+'</div></div>'+
        '<button class="btn2 kecil" type="button" data-i="'+i+'">'+(ok?'Ganti foto':'Ambil foto')+'</button></div>';
    }).join('');
    $('wList').querySelectorAll('button').forEach(b=>b.onclick=()=>{
      target={peran:k.nama,kelas:j,nama:nama[b.dataset.i],el:$('wr'+b.dataset.i)};$('wFile').value='';$('wFile').click();
    });
  }
  $('wFile').onchange=async()=>{
    const f=$('wFile').files[0];if(!f||!target)return;
    const sb=target.el.querySelector('.sb'),btn=target.el.querySelector('button');
    sb.className='sb';sb.textContent='Memeriksa wajah…';btn.disabled=true;
    try{
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
      let sw=img.height*3/4,sh=img.height;if(sw>img.width){sw=img.width;sh=img.width*4/3}
      const c=document.createElement('canvas');c.width=360;c.height=480;
      c.getContext('2d').drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,0,0,360,480);
      const r=await deskriptor(c);
      if(r.gagal){sb.className='sb tidak';sb.textContent=r.gagal==='wajah'?'Wajah tidak terdeteksi. Ulangi dengan wajah menghadap kamera.':'Model wajah gagal dimuat. Periksa internet.';btn.disabled=false;return}
      sb.textContent='Menyimpan…';
      const d=await(await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
        body:JSON.stringify({aksi:'acuan',sesi:sesiToken(),kategori:target.peran,instansi:target.kelas,nama:target.nama,foto:c.toDataURL('image/jpeg',.8),desk:r.desk})})).json();
      if(d.status==='sesi'){sesiHabis();return}
      if(!d.ok){sb.className='sb tidak';sb.textContent=d.message||'Gagal menyimpan';btn.disabled=false;return}
      data.ada.add(kunci(target.peran,target.kelas,target.nama));island(target.nama,'Foto acuan tersimpan');daftar();
    }catch(e){sb.className='sb tidak';sb.textContent='Gagal. Coba lagi.';btn.disabled=false}
  };
  $('wKat').onchange=()=>{
    const k=data.kategori.find(x=>x.nama===$('wKat').value);
    $('wKel').innerHTML='<option value="">Pilih</option>'+(k?k.instansi.map(i=>'<option>'+esc(i)+'</option>').join(''):'');daftar();
  };
  $('wKel').onchange=daftar;

  /* --- periksa kehadiran --- */
  const fotoCache={};
  async function ambil(id){
    if(!id)return '';
    if(!fotoCache[id])fotoCache[id]=fetch(API+'?action=foto&sesi='+encodeURIComponent(sesiToken())+'&id='+encodeURIComponent(id)).then(r=>r.json()).then(d=>d.ok?d.data:'').catch(()=>'');
    return fotoCache[id];
  }
  function badge(c){
    const k=/^Cocok/.test(c)?'ya':/^Tidak/.test(c)?'tidak':'';
    return '<span class="bdg '+k+'">'+esc(c||'Tanpa foto')+'</span>';
  }
  function periksa(){
    if(!data)return;
    const semua=$('wFil').value==='semua';
    const h=data.hadir.filter(x=>semua||(x.foto&&!x.verif&&!/^Cocok/.test(x.cocok)));
    $('pList').innerHTML=h.map((x,i)=>
      '<div class="pk" data-i="'+i+'"><div class="pk-a"><div style="min-width:0;flex:1"><div class="nm">'+esc(x.nama)+'</div>'+
      '<div class="sb">'+esc(x.kegiatan)+' · '+esc(x.kategori)+' · '+esc(x.instansi)+' · '+esc(x.jam)+'</div></div>'+badge(x.cocok)+'</div>'+
      '<div class="pk-f"><figure><img alt=""><figcaption>Acuan</figcaption></figure><figure><img alt=""><figcaption>Absen hari ini</figcaption></figure></div>'+
      '<div class="pk-b"><span class="sb vf">'+(x.verif?'Diverifikasi: '+esc(x.verif):'Belum diverifikasi')+'</span>'+
      '<button class="btn2 kecil" type="button" data-v="Sah">Sah</button><button class="btn2 kecil merah" type="button" data-v="Ditolak">Tolak</button></div></div>'
    ).join('')||'<p class="ket">'+(semua?'Belum ada yang absen hari ini.':'Tidak ada yang perlu diperiksa. Semua wajah cocok atau sudah diverifikasi.')+'</p>';
    $('pList').querySelectorAll('.pk').forEach(el=>{
      const x=h[el.dataset.i],im=el.querySelectorAll('img');
      ambil(x.acuan).then(s=>{if(s)im[0].src=s;else im[0].closest('figure').classList.add('kosong')});
      ambil(x.foto).then(s=>{if(s)im[1].src=s;else im[1].closest('figure').classList.add('kosong')});
      el.querySelectorAll('[data-v]').forEach(b=>b.onclick=async()=>{
        b.disabled=true;
        const d=await(await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
          body:JSON.stringify({aksi:'verif',sesi:sesiToken(),lembar:x.lembar,baris:x.baris,nilai:b.dataset.v})})).json();
        b.disabled=false;
        if(d.ok){x.verif=b.dataset.v+' · '+getSesi().nama;el.querySelector('.vf').textContent='Diverifikasi: '+x.verif;island(x.nama,b.dataset.v==='Sah'?'Kehadiran disahkan':'Kehadiran ditolak')}
      });
    });
  }
  $('wFil').onchange=periksa;

  await muat();if(!data)return;
  $('wKat').innerHTML='<option value="">Pilih peran</option>'+data.kategori.map(k=>'<option>'+esc(k.nama)+'</option>').join('');
}
